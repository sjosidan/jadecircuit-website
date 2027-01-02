function createHost({ db, act, tag, choices, uid, find, guard, deliver }) {
  const host = tag("dialog", "");
  host.id = "night";
  document.body.append(host);
  host.innerHTML = [
    '<section class="nhTop"><h2>Quiz nights</h2><select id="nhProjects" aria-label="Saved quiz nights"></select><button id="nhNew">＋ New</button><button id="nhOpen" title="Open a weekly PowerPoint template, night, quiz or spreadsheet">Import…</button><input id="nhFile" type="file" accept=".quiz,.xlsx,.csv,.tsv,.json,.pptx,.potx" hidden><div></div><small id="nhState" role="status"></small><button id="nhShare" class="primary">Export…</button><button id="nhDone">Back to pack</button></section>',
    '<div class="nhWorkspace"><div class="nhLeft"><button id="weekly" class="primary">Weekly quiz…</button><small id="venueStatus"></small><button id="sheetQuick">Team sheets…</button><small>Running order</small><div id="nhRounds"></div><button id="nhAdd">＋ Add round</button><p id="nhTotal"></p><button id="nhDuplicate">Duplicate night</button><button id="nhReuse">Reuse format</button></div>',
    '<div class="nhMain" id="nhMain"><section><label>Quiz title<input id="nhTitle" maxlength="100"></label><button id="nhUp" title="Move round up">↑</button><button id="nhDown" title="Move round down">↓</button><button id="nhDelete">Delete round</button></section>',
    '<section><label>Round name<input id="nhRound" maxlength="80"></label><label>Slide layout<select id="nhLayout"><option value="single">One question</option><option value="grid">Four pictures</option><option value="choices">Four choices</option></select></label><label class="pts">Points each<select id="nhPoints"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></label></section><label>Opening slide instructions<input id="nhInfo" placeholder="Name the four films in each picture grid." maxlength="200"></label><section><label class="pause"><input id="nhPause" type="checkbox"> Break after round</label><input id="nhBreak" placeholder="Hand in your answers." aria-label="Break message"></section>',
    '<section class="nhButtons"><strong id="nhCount"></strong><div></div><button id="nhWrite">＋ Write</button><button id="nhBrowse" class="primary">Add from library</button></section><div id="nhQuestions"></div></div>',
    '<div class="nhRight"><small>PowerPoint</small><div class="nhThumb" id="nhThumb"></div><button id="nhShow">Preview all slides</button><label>Theme<select id="nhTheme"></select></label><label>Answers<select id="nhAnswers"><option value="round">After each round</option><option value="end">At the end</option><option value="none">Questions only</option></select></label>',
    '<label>Welcome message<input id="nhSub" placeholder="Team names ready?" maxlength="140"></label><label>Closing slide<input id="nhClose" placeholder="Thanks for playing!" maxlength="140"></label>',
    '<div class="nhPhotos"><small>Background pictures</small><input id="nhImage" type="file" accept="image/jpeg,image/png,image/webp" hidden><section><button id="nhAllPic">Entire night</button><button id="nhClearAll">Clear</button></section><section><button id="nhPic">This round</button><button id="nhClear">Clear</button></section></div>',
    '<div class="nhOut"><label>Export format<select id="nhFormat"><option value="pptx">PowerPoint · .pptx</option><option value="formatPPT">Weekly template · .pptx</option><option value="zip">Host kit · .zip</option><option value="project">Editable night · .json</option><option value="json">Reusable template · .json</option><option value="quiz">Play in QuizReady · .quiz</option><option value="csv">Host spreadsheet · .csv</option><option value="key">Host key · print / PDF</option><option value="pdf">Team sheet · PDF</option><option value="sheet">Team sheet · HTML</option></select></label><p id="nhNotice"></p><button id="nhExport" class="primary">Export</button></div></div></div>',
  ].join("");
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="nhStart"><h2>New quiz night</h2><label>Title<input id="nhName" placeholder="Thursday at the pub" maxlength="100"></label><label>Starting rounds<select id="nhPreset"><option value="blank">Blank · one round</option><option value="quick">Quick night · three rounds</option><option value="classic">Pub classic · four rounds and a break</option></select></label><p>You can rename, reorder and add rounds. The original study cards stay unchanged.</p><section><button id="nhCancel">Cancel</button><div></div><button class="primary" id="nhCreate">Create night</button></section></dialog><dialog id="nhStage"><div id="nhScreen"></div><section><button id="nhExit">Close preview</button><div></div><button id="nhPrev">←</button><select id="nhJump" aria-label="Jump to slide"></select><button id="nhNext">→</button></section></dialog>',
  );
  const share = tag("dialog", "");
  share.id = "nhSharePanel";
  share.append(
    tag("h2", "Export quiz night"),
    host.querySelector(".nhOut"),
    act("Cancel", () => share.close()),
  );
  document.body.append(share);
  const paperSettings = tag("section", "");
  paperSettings.id = "paperSettings";
  paperSettings.innerHTML =
    '<label>Paper<select id="paperStock"><option>A4</option><option>Letter</option></select></label><label>Rounds<select id="paperMode"><option value="compact">Two columns · fit together</option><option value="round">Start on new page</option></select></label>';
  $("nhNotice").before(paperSettings);
  $("paperStock").onchange = $("paperMode").onchange = () => {
    n.stock = $("paperStock").value;
    n.paper = $("paperMode").value;
    change();
    notice();
  };
  $("sheetQuick").onclick = () => {
    $("nhFormat").value = "pdf";
    $("nhShare").click();
  };
  $("nhShare").onclick = () => {
    notice();
    share.showModal();
  };
  let n,
    active = 0,
    timer,
    dirty = false,
    position = 0,
    specs = [],
    pendingImage,
    thumbToken = 0,
    previewToken = 0;
  const current = () => n.rounds[active];
  choices(
    $("nhTheme"),
    Object.entries(Night.themes).map(([k, t]) => [k, t.name]),
    "pub",
  );
  function state(msg) {
    $("nhState").textContent = msg;
  }
  function save() {
    clearTimeout(timer);
    if (!dirty) return true;
    try {
      n.updated = Date.now();
      db.saveNight(n);
      dirty = false;
      state("Saved locally");
      return true;
    } catch (e) {
      state("Save failed");
      alert(e.message);
      return false;
    }
  }
  function change() {
    dirty = true;
    clearTimeout(timer);
    state("Saving…");
    timer = setTimeout(() => {
      save();
      thumb();
    }, 380);
  }
  function projects() {
    choices(
      $("nhProjects"),
      db
        .nights()
        .map((x) => [
          x.id,
          [
            x.title || "Untitled",
            x.title?.startsWith(x.venue + " · ") ? "" : x.venue,
            x.date,
          ]
            .filter(Boolean)
            .join(" · "),
        ]),
      n.id,
    );
  }
  function install(doc, fresh = false) {
    if (!save()) return;
    n = doc;
    if (!source.root.hidden) source.refresh();
    active = 0;
    dirty = fresh;
    if (!save()) return;
    projects();
    state("Saved locally");
    draw();
    if (!host.open) host.showModal();
  }
  function start() {
    if (!save()) return;
    $("nhName").value = "";
    $("nhStart").showModal();
    $("nhName").focus();
  }
  $("nhCancel").onclick = () => $("nhStart").close();
  $("nhNew").onclick = start;
  $("nhCreate").onclick = () => {
    const title = $("nhName").value.trim() || "Pub quiz";
    $("nhStart").close();
    install(Night.create(title, $("nhPreset").value), true);
  };
  $("nhProjects").onchange = () =>
    guard(() => {
      if (save()) install(db.loadNight($("nhProjects").value));
    });
  $("nhReuse").onclick = () =>
    guard(() => {
      const next = Night.fromPreset(Night.preset(n));
      next.title += " (new night)";
      install(next, true);
      $("nhTitle").select();
    });
  $("nhDuplicate").onclick = () =>
    guard(() => {
      const copy = structuredClone(n);
      copy.title += " (copy)";
      copy.id = uid();
      copy.revision = 0;
      copy.reserved = false;
      delete copy.seriesWeek;
      copy.created = Date.now();
      install(copy, true);
    });
  const questionsLabel = (count) =>
    count + (count === 1 ? " question" : " questions");
  function navigate() {
    $("nhRounds").replaceChildren(
      ...n.rounds.map((r, j) => {
        const b = act("", () => {
          active = j;
          draw();
        });
        b.dataset.round = j;
        b.classList.toggle("chosen", active === j);
        b.append(
          tag("small", "Round " + (j + 1)),
          tag("strong", r.name || "Untitled"),
          tag(
            "span",
            questionsLabel(r.questions.length) + (r.pause ? " · Break" : ""),
          ),
        );
        return b;
      }),
    );
    $("nhTotal").textContent =
      n.rounds.length +
      (n.rounds.length === 1 ? " round · " : " rounds · ") +
      questionsLabel(Night.total(n)) +
      " · " +
      n.rounds.reduce((sum, r) => sum + Night.points(r), 0) +
      " pts";
    $("nhCount").textContent = questionsLabel(current().questions.length);
    $("nhUp").disabled = active === 0;
    $("nhDown").disabled = active === n.rounds.length - 1;
    $("nhDelete").disabled = n.rounds.length === 1;
  }
  function detail(c, j) {
    const card = tag("details", ""),
      summary = tag("summary", "");
    summary.append(tag("small", String(j + 1).padStart(2, "0")));
    const title = tag("strong", c.q || "New question");
    const answer = tag("span", c.a, "nhAnswer");
    summary.append(title, answer);
    if (c.src) {
      const img = tag("img", "");
      img.src = c.src;
      img.alt = "Question picture";
      summary.append(img);
    }
    if (c.original) {
      const back = tag("img", "");
      back.src = c.original;
      back.alt = "Answer picture";
      summary.append(back);
    }
    card.append(summary);
    for (const [k, label] of [
      ["q", "Question"],
      ["a", "Answer"],
      ["accept", "Accepted answers · optional, separate with |"],
    ]) {
      const wrap = tag("label", label),
        field = tag(k === "q" ? "textarea" : "input", "");
      field.value = c[k] || "";
      field.id = "nh-" + j + "-" + k;
      field.oninput = () => {
        if (k === "a" && c.accept && c.accept.split("|")[0].trim() === c.a) {
          c.accept = [
            field.value,
            ...c.accept
              .split("|")
              .slice(1)
              .map((v) => v.trim()),
          ].join(" | ");
          $("nh-" + j + "-accept").value = c.accept;
        }
        c[k] = field.value;
        if (k === "a") answer.textContent = c.a;
        if (k === "q") title.textContent = c.q || "New question";
        change();
      };
      wrap.append(field);
      card.append(wrap);
    }
    if (current().layout === "choices") {
      const wrong = tag("section", "");
      c.trapAnswers = Array.from(
        { length: 3 },
        (_, i) => c.trapAnswers?.[i] || "",
      );
      for (let k = 0; k < 3; k++) {
        const field = tag("input", "");
        field.placeholder = "Wrong " + (k + 1);
        field.setAttribute("aria-label", field.placeholder);
        field.value = c.trapAnswers[k] || "";
        field.oninput = () => {
          c.trapAnswers[k] = field.value;
          change();
        };
        wrong.append(field);
      }
      card.append(wrong);
    }
    const tools = tag("section", "");
    const questions = current().questions;
    for (const step of [-1, 1]) {
      const move = act(step < 0 ? "↑" : "↓", () => {
        questions.splice(j + step, 0, ...questions.splice(j, 1));
        redraw(j + step);
      });
      move.title = step < 0 ? "Move up" : "Move down";
      move.disabled = !questions[j + step];
      tools.append(move);
    }
    tools.append(
      act(c.src ? "Replace front" : "Add front", () => choose(c, "src")),
      act(c.original ? "Replace back" : "Add back", () =>
        choose(c, "original"),
      ),
    );
    for (const key of ["src", "original"])
      if (c[key])
        tools.append(
          act(key === "src" ? "Clear front" : "Clear back", () => {
            delete c[key];
            redraw(j);
          }),
        );
    tools.append(
      tag("div", ""),
      act("Remove", () => {
        if (c.q && !confirm("Remove this question from the night?")) return;
        questions.splice(j, 1);
        redraw();
      }),
    );
    card.append(tools);
    if (n.rounds.length > 1) {
      const pick = tag("select", "");
      pick.setAttribute("aria-label", "Move question to round");
      choices(
        pick,
        [
          ["", "Move to another round…"],
          ...n.rounds.flatMap((r, i) => (i === active ? [] : [[i, r.name]])),
        ],
        "",
      );
      pick.onchange = () => {
        if (pick.value !== "") {
          n.rounds[Number(pick.value)].questions.push(
            ...questions.splice(j, 1),
          );
          redraw();
        }
      };
      card.append(pick);
    }
    return card;
  }
  function redraw(j) {
    change();
    navigate();
    questions();
    if (j !== undefined) {
      $("nhQuestions").children[j].open = true;
      $("nh-" + j + "-q").focus();
    }
  }
  function questions() {
    const q = current().questions;
    $("nhQuestions").replaceChildren(...q.map(detail));
    if (!q.length)
      $("nhQuestions").append(
        tag(
          "p",
          "Pick cards or a list from any saved pack. You can also write a question just for tonight.",
          "nhBlank",
        ),
      );
  }
  async function thumb() {
    const seq = ++thumbToken;
    if (host.classList.contains("paired")) return;
    const r = current(),
      s = {
        type: "intro",
        label: "Round " + (active + 1),
        title: r.name,
        bg: r.background || n.background,
        sub: [
          questionsLabel(r.questions.length),
          r.points > 1 ? r.points + " points each" : "",
          r.info,
        ]
          .filter(Boolean)
          .join("   ·   "),
      };
    try {
      const slide = await Projector.preview(s, Night.themes[n.theme]);
      if (seq === thumbToken) $("nhThumb").replaceChildren(slide);
    } catch (e) {
      if (seq === thumbToken) $("nhThumb").textContent = e.message;
    }
  }
  const weekly = weeklyPanel({
    db,
    tag,
    act,
    choices,
    guard,
    get: () => n,
    install,
    save,
    change,
    projects,
  });
  function draw() {
    weekly.status();
    navigate();
    questions();
    const r = current();
    for (const [k, v] of Object.entries({
      nhRound: r.name,
      nhPoints: r.points || 1,
      nhLayout: r.layout || "single",
      nhInfo: r.info,
      nhBreak: r.breakText,
      nhTitle: n.title,
      nhTheme: n.theme,
      nhSub: n.subtitle,
      nhClose: n.closing,
      nhAnswers: n.answers,
    }))
      $(k).value = v || "";
    $("nhPause").checked = !!r.pause;
    $("nhBreak").hidden = !r.pause;
    $("nhClear").hidden = !r.background;
    $("nhClearAll").hidden = !n.background;
    $("nhMain")?.scrollTo?.(0, 0);
    notice();
    thumb();
  }
  for (const [k, key, local] of [
    ["nhRound", "name", true],
    ["nhInfo", "info", true],
    ["nhBreak", "breakText", true],
    ["nhTitle", "title"],
    ["nhSub", "subtitle"],
    ["nhClose", "closing"],
    ["nhTheme", "theme"],
    ["nhAnswers", "answers"],
  ]) {
    $(k).oninput = () => {
      (local ? current() : n)[key] = $(k).value;
      if (k === "nhRound") navigate();
      if (k === "nhTitle")
        $("nhProjects").selectedOptions[0].textContent = n.title;
      change();
      notice();
    };
  }
  $("nhPoints").onchange = () => {
    current().points = Number($("nhPoints").value);
    navigate();
    change();
  };
  $("nhLayout").onchange = () => {
    current().layout = $("nhLayout").value;
    questions();
    change();
  };
  $("nhPause").onchange = () => {
    current().pause = $("nhPause").checked;
    $("nhBreak").hidden = !current().pause;
    change();
    navigate();
  };
  $("nhWrite").onclick = () => {
    current().questions.push({ id: uid(), q: "", a: "" });
    redraw(current().questions.length - 1);
  };
  const source = sideBrowser({
    db,
    tag,
    guard,
    quiz: true,
    targetId: () => n.id,
    deliver(batch, whole, node) {
      addQuestions(
        batch.rows,
        whole || node?.id === "nhAdd" ? batch : null,
        node?.dataset.round,
      );
    },
  });
  const workspace = host.querySelector(".nhWorkspace");
  workspace.prepend(source.root);
  source.bind(workspace, "#nhMain,#nhRounds button,#nhAdd");
  const split = act("Side by side", () => {
    if (source.root.hidden) source.refresh();
    source.root.hidden = !source.root.hidden;
    host.classList.toggle("paired", !source.root.hidden);
    split.setAttribute("aria-pressed", !source.root.hidden);
    if (source.root.hidden) thumb();
  });
  split.id = "nhSplit";
  $("nhProjects").after(split);
  source.root.querySelector(".sourceClose").onclick = () => split.click();
  function addQuestions(rows, batch, index) {
    const old = new Set(
      n.rounds.flatMap((r) =>
        r.questions.map(
          (c) => c.q.trim().toLowerCase() + "|" + c.a.trim().toLowerCase(),
        ),
      ),
    );
    const next = rows.filter((c) => {
      const key = c.q.trim().toLowerCase() + "|" + c.a.trim().toLowerCase();
      if (old.has(key)) return false;
      old.add(key);
      return true;
    });
    if (
      next.length < rows.length &&
      !confirm(
        "Skip " +
          (rows.length - next.length) +
          " questions already used in this night? Choose Cancel to include them.",
      )
    )
      next.splice(0, next.length, ...rows);
    if (!next.length) return;
    if (batch) {
      const r = Night.round(batch.setName, batch.round?.info);
      if (batch.round)
        for (const key of [
          "layout",
          "points",
          "pause",
          "breakText",
          "background",
        ])
          if (key in batch.round) r[key] = batch.round[key];
      if (n.rounds.length === 1 && !current().questions.length) n.rounds[0] = r;
      else n.rounds.push(r);
      active = n.rounds.length - 1;
    } else if (index != null) active = Number(index);
    current().questions.push(...next.map((c) => ({ ...c, id: uid() })));
    change();
    draw();
  }
  $("nhBrowse").onclick = () =>
    guard(() =>
      find(
        (rows) => addQuestions(rows),
        n.rounds.flatMap((r) => r.questions.map(({ q, a }) => ({ q, a }))),
        current().layout,
        n.venue,
      ),
    );
  $("nhAdd").onclick = () => {
    n.rounds.push(Night.round("Round " + (n.rounds.length + 1)));
    active = n.rounds.length - 1;
    change();
    draw();
    $("nhRound").select();
  };
  $("nhDelete").onclick = () => {
    if (!confirm("Delete this round and its questions from this night?"))
      return;
    n.rounds.splice(active, 1);
    active = Math.max(0, active - 1);
    change();
    draw();
  };
  for (const [key, step] of [
    ["nhUp", -1],
    ["nhDown", 1],
  ])
    $(key).onclick = () => {
      n.rounds.splice(active + step, 0, ...n.rounds.splice(active, 1));
      active += step;
      change();
      draw();
    };
  function choose(obj, key) {
    pendingImage = { obj, key };
    $("nhImage").value = "";
    $("nhImage").click();
  }
  $("nhPic").onclick = () => choose(current(), "background");
  $("nhAllPic").onclick = () => choose(n, "background");
  $("nhClear").onclick = () => {
    delete current().background;
    change();
    draw();
  };
  $("nhClearAll").onclick = () => {
    delete n.background;
    change();
    draw();
  };
  $("nhImage").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const { obj, key } = pendingImage;
    try {
      obj[key] = await pictureData(f);

      change();
      draw();
    } catch (err) {
      alert(err.message);
    }
  };
  $("nhOpen").onclick = () => {
    $("nhFile").value = "";
    $("nhFile").click();
  };
  $("nhFile").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file || !save()) return;
    try {
      if (file.size > 180 * 1024 * 1024)
        throw Error("Choose a quiz or spreadsheet under 180 MB.");
      if (/\.p[op]tx$/i.test(file.name)) {
        const next = PowerTemplate.read(
          new Uint8Array(await file.arrayBuffer()),
        );
        if (next) {
          install(next, true);
          $("weekly").click();
        }
        return;
      }
      if (/\.json$/i.test(file.name)) {
        install(Night.importProject(JSON.parse(await file.text())), true);
        return;
      }
      if (/\.quiz$/i.test(file.name)) {
        install(Night.fromQuiz(JSON.parse(await file.text())), true);
        return;
      }
      const rows = readTable(
        /\.xlsx$/i.test(file.name) ? await excelRows(file) : await file.text(),
      );
      const doc = Night.create(file.name.replace(/\.[^.]+$/, ""));
      doc.rounds = Night.fromTable(rows);
      install(doc, true);
    } catch (err) {
      alert(err.message);
    }
  };
  function notice() {
    const fmt = $("nhFormat").value;
    paperSettings.hidden = !["zip", "pdf", "sheet"].includes(fmt);
    $("paperStock").value = n.stock || "A4";
    $("paperMode").value = n.paper || "compact";
    $("nhNotice").textContent = {
      pdf:
        TeamPaper.pages(TeamPaper.model(n)).length +
        " pages per team. Team name, round headings, numbered lines and scores only.",
      formatPPT:
        "Cover and round dividers only. Edit their titles, instructions or background pictures in PowerPoint. Import this template to fill a new week.",
      project:
        "For a co-host. Includes questions, answers, pictures and slide settings. Import to edit a separate copy.",
      json: "Keep the format, theme, instructions and backgrounds. Import this file to start a new night with empty rounds.",
      zip: "Private host kit with slides, answers, team sheets, template and CSV. Send players only the separate team sheet.",
      pptx:
        n.answers === "none"
          ? "Player copy. No answer slides."
          : "Host copy. Includes answers.",
      quiz: "Opens in QuizReady with answers and pictures. Slide styling stays here.",
      csv: "Includes answers. Text only.",
      sheet: "Blank answer lines for players. Open the HTML file to print.",
      key: "Questions and answers for the host. Open the HTML file to print.",
    }[fmt];
  }
  $("nhFormat").onchange = notice;
  async function show(j) {
    position = j;
    const token = ++previewToken;
    $("nhPrev").disabled = !position;
    $("nhNext").disabled = position === specs.length - 1;
    $("nhJump").value = position;
    try {
      const slide = await Projector.preview(
        specs[position],
        Night.themes[n.theme],
      );
      if (token === previewToken) $("nhScreen").replaceChildren(slide);
    } catch (e) {
      $("nhScreen").textContent = e.message;
    }
  }
  $("nhShow").onclick = () =>
    guard(() => {
      specs = Night.slides(n);
      choices(
        $("nhJump"),
        specs.map((s, i) => [
          i,
          i +
            1 +
            " / " +
            specs.length +
            " · " +
            s.type +
            " · " +
            s.title.slice(0, 30),
        ]),
        0,
      );
      $("nhStage").showModal();
      show(0);
    });
  $("nhJump").onchange = () => show(Number($("nhJump").value));
  $("nhPrev").onclick = () => show(position - 1);
  $("nhNext").onclick = () => show(position + 1);
  $("nhExit").onclick = () => $("nhStage").close();
  $("nhStage").onkeydown = (e) => {
    if (
      e.target.tagName !== "SELECT" &&
      ["ArrowLeft", "ArrowRight"].includes(e.key)
    ) {
      e.preventDefault();
      $(e.key === "ArrowLeft" ? "nhPrev" : "nhNext").click();
    }
  };
  $("nhExport").onclick = async () => {
    if (!save()) return;
    try {
      const fmt = $("nhFormat").value;
      if (!["json", "project", "formatPPT"].includes(fmt)) {
        Night.validate(n);
        if (n.venue && !["pdf", "sheet"].includes(fmt)) {
          const hits = db.repeats(n.venue, n.id);
          if (
            hits.length &&
            !confirm(
              "Already used or reserved at " +
                n.venue +
                " — " +
                hits.slice(0, 6).join(", ") +
                ". Export anyway?",
            )
          )
            return;
        }
      }
      share.close();
      const doc = structuredClone(n);
      $("nhExport").disabled = true;
      $("nhProgress").showModal();
      const ext =
        fmt === "formatPPT"
          ? "pptx"
          : fmt === "project"
            ? "json"
            : fmt === "key" || fmt === "sheet"
              ? "html"
              : fmt;
      const read = async (src) =>
        src.startsWith("data:") ? src : (await Projector.photo(src)).data;
      const ppt = () =>
        Projector.ppt(
          doc,
          (j, len) =>
            ($("nhProgress").textContent =
              "Building slide " + j + " of " + len),
        );
      let output;
      if (fmt === "formatPPT") output = await PowerTemplate.write(doc);
      else if (fmt === "pdf")
        output = await db.printSheet(TeamPaper.model(doc));
      else if (fmt === "pptx") output = await ppt();
      else if (fmt === "zip") {
        const toBytes = (s) => new TextEncoder().encode(s);
        const bytes = fflate.zipSync(
          {
            "Editable night.json": toBytes(
              JSON.stringify(await Night.project(doc, read)),
            ),
            "Slides.pptx": Uint8Array.from(atob(await ppt()), (s) =>
              s.charCodeAt(0),
            ),
            "Host key.html": toBytes(Night.paper(doc, true)),
            "Team sheet.pdf": Uint8Array.from(
              atob(await db.printSheet(TeamPaper.model(doc))),
              (s) => s.charCodeAt(0),
            ),
            "Team sheet.html": toBytes(Night.paper(doc, false)),
            "Questions.csv": toBytes(Night.questionCSV(doc)),
            "Template.json": toBytes(JSON.stringify(Night.preset(doc))),
          },
          { level: 0 },
        );
        const pieces = [];
        for (let i = 0; i < bytes.length; i += 24576)
          pieces.push(
            btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))),
          );
        output = pieces.join("");
      } else if (fmt === "project")
        output = JSON.stringify(await Night.project(doc, read));
      else if (fmt === "json")
        output = JSON.stringify(Night.preset(doc), null, 2);
      else if (fmt === "quiz") {
        output = JSON.stringify(await Night.playable(doc, read));
        if (new Blob([output]).size > 50 * 1024 * 1024)
          throw Error(
            "QuizReady opens .quiz files up to 50 MB. Split the night or use smaller pictures.",
          );
      } else
        output =
          fmt === "csv"
            ? Night.questionCSV(doc)
            : Night.paper(doc, fmt === "key");
      const name =
        doc.title +
        (doc.date ? " " + doc.date : "") +
        {
          formatPPT: " - Weekly template",
          project: " - Night",
          json: " - Template",
          zip: " - Host kit",
          pptx: doc.answers === "none" ? " - Players" : " - Host",
          key: " - Key",
          pdf: " - Teams",
          sheet: " - Teams",
          quiz: " v" + (doc.revision + 1),
          csv: " - Questions",
        }[fmt];
      $("nhProgress").close();
      if (deliver(name, ext, output) && fmt === "quiz") {
        n.revision++;
        dirty = true;
        save();
      }
    } catch (e) {
      alert(e.message);
    } finally {
      $("nhProgress").close();
      $("nhExport").disabled = false;
    }
  };
  const progress = tag("dialog", "Preparing export…");
  progress.id = "nhProgress";
  progress.oncancel = (e) => e.preventDefault();
  document.body.append(progress);
  $("nhDone").onclick = () => {
    if (save()) host.close();
  };
  host.oncancel = (e) => {
    if (!save()) e.preventDefault();
  };
  window.addEventListener("beforeunload", (e) => {
    if (!save()) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  window.addEventListener(
    "drop",
    (e) => {
      if (
        host.open &&
        !e.dataTransfer?.types?.includes("application/x-studio-source")
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  return {
    save,
    open: () => {
      const last = db.nights()[0];
      install(last ? db.loadNight(last.id) : Night.create(), !last);
    },
  };
}
