function weeklyPanel({
  db,
  tag,
  act,
  choices,
  guard,
  get,
  install,
  save,
  change,
  projects,
}) {
  const panel = tag("dialog", "");
  panel.id = "weekPanel";
  document.body.append(panel);
  panel.innerHTML =
    '<section><h2>Weekly quiz</h2><div></div><button id="weekCancel">Close</button></section><div id="venueQuick"><section><label>Saved venue<select id="quickVenue"></select></label><label>Quiz date<input id="quickDate" type="date"></label><button class="primary" id="quickGenerate">Generate next week</button></section><p id="quickSummary"></p><label id="quickKitLabel"><input type="checkbox" id="quickKit" checked> Save host kit with PowerPoint and printable team sheet</label></div><details id="weekSetup"><summary>Set up or change the open quiz</summary><section><label>Venue<input id="weekVenue" list="weekNames" maxlength="90" placeholder="Enter or choose a pub"></label><datalist id="weekNames"></datalist><label>This night<input type="date" id="weekDate"></label><button id="weekSave">Save setup</button><button id="weekHosted">Mark as hosted</button></section><p id="weekStatus" role="status"></p><details><summary id="weekSummary"></summary><div id="weekLog"></div></details><h3>Draw a new night</h3><p>Keep the PowerPoint design, round order, points and breaks. Studio skips hosted nights and reserved drafts at this venue. Draws never change the source questions.</p><div id="weekRules"></div><p>Use keywords for topics, sets, tags or content. Picture grids need images. Four choices need three different wrong answers. Review connections and other linked clues before hosting.</p><section><label>New date<input type="date" id="weekNext"></label><div></div><button class="primary" id="weekGenerate">Create fresh night</button></section></details>';
  function quickSetup() {
    const list = db.series();
    $("venueQuick").hidden = !list.length;
    $("weekSetup").open = !list.length || !get().venue;
    if (!list.length) return;
    const select = $("quickVenue");
    choices(select, list.map(x => [x.venue, x.venue]),
      list.find(x => x.venue === get().venue)?.venue || list[0].venue);
    select.onchange = () => {
      const last = list.find(x => x.venue === select.value);
      $("quickDate").value = date(last.date);
      const log = db.venueLog(last.venue);
      $("quickSummary").textContent = "Using " + last.title + " · " +
        log.reduce((sum, e) => sum + e.count, 0) +
        " questions excluded. The new night is saved separately and reserved here.";
    };
    select.onchange();
  }
  $("quickGenerate").onclick = () => guard(() => {
    const next = db.nextWeek($("quickVenue").value, $("quickDate").value);
    panel.close();
    install(next);
    if ($("quickKit").checked) {
      $("nhFormat").value = "zip";
      $("nhExport").click();
    }
  });
  const venue = () => $("weekVenue").value.trim();
  const date = (day) => {
    const d = new Date((day || today()) + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + 7);
    return d.toISOString().slice(0, 10);
  };
  const today = () => {
    const d = new Date();
    return new Date(d.getTime() - 60000 * d.getTimezoneOffset())
      .toISOString()
      .slice(0, 10);
  };
  const status = () => {
    const n = get();
    $("venueStatus").textContent = [
      n.venue,
      n.date,
      n.venue && db.venueLog(n.venue).some((e) => e.id === n.id && !e.reserved)
        ? "Hosted"
        : n.reserved ? "Reserved" : "",
    ]
      .filter(Boolean)
      .join(" · ");
  };
  let packs, fields;
  function refresh() {
    const n = get(),
      v = venue(),
      history = v ? db.venueLog(v) : [],
      played = history.some((e) => e.id === n.id && !e.reserved);
    $("weekSummary").textContent =
      "Venue history · " +
      history.length +
      (history.length === 1 ? " night" : " nights");
    $("weekLog").replaceChildren();
    for (const e of history) {
      const line = tag("section", "");
      line.append(
        tag("span", (e.reserved ? "Reserved" : e.date) + " · " + e.title + " · " + e.count + " questions"),
        act(e.reserved ? "Release" : "Undo", () => {
          if (
            !confirm(
              "Return this night’s questions to the pool at " +
                v +
                "? Other nights will still count.",
            )
          )
            return;
          if (e.reserved) db.releaseNight(e.id);
          else db.unhost(e.id, v);
          if (e.id === n.id) n.reserved = false;
          quickSetup();
          $("weekSetup").open = true;
          refresh();
          status();
        }),
      );
      $("weekLog").append(line);
    }
    $("weekHosted").disabled = played || !v;
    $("weekHosted").textContent = played ? "Hosted ✓" : "Mark as hosted";
    const repeats = v ? db.repeats(v, n.id) : [];
    $("weekStatus").textContent = !v
      ? "Enter a venue to see its history."
      : played
        ? "This night is recorded. Its questions will be skipped here."
        : repeats.length
          ? "Previously played here — " + repeats.slice(0, 5).join(", ")
          : n.reserved && n.venue === v
            ? "Reserved here. Mark as hosted after teams play."
            : "Save setup to reserve this quiz for the venue.";
  }
  function settings() {
    const rules = fields.map(({ count, pack, term, kind, selected }, i) => {
      const r = get().rounds[i],
        size = Number(count.value);
      if (!Number.isInteger(size) || size < 1 || size > 100)
        throw Error("Choose 1–100 questions in " + r.name + ".");
      return {
        name: r.name,
        layout: r.layout,
        count: size,
        pack: pack.value,
        term: term.value.trim(),
        sets: [...selected],
        kind: kind.value,
      };
    });
    const v = venue();
    if (!v || !$("weekDate").value) throw Error("Choose a venue and date.");
    return { rules, v };
  }
  function persist({ rules, v }) {
    const n = get();
    n.venue = v;
    n.reserved = Night.total(n) > 0 ? true : undefined;
    n.date = $("weekDate").value;
    rules.forEach((rule, i) => (n.rounds[i].recipe = rule));
    change();
    if (!save()) return false;
    projects();
    status();
    return true;
  }
  $("weekly").onclick = () =>
    guard(() => {
      if (!save()) return;
      const n = get();
      packs = db.list().filter((p) => !p.error && !p.archived && !p.previous);
      $("weekVenue").value = n.venue || "";
      $("weekDate").value = n.date || today();
      $("weekNext").value = date(n.date);
      $("weekNames").replaceChildren(
        ...db.venues().map((v) => new Option(v, v)),
      );
      const target = $("weekRules");
      target.replaceChildren();
      const header = tag("div", "", "weekRow");
      for (const name of ["Round", "Count", "Pack", "Cards", "Keywords"])
        header.append(tag("small", name));
      target.append(header);
      fields = n.rounds.map((r, i) => {
        const row = tag("div", "", "weekRow"),
          recipe = r.recipe || {},
          count = tag("input", ""),
          pack = tag("select", ""),
          kind = tag("select", ""),
          term = tag("input", "");
        count.type = "number";
        count.min = "1";
        count.max = "100";
        count.value = recipe.count || r.questions.length || 10;
        const options = packs.map((p) => [p.packId || p.id, p.title]);
        if (recipe.pack && !options.some((o) => o[0] === recipe.pack))
          options.push([recipe.pack, "Unavailable pack"]);
        choices(
          pack,
          [["", "All active packs"], ...options],
          recipe.pack || "",
        );
        const grid = r.layout === "grid";
        choices(
          kind,
          [
            ["", "Any"],
            ["text", "Text"],
            ["picture", "Pictures"],
          ],
          grid ? "picture" : recipe.kind || "",
        );
        kind.disabled = grid;
        term.placeholder = "e.g. cinema";
        term.value = recipe.term || "";
        for (const [el, title] of [
          [count, "Count"],
          [pack, "Pack"],
          [kind, "Type"],
          [term, "Keywords"],
        ])
          el.setAttribute("aria-label", r.name + " " + title);
        row.append(
          tag("strong", i + 1 + ". " + r.name),
          count,
          pack,
          kind,
          term,
        );
        target.append(row);
        const selected = new Set(recipe.sets || []);
        const sets = tag("details", "", "weekSets");
        const summary = tag("summary", "");
        const update = () => {
          summary.textContent = selected.size
            ? selected.size + " sets · " + [...selected].join(", ")
            : "All study sets";
        };
        update();
        sets.append(summary);
        sets.ontoggle = () => {
          if (!sets.open) return;
          const options = db.sourceSets(pack.value);
          sets.replaceChildren(summary);
          for (const name of new Set([...selected, ...options])) {
            const line = tag("label", ""), box = tag("input", "");
            box.type = "checkbox";
            box.checked = selected.has(name);
            box.onchange = () => {
              if (box.checked) selected.add(name);
              else selected.delete(name);
              update();
            };
            line.append(box, document.createTextNode(name + (options.includes(name) ? "" : " (missing)")));
            sets.append(line);
          }
        };
        pack.onchange = () => {
          sets.open = false;
          selected.clear();
          update();
        };
        target.append(sets);
        return { count, pack, kind, term, selected };
      });
      refresh();
      quickSetup();
      panel.showModal();
    });
  $("weekDate").onchange = () =>
    ($("weekNext").value = date($("weekDate").value));
  $("weekVenue").oninput = () => guard(refresh);
  $("weekSave").onclick = () =>
    guard(() => {
      if (persist(settings())) panel.close();
    });
  $("weekCancel").onclick = () => panel.close();
  $("weekHosted").onclick = () =>
    guard(() => {
      const config = settings(),
        n = get();
      Night.validate(n);
      if (
        !confirm(
          "Record " +
            Night.total(n) +
            " questions played at " +
            config.v +
            " on " +
            $("weekDate").value +
            "?",
        )
      )
        return;
      if (!persist(config)) return;
      db.markHosted(n.id, n.venue, n.date);
      quickSetup();
      $("weekSetup").open = true;
      refresh();
      status();
    });
  $("weekGenerate").onclick = () =>
    guard(() => {
      const config = settings(),
        n = get(),
        day = $("weekNext").value;
      if (!day) throw Error("Choose a date for the new quiz.");
      const rows = db.generate(
        config.v,
        config.rules,
        packs.map((p) => p.id),
      );
      const next = Night.fromPreset(Night.preset(n));
      next.venue = config.v;
      next.reserved = true;
      if (n.venue === config.v && n.seriesWeek) {
        next.seriesWeek = n.seriesWeek + 1;
        next.title = n.title.replace(/\s*· Week \d+$/, "") + " · Week " + next.seriesWeek;
      }
      next.date = day;
      next.rounds.forEach((r, i) => (r.recipe = config.rules[i]));
      next.rounds.forEach((r, i) => (r.questions = rows[i]));
      panel.close();
      install(next, true);
    });
  return { status };
}
