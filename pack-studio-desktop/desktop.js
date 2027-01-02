(() => {
  const db = window.packDesktop,
    status = $("mode"),
    B = StudioBook,
    uid = () => crypto.randomUUID();
  let id,
    timer,
    cache = new Map(),
    book = B.create(),
    active = 0,
    all = new Map(),
    archived = false;
  const blocks = new Map();
  const set = () => book.sets[active],
    category = (k) =>
      Object.hasOwn(subjects, k) ? subjects[k].title : k || "Other";
  const date = (n) =>
    new Date(n).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const tag = (name, text, cls) => {
    const e = document.createElement(name);
    e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const act = (text, run, cls) => {
    const b = tag("button", text, cls);
    b.onclick = () => guard(run);
    return b;
  };
  function guard(fn) {
    try {
      return fn();
    } catch (e) {
      alert(e.message);
    }
  }
  function choices(el, rows, value) {
    el.replaceChildren(...rows.map(([k, v]) => new Option(v, k)));
    el.value = value;
  }
  const categories = Object.entries(subjects)
    .map(([k, v]) => [k, v.title])
    .sort((a, b) => a[1].localeCompare(b[1]));
  function before(el, s) {
    $(el).insertAdjacentHTML("beforebegin", s);
  }
  function after(el, s) {
    $(el).insertAdjacentHTML("afterend", s);
  }
  document.querySelector("header span").textContent = "Pack Studio";
  before(
    "fresh",
    '<button id="drafts">Study library</button><button id="openFile">Open file…</button><input type="file" hidden id="packFile" accept=".quizpack"/>',
  );
  before(
    "play",
    '<em id="revision"></em><button id="saveDraft">Save</button><button id="versions">History</button>',
  );
  document
    .querySelector(".grid")
    .insertAdjacentHTML(
      "beforebegin",
      '<section id="organize"><label>Category<select id="category"></select></label><label id="topicPicker" hidden>Topic<select id="topicSelect"></select></label><label>Study set<select id="round"></select></label><label>Subcategory<input id="section" list="sections" placeholder="Choose or type a name" maxlength="100"><datalist id="sections"></datalist></label><button id="rename">Edit set</button><button id="addRound">＋ Set</button></section>',
    );
  before(
    "list",
    '<input type="search" id="find" aria-label="Search cards" placeholder="Search cards or tags"><select id="filter" aria-label="Filter cards"><option value="">All cards</option><option value="missing">Needs attention</option><option value="photo">With pictures</option><option value="plain">Without pictures</option></select>',
  );
  after(
    "index",
    '<button id="up" title="Move card up">↑</button><button id="down" title="Move card down">↓</button><button id="copyQuestion">Duplicate</button>',
  );
  $("storageNote").textContent =
    "Export a study pack to share sets and lists with friends. Your draft and version history stay on this computer.";
  after("storageNote", '<button id="clone">Duplicate pack</button>');
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="library"><section><h2>Study library</h2><div></div><button id="libraryNew" class="primary">＋ New study pack</button><button id="libraryOpen">Open file…</button><button data-dismiss>Close</button></section><section class="filters"><input id="search" type="search" placeholder="Search titles, sets, tags and cards"><select id="subject" aria-label="Filter category"></select><select id="sub" aria-label="Filter subcategory"></select><select id="archived"><option value="active">Active</option><option value="archive">Archived</option></select></section><div id="savedList"></div></dialog><dialog id="history"><section><h2>Version history</h2><div></div><button data-dismiss>Close</button></section><p id="historyTitle"></p><section><input id="note" placeholder="Name this snapshot" maxlength="100"><button id="snap" class="primary">Save snapshot</button></section><p>Restoring keeps your current work in history. The next export still uses a higher version.</p><div id="versionsList"></div></dialog><dialog id="roundEdit"><h2>Study set details</h2><label>Set name<input id="roundName" maxlength="100"></label><p id="roundInfo"></p><section><button id="removeRound">Delete set</button><div></div><button data-dismiss>Cancel</button><button id="applyRound" class="primary">Save</button></section></dialog>',
  );
  document
    .querySelectorAll("[data-dismiss]")
    .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  after("answer", '<audio id="sound" controls hidden></audio>');
  window.addEventListener("studyPreview", () => {
    const audio = $("sound"),
      c = current(),
      ref = reveal ? c.extra?.audioReveal : c.extra?.audio;
    const data = book.assets?.[ref];
    audio.hidden = !data;
    if (!data) {
      audio.removeAttribute("src");
      return;
    }
    if (audio.getAttribute("src") !== data) audio.src = data;
  });
  after("addRound", '<button id="newTopic">＋ Topic</button>');
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="create"><h2 id="createTitle">New study pack</h2><label id="packNameLabel">Pack title<input id="packName" maxlength="70" placeholder="World geography"></label><label>Category<select id="newCategory"></select></label><label id="startWith">Start with<select id="startType"><option value="cards">Study cards</option><option value="lists">A study list</option></select></label><label>Topic<input id="newTopicName" maxlength="90" placeholder="European capitals"></label><label>Subcategory<input id="newSection" list="suggestions" placeholder="Choose or type a name"><datalist id="suggestions"></datalist></label><label>First study set<input id="newSet" maxlength="90" placeholder="Northern Europe"></label><section><div></div><button id="cancelCreate">Cancel</button><button class="primary" id="make">Create pack</button></section></dialog><dialog id="locate"><section><h2>Find a study card</h2><div></div><button id="closeFind">Close</button></section><input type="search" id="query" placeholder="Search all sets by prompt, answer, explanation or tag"><div id="matches"></div></dialog>',
  );
  before(
    "export",
    '<button id="locateCard" title="Find in all study packs (Ctrl or Command + K)">Search</button><button id="nightLaunch">Quiz nights</button>',
  );
  $("export").textContent = "Release pack";
  $("fresh").textContent = "＋ New pack";
  $("openFile").textContent = "Open…";
  $("drafts").textContent = "Library";
  $("open").textContent = "Import";
  $("play").textContent = "▷ Study";
  $("storageNote").textContent =
    "Release a version to share a file. Drafts and quiz nights stay on this computer.";
  function copyTopic(dest, item) {
    const k = item.categoryId;
    const { sections, ...cat } =
      item.category ||
      (Object.hasOwn(subjects, k)
        ? subjects[k]
        : {
            id: k,
            title: k === "general" ? "General" : k,
            icon: "🧠",
            color: "#176451",
          });
    if (!dest.categories.some((c) => c.id === k)) dest.categories.push(cat);
    const topic = {
      id: uid(),
      title: item.topicName,
      categoryId: k,
      tags: [],
      color: cat.color,
      icon: cat.icon,
    };
    dest.topics.push(topic);
    return topic;
  }
  function copySet(item, topic, title) {
    return {
      ...B.round(title),
      topicId: topic.id,
      section: item.section,
      multi: !!item.multi,
    };
  }
  function assemble(title, selection) {
    mustSave();
    const fresh = B.create(),
      rows = [],
      topics = new Map(),
      sets = new Map();
    Object.assign(fresh, {
      library: uid(),
      categories: [],
      topics: [],
      sets: [],
      schema: 6,
      collections: [],
      lists: [],
    });
    for (const item of selection) {
      if (item.list) {
        item.list.id = "list-" + uid();
        for (const e of item.list.entries) e.id = uid();
        fresh.lists.push(item.list);
        continue;
      }
      const tk = item.draft + "/" + item.topicId,
        sk = item.draft + "/" + item.setId;
      if (!topics.has(tk)) {
        topics.set(tk, copyTopic(fresh, item));
      }
      if (!sets.has(sk)) {
        const group = copySet(item, topics.get(tk), item.setName);
        sets.set(sk, group);
        fresh.sets.push(group);
      }
      const c = item.card;
      c.id = "q-" + uid();
      if (c.extra) {
        delete c.extra.homeSetId;
        delete c.extra.legacyId;
      }
      rows.push(c);
      sets.get(sk).cardIds.push(c.id);
    }
    if (!rows.length) {
      fresh.categories = [
        { id: "general", title: "General", color: "#176451", icon: "🧠" },
      ];
      fresh.topics = [{ ...fresh.topic, title }];
      fresh.sets = [{ ...B.round(title), topicId: fresh.topic.id }];
    }
    fresh.topic = fresh.topics[0];
    install({ title, book: fresh, id: uid(), cards: rows });
    mustSave(true);
    checkpoint("Created from selection");
  }
  window.importGroupedStudyRows = (rows) => {
    const selection = rows.map((row, i) => {
      const [
        q,
        a,
        accept,
        hint,
        explanation,
        tags,
        w1,
        w2,
        w3,
        categoryId,
        topicName,
        section,
        setName,
      ] = row;
      if (row.length !== 13 || !categoryId || !topicName || !setName)
        throw Error("Check Category, Topic and Set in row " + (i + 2) + ".");
      const aliases = accept
        ?.split("|")
        .map((x) => x.trim())
        .filter((x) => x !== a.trim())
        .join(" | ");
      const card = { q, a, aliases, hint, explanation, tags };
      if (accept) card.match = { a, aliases, accept };
      if (w1 || w2 || w3) card.trapAnswers = [w1, w2, w3];
      return {
        draft: "csv",
        topicId: JSON.stringify([categoryId, topicName]),
        setId: JSON.stringify([categoryId, topicName, section, setName]),
        categoryId,
        topicName,
        section,
        setName,
        card,
      };
    });
    if (
      !confirm(
        "Import " +
          selection.length +
          " cards into a new text-only pack? Your current pack will stay in the library.",
      )
    )
      return false;
    assemble(selection[0].topicName + " import", selection);
    return true;
  };
  const find = makeFinder({
    db,
    assemble,
    choices,
    tag,
    act,
    category,
    currentId: () => id,
    prepare: () => {
      mustSave(!id && !demo);
    },
    go: (r) =>
      guard(() => {
        if (r.draft !== id) install(db.load(r.draft));
        else sync();
        if (r.kind === "list") lists.open(book.lists[Number(r.key.slice(1))]);
        else focusRound(r.j, r.n);
      }),
  });
  $("locateCard").onclick = () =>
    guard(() => {
      mustSave(!id);
      find();
    });
  gridEditor({
    tag,
    act,
    guard,
    getCards: () => cards,
    title: () => set().title,
    checkpoint,
    schedule,
    mustSave,
    openCard: (j) => {
      i = j;
      render();
      $("q").focus();
    },
    refresh: render,
  });
  const host = createHost({ db, act, tag, choices, uid, find, guard, deliver });
  $("nightLaunch").onclick = () =>
    guard(() => {
      mustSave();
      host.open();
    });
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="receipt"><h2>File saved</h2><p id="savedName"></p><p id="shareInfo"></p><section><button id="showExport">Show in folder</button><button id="copyMessage">Copy message</button><div></div><button class="primary" id="dismissReceipt">Done</button></section></dialog>',
  );
  $("dismissReceipt").onclick = () => $("receipt").close();
  $("showExport").onclick = () => db.showExport();
  $("copyMessage").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("shareInfo").textContent);
      $("copyMessage").textContent = "Copied";
    } catch {
      alert("Select and copy the message instead.");
    }
  };
  const distribution = tag("div", "");
  distribution.id = "distribution";
  $("receipt").querySelector("section").before(distribution);
  distribution.innerHTML = `
    <h3>Send to phone</h3>
    <p>Use a trusted Wi-Fi network. Anyone with the link on this network can download this file for 15 minutes.</p>
    <label id="shareEdition">Phone edition<select id="sharePlatform"><option value="wifi">Android / iPhone · full pack</option><option value="harmony">Huawei · drill cards only</option></select></label>
    <section><select aria-label="Network" id="shareNetwork"></select><button id="shareWifi">Start Wi-Fi transfer</button><button hidden id="shareStop">Stop</button></section>
    <details id="githubPanel"><summary>Publish to GitHub Releases</summary>
    <p>Everyone can download this pack, including pictures and answers. Review the destination before publishing.</p>
    <section><span id="shareRepo"></span><button id="connectRepo">Setup…</button><button id="shareGithub">Review release…</button></section></details>
    <p role="status" id="shareStatus"></p>
    <div id="shareResult" hidden><img alt="Scan to open link" id="shareCode"><input readonly aria-label="Share link" id="shareUrl"><button id="shareCopy">Copy link</button></div>`;
  const github = tag("dialog", "");
  github.id = "githubSetup";
  github.innerHTML = `<section><h2>Connect GitHub</h2><button id="closeGithub">Done</button></section>
    <p>Save a public library destination for this pack. Connecting does not upload anything.</p>
    <h3>1 · Sign in on this computer</h3>
    <p>Install GitHub CLI. In Terminal or PowerShell run <code>gh auth login</code>, choose GitHub.com and sign in with your browser.</p>
    <section><button id="ghInstall">Get GitHub CLI ↗</button><button id="ghCheck">Check account</button><span id="ghLogin"></span></section>
    <h3>2 · Choose a repository you own</h3>
    <p>Create a dedicated public repository in your personal account. Add a README when creating it. Subscribers only get a download link.</p>
    <section><button id="ghCreate">New repository ↗</button><input id="repoName" placeholder="Repository name only" aria-label="Repository name"><button class="primary" id="ghVerify">Check &amp; save</button></section>
    <p role="status" id="githubFeedback"></p><button id="disconnectRepo">Forget this destination</button>
    <h3>3 · Release when ready</h3>
    <p>Choose Release pack, save the file, then Review release. After publishing, use Study packs → Add library on your phone.</p>`;
  document.body.append(github);
  const target = tag("div", "");
  target.id = "releaseTarget";
  target.innerHTML =
    '<span></span><button id="setupRelease">GitHub setup…</button>';
  $("finish").querySelector("h2").after(target);
  const ghButton = act("GitHub…", openGithub);
  ghButton.id = "githubButton";
  $("export").before(ghButton);
  const repoKey = () => "githubDestination:" + book.pack.id;
  const savedRepo = () => localStorage.getItem(repoKey()) || "";
  const reserved = () => /^quizready-/i.test(book.pack.id);
  function showTarget() {
    const slug = savedRepo();
    target.firstChild.textContent = reserved()
      ? "Official pack ID · GitHub publishing disabled"
      : slug
        ? "GitHub · " + slug
        : "After saving, send by Wi-Fi or publish to GitHub.";
    $("shareRepo").textContent = reserved()
      ? "Official pack ID · personal packs only"
      : slug || "No repository connected";
    $("shareGithub").disabled = reserved() || !slug;
    $("githubPanel").open = !!slug && !reserved();
    $("disconnectRepo").hidden = !slug;
  }
  function openGithub() {
    showTarget();
    $("ghLogin").textContent = "";
    $("repoName").value = savedRepo().split("/")[1] || "";
    $("githubFeedback").textContent = reserved()
      ? "Select a personal pack first. Official IDs are protected."
      : savedRepo()
        ? "Connected to " + savedRepo()
        : "";
    $("ghVerify").disabled = reserved();
    github.showModal();
  }
  $("connectRepo").onclick = $("setupRelease").onclick = openGithub;
  $("closeGithub").onclick = () => github.close();
  $("disconnectRepo").onclick = () => {
    localStorage.removeItem(repoKey());
    showTarget();
    $("repoName").value = "";
    $("githubFeedback").textContent =
      "Destination forgotten. Existing releases are unchanged.";
  };
  for (const [button, action] of [
    ["ghInstall", "installCLI"],
    ["ghCreate", "newRepo"],
    ["ghCheck", "account"],
    ["ghVerify", "verify"],
  ]) {
    $(button).onclick = async () => {
      const key = repoKey(),
        name = $("repoName").value.trim();
      const feedback = $("githubFeedback");
      feedback.textContent = "Opening GitHub…";
      $(button).disabled = true;
      try {
        const result = await db.distribute(action, name);
        if (!github.open || key !== repoKey()) return;
        feedback.textContent = "";
        if (action === "account")
          $("ghLogin").textContent = "Signed in as " + result;
        if (action === "verify" && name === $("repoName").value.trim()) {
          localStorage.setItem(key, result);
          showTarget();
          feedback.textContent =
            "Connected to " + result + ". Nothing uploaded.";
        }
      } catch (e) {
        feedback.textContent = e.message;
      } finally {
        $(button).disabled = false;
      }
    };
  }
  let expiry;
  function clearLink() {
    clearTimeout(expiry);
    $("shareResult").hidden = true;
    $("shareStop").hidden = true;
    $("shareStatus").textContent = "";
  }
  async function stopShare() {
    clearLink();
    await db.distribute("stop");
  }
  $("shareStop").onclick = stopShare;
  $("receipt").oncancel = (e) => {
    if ($("dismissReceipt").disabled) e.preventDefault();
  };
  $("receipt").onclose = () => {
    if (!distribution.hidden && db.distribute && !$("shareStop").hidden)
      stopShare().catch(() => {});
  };
  $("shareCopy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("shareUrl").value);
      $("shareCopy").textContent = "Copied";
    } catch {
      $("shareUrl").select();
    }
  };
  async function sendPack(wifi) {
    $("shareWifi").disabled =
      $("shareGithub").disabled =
      $("dismissReceipt").disabled =
        true;
    try {
      await stopShare();
      $("shareStatus").textContent = wifi
        ? "Starting transfer…"
        : "Checking your GitHub account…";
      const result = await db.distribute(
        wifi ? $("sharePlatform").value : "github",
        wifi ? $("shareNetwork").value : savedRepo(),
      );
      if (!result) {
        clearLink();
        return;
      }
      if (!$("receipt").open) {
        await stopShare();
        return;
      }
      if (wifi) {
        $("shareStop").hidden = false;
        expiry = setTimeout(() => {
          clearLink();
          $("shareStatus").textContent = "Transfer expired.";
        }, result.expires - Date.now());
      }
      $("shareStatus").textContent = wifi
        ? "Scan with your phone camera, download, then choose Study packs → Import. Keep this window open."
        : "Published. In Study packs → Add library, enter " +
          result.slug +
          " or paste the link below.";
      $("shareCode").src = result.qr;
      $("shareUrl").value = result.url;
      $("shareCopy").textContent = "Copy link";
      $("shareResult").hidden = false;
      $("shareResult").scrollIntoView({ block: "nearest" });
    } catch (e) {
      $("shareStatus").textContent = e.message;
    } finally {
      $("shareWifi").disabled = !$("shareNetwork").value;
      $("dismissReceipt").disabled = false;
      showTarget();
    }
  }
  $("shareWifi").onclick = () => sendPack(true);
  $("shareGithub").onclick = () => sendPack(false);
  function receipt(filename, message) {
    distribution.hidden =
      !db.distribute || !filename.toLowerCase().endsWith(".quizpack");
    if (!distribution.hidden) {
      clearLink();
      showTarget();
      $("shareWifi").disabled = $("shareGithub").disabled = true;
      db.distribute("addresses")
        .then(({ rows, archive, harmony }) => {
          showTarget();
          $("sharePlatform").value = "wifi";
          $("shareEdition").hidden = !archive;
          $("sharePlatform").options[1].disabled = !harmony;
          $("sharePlatform").options[1].textContent = harmony
            ? "Huawei · drill cards only"
            : "Huawei · unavailable for this archive";
          $("shareNetwork").replaceChildren(
            ...rows.map(
              (x) => new Option(x.name + " · " + x.address, x.address),
            ),
          );
          $("shareWifi").disabled = !rows.length;
          if (!rows.length)
            $("shareStatus").textContent =
              "Connect to a private network to share via Wi-Fi.";
        })
        .catch((e) => ($("shareStatus").textContent = e.message));
    }
    $("savedName").textContent = filename;
    $("shareInfo").textContent = message;
    $("shareInfo").hidden = $("copyMessage").hidden = !message;
    $("copyMessage").textContent = "Copy message";
    $("receipt").showModal();
  }
  function deliver(name, ext, content) {
    const filename = db.deliver(name, ext, content);
    if (filename)
      receipt(
        filename,
        ext === "quiz"
          ? "Open the attached " + name + ".quiz with QuizReady to play."
          : "",
      );
    return filename;
  }
  $("finish").querySelector("h2").textContent = "Release a study pack";
  $("finish").querySelector("p:last-of-type").textContent =
    "Save a local file to send to friends. No upload. Pictures, answers and back pictures are included.";
  after("summary", '<div id="releaseChanges"></div>');
  before(
    "save",
    '<label>What changed? <span>Optional</span><textarea id="releaseNote" rows="2" placeholder="New music lists and corrected spellings"></textarea></label>',
  );
  $("releaseNote").oninput = () => {
    book.pendingNote = $("releaseNote").value;
    schedule();
  };
  after("clone", '<button id="dataOut">Export data…</button>');
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="chooseData"><h2>Export study data</h2><p>UTF-8 CSV for a spreadsheet or another editor. Pictures and audio stay in the pack.</p><label>Include<select id="dataScope"></select></label><section><button id="dataCancel">Cancel</button><div></div><button class="primary" id="dataSave">Save CSV</button></section></dialog>',
  );
  $("dataOut").onclick = () =>
    guard(() => {
      mustSave(true);
      choices(
        $("dataScope"),
        [
          ["current", "Current set"],
          ["all", "All sets"],
          ...(book.lists || []).map((l, i) => [String(i), l.title + " · list"]),
        ],
        onlyLists() ? "0" : "current",
      );
      $("chooseData").showModal();
    });
  $("dataCancel").onclick = () => $("chooseData").close();
  $("dataSave").onclick = () =>
    guard(() => {
      const scope = $("dataScope").value,
        l = book.lists?.[Number(scope)];
      const rows = l
        ? [
            [...l.columns, "Accept"],
            ...l.entries.map((e) => [...e.values, e.accept]),
          ]
        : [
            [
              "Question",
              "Answer",
              "Accept",
              "Hint",
              "Explanation",
              "Tags",
              "Wrong1",
              "Wrong2",
              "Wrong3",
              "Category",
              "Topic",
              "Section",
              "Set",
            ],
            ...(scope === "all" ? book.sets : [set()]).flatMap((s) => {
              const t =
                book.topics?.find((x) => x.id === s.topicId) || book.topic;
              return s.cardIds.map((key) => {
                const c = all.get(key);
                return [
                  c.q,
                  c.a,
                  c.match && c.match.a === c.a && c.aliases === c.match.aliases
                    ? c.match.accept
                    : acceptSpec(c),
                  c.hint,
                  c.explanation,
                  c.tags,
                  ...[0, 1, 2].map((i) => c.trapAnswers?.[i]),
                  t.categoryId,
                  t.title,
                  s.section,
                  s.title,
                ];
              });
            }),
          ];
      $("chooseData").close();
      deliver(
        l?.title || (scope === "all" ? $("title").value : set().title),
        "csv",
        Night.csv(rows),
      );
    });
  function createForm(adding) {
    $("packNameLabel").hidden = adding;
    $("startWith").hidden = adding;
    $("startType").value = "cards";
    $("startType").onchange = () => {
      for (const k of ["newTopicName", "newSection", "newSet"])
        $(k).closest("label").hidden = $("startType").value === "lists";
    };
    $("startType").onchange();
    $("createTitle").textContent = adding ? "New topic" : "New study pack";
    $("make").textContent = adding ? "Add topic" : "Create pack";
    choices(
      $("newCategory"),
      categories,
      adding ? book.topic.categoryId : "geography",
    );
    $("newCategory").onchange = () => {
      const names = subjects[$("newCategory").value].sections;
      $("suggestions").replaceChildren(...names.map((n) => new Option(n, n)));
      $("newSection").value = "";
    };
    $("newCategory").onchange();
    for (const k of ["packName", "newTopicName", "newSet"]) $(k).value = "";
    $("cancelCreate").onclick = () => $("create").close();
    $("make").onclick = () =>
      guard(() => {
        const name = $("packName").value.trim(),
          ct = $("newCategory").value;
        if (!adding && !name) return $("packName").focus();
        const tName = $("newTopicName").value.trim() || (!adding ? name : "");
        if (!tName) return $("newTopicName").focus();
        mustSave();
        const { sections, ...cat } = subjects[ct];
        const t = {
          id: "topic-" + uid(),
          title: tName,
          categoryId: ct,
          tags: [],
          color: cat.color,
          icon: cat.icon,
        };
        const s = {
          ...B.round($("newSet").value.trim() || tName),
          topicId: t.id,
          section: $("newSection").value.trim() || undefined,
        };
        if (!adding) {
          const fresh = B.create();
          Object.assign(fresh, {
            library: uid(),
            topics: [],
            sets: [],
            categories: [],
            schema: 6,
            collections: [],
            topic: t,
          });
          book = fresh;
          id = uid();
          archived = false;
          cache.clear();
          blocks.clear();
          demo = false;
          all.clear();
          $("title").value = name;
          $("creator").value = "Me";
        }
        if (!book.categories.some((c) => c.id === ct))
          book.categories.push(cat);
        book.topics.push(t);
        book.sets.push(s);
        focusRound(book.sets.length - 1);
        sync();
        mustSave(true);
        $("create").close();
        if (!adding && $("startType").value === "lists") {
          $("studyLists").click();
          $("lsNew").click();
        } else $("q").focus();
      });
    $("create").showModal();
    $(adding ? "newTopicName" : "packName").focus();
  }
  $("newTopic").onclick = () => createForm(true);
  $("fresh").onclick = () => createForm(false);
  function sync() {
    const s = set();
    s.multi = $("multi").checked;
    s.cardIds = cards.map((c) => {
      c.id ??= "q-" + uid();
      all.set(c.id, c);
      return c.id;
    });
    const used = new Set(book.sets.flatMap((x) => x.cardIds));
    for (const key of all.keys()) if (!used.has(key)) all.delete(key);
  }
  const lists = studyLists({
    getBook: () => book,
    tag,
    act,
    choices,
    categories,
    uid,
    schedule,
    mustSave,
    checkpoint,
    guard,
  });
  function version() {
    lists.refresh();
    $("revision").textContent = book.pack.version
      ? "v" + book.pack.version + " · draft"
      : "New draft";
    document.title =
      ($("title").value || "Untitled") + " — QuizReady Pack Studio";
  }
  function organize() {
    $("newTopic").hidden = !book.library;
    $("topicPicker").hidden = !book.library;
    if (book.library) {
      book.topic = book.topics.find((t) => t.id === set().topicId);
      const k = book.topic.categoryId;
      choices(
        $("category"),
        book.categories
          .filter((c) =>
            book.topics.some(
              (t) =>
                t.categoryId === c.id &&
                book.sets.some((s) => s.topicId === t.id),
            ),
          )
          .map((c) => [c.id, c.title]),
        k,
      );
      choices(
        $("topicSelect"),
        book.topics
          .filter(
            (t) =>
              t.categoryId === k && book.sets.some((s) => s.topicId === t.id),
          )
          .map((t) => [t.id, t.title]),
        book.topic.id,
      );
      choices(
        $("round"),
        book.sets
          .map((s, j) => [j, s])
          .filter(([j, s]) => s.topicId === book.topic.id)
          .map(([j, s]) => [j, s.title]),
        active,
      );
    } else {
      const k = book.topic.categoryId || "other";
      choices(
        $("category"),
        Object.hasOwn(subjects, k) ? categories : [...categories, [k, k]],
        k,
      );
      choices(
        $("round"),
        book.sets.map((s, j) => [j, j + 1 + " · " + s.title]),
        active,
      );
    }
    const k = book.topic.categoryId || "other";
    $("section").value = set().section || "";
    const names = new Set([
      ...(Object.hasOwn(subjects, k) ? subjects[k].sections : []),
      ...book.sets
        .filter(
          (s) =>
            !book.library ||
            book.topics.find((t) => t.id === s.topicId)?.categoryId === k,
        )
        .map((s) => s.section)
        .filter(Boolean),
    ]);
    $("sections").replaceChildren(...[...names].map((n) => new Option(n, n)));
    version();
  }
  function focusRound(j, index = 0) {
    active = j;
    cards = set().cardIds.map((key) => all.get(key));
    if (!cards.length) cards = [blank()];
    i = Math.max(0, Math.min(index, cards.length - 1));
    $("multi").checked = !!set().multi;
    $("find").value = $("filter").value = "";
    organize();
    render();
  }
  function save(force = false) {
    clearTimeout(timer);
    if (!dirty && !force) return true;
    try {
      sync();
      id ??= uid();
      const next = new Map();
      function store(data) {
        if (data.startsWith("qrmedia://")) return data;
        const ref = cache.get(data) || next.get(data) || db.put(data);
        next.set(data, ref);
        return ref;
      }
      const snapshot = [...all.values()].map((c) => {
        const r = { ...c };
        delete r.credit;
        for (const k of ["src", "original"]) if (c[k]) r[k] = store(c[k]);
        return r;
      });
      const assets = Object.fromEntries(
        Object.entries(book.assets || {}).map(([k, v]) => [k, store(v)]),
      );
      let keys;
      if (book.library) {
        keys = [];
        for (let n = 0; n < snapshot.length; n += 250) {
          const text = JSON.stringify(snapshot.slice(n, n + 250));
          const prev = blocks.get(n);
          const key = prev?.text === text ? prev.key : db.block(text);
          keys.push(key);
          blocks.set(n, { text, key });
        }
      }
      db.save({
        id,
        archived,
        blocks: keys,
        total: snapshot.length,
        book: { ...book, assets },
        active,
        title: $("title").value,
        creator: $("creator").value,
        multi: $("multi").checked,
        index: i,
        cards: keys ? [] : snapshot,
      });
      cache = next;
      dirty = false;
      demo = false;
      version();
      status.textContent = "Saved locally · " + new Date().toLocaleTimeString();
      return true;
    } catch (e) {
      dirty = true;
      status.textContent = "Save failed · " + e.message;
      return false;
    }
  }
  function schedule() {
    dirty = true;
    status.textContent = "Saving…";
    clearTimeout(timer);
    timer = setTimeout(save, 350);
  }
  function mustSave(force = false) {
    if (!save(force)) throw Error(status.textContent);
  }
  function install(d) {
    blocks.clear();
    cache.clear();
    demo = false;
    dirty = false;
    id = d.id;
    archived = !!d.archived;
    book = d.book || B.create();
    active = d.active || 0;
    $("creator").value = d.creator || "Me";
    $("title").value = d.title;
    if (!d.book) {
      cards = d.cards;
      $("multi").checked = d.multi;
      all.clear();
      sync();
    }
    all = new Map(d.cards.map((c) => [c.id, c]));
    focusRound(active, d.index);
    status.textContent = "Opened from this computer";
  }
  function copy(d) {
    if (!d.book) {
      install(d);
      d.book = book;
    }
    B.fork(d.book, d.cards);
    install({ ...d, id: uid(), archived: false, title: d.title + " (copy)" });
    mustSave(true);
  }
  function checkpoint(label) {
    mustSave(!id);
    db.checkpoint(id, label);
  }
  function restore(key) {
    const d = db.load(id, key);
    if (
      !confirm(
        "Restore this version? Your current draft will be saved in History.",
      )
    )
      return;
    checkpoint("Before restore");
    const latest = book.pack.version;
    install(d);
    book.pack.version = latest;
    mustSave(true);
    $("history").close();
  }
  function history() {
    mustSave(!id);
    $("historyTitle").textContent =
      $("title").value + " · " + $("revision").textContent;
    const list = $("versionsList");
    list.replaceChildren();
    const entries = db.history(id);
    if (db.list().some((x) => x.id === id && x.previous && !x.error))
      entries.push({ key: true, note: "Previous autosave" });
    for (const h of entries) {
      const row = tag("section", "", "item"),
        body = tag("div", "");
      body.append(
        tag("strong", h.note),
        tag(
          "p",
          h.saved
            ? date(h.saved) + " · " + h.count + " cards"
            : "Last local edit",
        ),
      );
      row.append(
        body,
        act("Restore", () => restore(h.key)),
      );
      list.append(row);
    }
    if (!entries.length)
      list.textContent =
        "Named snapshots and exported versions will appear here.";
    if (!$("history").open) $("history").showModal();
  }
  $("versions").onclick = () => guard(history);
  $("snap").onclick = () =>
    guard(() => {
      checkpoint($("note").value.trim() || "Manual snapshot");
      $("note").value = "";
      history();
    });
  $("clone").onclick = () =>
    guard(() => {
      mustSave(true);
      copy(db.load(id));
    });
  function showDrafts() {
    mustSave();
    const entries = db.list().filter((x) => !x.error),
      recent = entries.filter(
        (x) =>
          !x.previous || !entries.some((y) => !y.previous && x.id === y.id),
      );
    const cat = $("subject"),
      sub = $("sub");
    const keys = [
      ...new Set(recent.flatMap((x) => x.categories || [x.category])),
    ];
    choices(
      cat,
      [["", "All categories"], ...keys.map((k) => [k, category(k)])],
      keys.includes(cat.value) ? cat.value : "",
    );
    function refresh() {
      const rows = recent.filter(
        (x) =>
          (!cat.value || (x.categories || [x.category]).includes(cat.value)) &&
          x.archived === ($("archived").value === "archive"),
      );
      const names = [
        ...new Set(
          rows.flatMap((x) =>
            x.groups
              ? x.groups
                  .filter(([k]) => !cat.value || cat.value === k)
                  .map((g) => g[1])
                  .filter(Boolean)
              : x.sections,
          ),
        ),
      ].sort();
      choices(
        sub,
        [["", "All subcategories"], ...names.map((n) => [n, n])],
        names.includes(sub.value) ? sub.value : "",
      );
      const list = $("savedList");
      list.replaceChildren();
      const term = $("search").value.trim();
      for (const x of rows) {
        if (
          sub.value &&
          !x.groups?.some(
            ([k, v]) => (!cat.value || k === cat.value) && v === sub.value,
          ) &&
          !(!x.groups && x.sections.includes(sub.value))
        )
          continue;
        if (
          ![
            x.title,
            x.creator,
            x.searchText,
            category(x.category),
            ...x.sections,
          ]
            .join(" ")
            .toLowerCase()
            .includes(term.toLowerCase()) &&
          (x.previous || !db.search([x.id], { term, limit: 1 }).total)
        )
          continue;
        const row = tag(
            "section",
            "",
            "item" + (x.id === id ? " current" : ""),
          ),
          body = tag("div", "");
        body.append(
          tag(
            "small",
            x.categories
              ? new Set(x.categories).size +
                  " categories · " +
                  x.categories.length +
                  " topics"
              : [category(x.category), ...x.sections].join(" / "),
          ),
          tag(
            "strong",
            (x.title || "Untitled") + (x.previous ? " · Recovery copy" : ""),
          ),
          tag(
            "p",
            x.rounds +
              " sets · " +
              x.count +
              " cards · " +
              (x.listCount ? x.listCount + " lists · " : "") +
              date(x.modified),
          ),
        );
        row.append(body, tag("em", x.revision ? "v" + x.revision : "Draft"));
        const load = () => db.load(x.id, x.previous);
        if (!x.archived)
          row.append(
            act(
              "Open",
              () => {
                install(load());
                $("library").close();
                if (x.previous) mustSave(true);
              },
              "primary",
            ),
          );
        row.append(
          act("Duplicate", () => {
            copy(load());
            $("library").close();
          }),
        );
        if (!x.previous)
          row.append(
            act(x.archived ? "Unarchive" : "Archive", () => {
              db.archive(x.id, !x.archived);
              if (id === x.id) archived = !x.archived;
              showDrafts();
            }),
          );
        list.append(row);
      }
      if (!list.children.length)
        list.append(
          tag(
            "p",
            recent.length
              ? "No matching packs. Try another filter."
              : "Build your own study library. Start with a blank pack, import spreadsheet cards or open a .quizpack from a friend.",
          ),
        );
    }
    for (const k of ["subject", "sub", "archived", "search"])
      $(k).oninput = refresh;
    refresh();
    if (!$("library").open) $("library").showModal();
  }
  $("drafts").onclick = () => guard(showDrafts);
  $("libraryNew").onclick = () => {
    $("library").close();
    $("fresh").click();
  };
  $("libraryOpen").onclick = () => {
    $("library").close();
    $("openFile").click();
  };
  $("topicSelect").onchange = () => {
    sync();
    focusRound(
      book.sets.findIndex((s) => s.topicId === $("topicSelect").value),
    );
  };
  $("category").onchange = () => {
    if (book.library) {
      sync();
      const j = book.sets.findIndex(
        (s) =>
          book.topics.find((t) => t.id === s.topicId)?.categoryId ===
          $("category").value,
      );
      if (j >= 0) focusRound(j);
      else organize();
      return;
    }
    if (
      book.sets.some((x) => x.section) &&
      !confirm(
        "Change the category for all sets and clear their subcategories? Cancel to keep the current grouping.",
      )
    )
      return organize();
    if (book.sets.some((x) => x.section)) {
      try {
        checkpoint("Before changing category");
      } catch (e) {
        alert(e.message);
        return organize();
      }
    }
    book.topic.categoryId = $("category").value;
    for (const s of book.sets) delete s.section;
    organize();
    schedule();
  };
  $("section").oninput = () => {
    set().section = $("section").value.trim();
    schedule();
  };
  $("round").onchange = () => {
    sync();
    focusRound(Number($("round").value));
    schedule();
  };
  function editRound(add) {
    $("roundName").value = add
      ? "Study set " + (book.sets.length + 1)
      : set().title;
    $("roundInfo").textContent = add
      ? "The new set will use this pack’s category."
      : cards.length + " cards in this set.";
    $("removeRound").hidden = add || book.sets.length < 2;
    $("applyRound").onclick = () => {
      const title = $("roundName").value.trim();
      if (!title) return $("roundName").focus();
      if (add) {
        sync();
        book.sets.push({ ...B.round(title), topicId: book.topic.id });
        focusRound(book.sets.length - 1);
        sync();
      } else {
        set().title = title;
        organize();
      }
      $("roundEdit").close();
      schedule();
    };
    $("roundEdit").showModal();
    $("roundName").select();
  }
  $("addRound").onclick = () => editRound(true);
  $("rename").onclick = () => editRound(false);
  $("removeRound").onclick = () =>
    guard(() => {
      if (!confirm("Delete this set and its cards? A snapshot will be kept."))
        return;
      checkpoint("Before deleting " + set().title);
      book.sets.splice(active, 1);
      focusRound(0);
      schedule();
      $("roundEdit").close();
    });
  // Keep the clipboard in Studio. Library images are immutable references until
  // export, so copying thousands of rows doesn't decode all the JPEGs.
  function captureRows(rows) {
    if (!rows.length) throw Error("Select cards first.");
    if (rows.some((c) => c.extra?.audio || c.extra?.audioReveal))
      throw Error(
        "This selection includes audio. Select text and picture cards only.",
      );
    return structuredClone({
      rows,
      source: id,
      title: $("title").value,
      setId: set().id,
      setName: set().title,
      section: set().section,
      multi: $("multi").checked,
      topicId: book.topic.id,
      topicName: book.topic.title || $("title").value,
      categoryId: book.topic.categoryId || "general",
      category: book.categories?.find((c) => c.id === book.topic.categoryId),
    });
  }
  function destinations() {
    mustSave(true);
    return db
      .list()
      .filter(
        (d) => !d.error && !d.archived && !d.previous && d.destinations?.length,
      );
  }
  function placeholder(cards) {
    const first = cards[0];
    return (
      cards.length === 1 &&
      ![
        first.q,
        first.a,
        first.hint,
        first.aliases,
        first.tags,
        first.explanation,
        first.src,
        first.original,
        first.filename,
        first.trapAnswers?.join(""),
        first.extra?.audio,
        first.extra?.audioReveal,
        first.extra?.notes,
        first.photoMissing,
      ].some(Boolean)
    );
  }
  function pasteRows(
    batch,
    destination = id,
    target = set().id,
    title,
    newSet,
  ) {
    mustSave(true);
    if (title) {
      const { rows, source, ...info } = batch;
      assemble(
        title,
        structuredClone(rows).map((card) => ({ ...info, draft: source, card })),
      );
      return cards;
    }
    // Older, single-topic packs require embedded media instead of archive URLs.
    const incoming =
      destination && destination !== id ? db.load(destination) : null;
    const dest = incoming ? incoming.book : book;
    const replaceBlank =
      newSet &&
      dest.library &&
      dest.sets.length === 1 &&
      !dest.lists?.length &&
      placeholder(incoming ? incoming.cards : cards);
    const j = newSet
      ? replaceBlank
        ? 0
        : dest.sets.length
      : dest.sets.findIndex((s) => s.id === target);
    if (j < 0 || incoming?.archived)
      throw Error("Choose an available destination set.");
    const copies = structuredClone(batch.rows);
    for (const card of copies) {
      card.id = "q-" + uid();
      if (card.extra) {
        delete card.extra.homeSetId;
        delete card.extra.legacyId;
      }
      if (!dest.library)
        for (const key of ["src", "original"])
          if (card[key]?.startsWith("qrmedia://"))
            card[key] = db.embeddedPicture(card[key]);
    }
    db.checkpoint(
      incoming?.id || id,
      "Before copying " +
        copies.length +
        " cards into " +
        (newSet || dest.sets[j].title),
    );
    if (newSet) {
      const topic = dest.library
        ? dest.topics.find(
            (t) =>
              t.categoryId === batch.categoryId && t.title === batch.topicName,
          ) || copyTopic(dest, batch)
        : dest.topic;
      dest.sets[j] = copySet(batch, topic, newSet);
      if (replaceBlank && !incoming) focusRound(0);
    }
    if (incoming) install(incoming);
    if (active !== j) focusRound(j);
    if (placeholder(cards)) cards = [];
    i = cards.length;
    cards = cards.concat(copies);
    $("find").value = $("filter").value = "";
    change();
    render();
    mustSave(true);
    return copies;
  }
  const explorer = cardExplorer({
    tag,
    act,
    guard,
    book: () => book,
    set,
    category,
    captureRows,
    destinations,
    pasteRows,
    currentId: () => id,
    reopen(source) {
      mustSave();
      const draft = db.load(source);
      if (draft.archived) throw Error("This pack is archived.");
      install(draft);
    },
    choose(j) {
      sync();
      focusRound(j);
      schedule();
    },
  });
  $("q").placeholder = "Question, clue or term";
  $("add").title = "Add a card · Ctrl or Command + Enter";
  $("add").setAttribute("aria-label", "Add a study card");
  window.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]") || (!e.ctrlKey && !e.metaKey))
      return;
    if (e.key === "Enter") {
      e.preventDefault();
      $("add").click();
    }
    if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      $("find").select();
    }
    if (e.key.toLowerCase() === "d") {
      e.preventDefault();
      $("copyQuestion").click();
    }
  });
  for (const [k, delta] of [
    ["up", -1],
    ["down", 1],
  ])
    $(k).onclick = () => {
      if (!cards[i + delta]) return;
      [cards[i], cards[i + delta]] = [cards[i + delta], cards[i]];
      i += delta;
      change();
      render();
    };
  $("copyQuestion").onclick = () => {
    const c = structuredClone(current());
    c.id = "q-" + uid();
    cards.splice(++i, 0, c);
    change();
    render();
    $("q").select();
  };
  window.addEventListener("draftchange", schedule);
  window.addEventListener("beforedraftreset", (e) => {
    if (!save()) e.preventDefault();
  });
  window.addEventListener("draftreset", () => {
    id = undefined;
    archived = false;
    cache.clear();
    book = B.create();
    active = 0;
    all.clear();
    $("find").value = $("filter").value = "";
    organize();
  });
  $("saveDraft").onclick = () => guard(() => mustSave(true));
  $("creator").addEventListener("input", schedule);
  window.onbeforeunload = (e) => {
    if (!save()) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  window.openStudyFile = async (file) => {
    const archive = (await file.slice(0, 2).text()) === "PK";
    if (!archive && file.size > 500 * 1024 * 1024)
      throw Error("File exceeds 500 MB.");
    const busy = tag("dialog", "Opening study library…");
    document.body.append(busy);
    busy.showModal();
    let d;
    try {
      d = archive
        ? await db.readLibrary()
        : B.fromFile(JSON.parse(await file.text()));
    } finally {
      busy.remove();
    }

    mustSave();
    const existing = db
      .list()
      .find((x) => !x.previous && x.packId === d.book.pack.id);
    if (existing) {
      if (d.book.pack.version > existing.revision) {
        if (
          !confirm(
            "A newer version is available. Save your current draft to History and open the newer version?",
          )
        )
          return;
        db.checkpoint(existing.id, "Before opening v" + d.book.pack.version);
        install({ ...d, id: existing.id });
        mustSave(true);
        checkpoint("Opened v" + book.pack.version);
      } else if (
        confirm(
          "This pack is already in Study library. Open your saved draft? Choose Cancel to import the selected file as a separate copy.",
        )
      )
        install(db.load(existing.id));
      else copy(d);
    } else {
      install({ ...d, id: uid() });
      mustSave(true);
      checkpoint("Opened v" + book.pack.version);
    }
  };
  $("openFile").onclick = () => $("packFile").click();
  $("packFile").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (f)
      try {
        await window.openStudyFile(f);
      } catch (err) {
        alert(err.message);
      }
  };
  function onlyLists() {
    if (!book.lists?.length || all.size !== 1 || book.sets.length !== 1)
      return false;
    const c = all.values().next().value;
    return ![
      c.q,
      c.a,
      c.src,
      c.original,
      c.tags,
      c.explanation,
      c.hint,
      c.aliases,
      c.trapAnswers?.join(""),
      c.extra?.audio,
    ].some(Boolean);
  }
  $("export").onclick = () =>
    guard(() => {
      mustSave(true);
      if (!lists.validate()) return;
      if (!onlyLists())
        for (const [j, s] of book.sets.entries()) {
          const index = s.cardIds.findIndex((key) => {
            const c = all.get(key);
            return (
              !c.q.trim() ||
              !c.a.trim() ||
              (!(
                c.match &&
                c.match.a === c.a &&
                c.match.aliases === c.aliases
              ) &&
                !validAliases(c)) ||
              (s.multi && !fourReady(c))
            );
          });
          if (index >= 0 || !s.cardIds.length) {
            focusRound(j, Math.max(0, index));
            return alert(
              "Complete the highlighted card in " +
                s.title +
                " before exporting.",
            );
          }
        }
      if (!$("title").value.trim()) return $("title").focus();
      $("summary").textContent =
        $("title").value +
        " · " +
        (onlyLists()
          ? ""
          : book.sets.length + " sets · " + all.size + " cards · ") +
        (book.lists?.length || 0) +
        " lists · Version " +
        (book.pack.version + 1) +
        ". " +
        (book.pack.version
          ? "Updates the existing pack in QuizReady. Duplicate it first to create a separate pack."
          : "First release of this pack.");
      const delta = book.pack.version ? db.changes(id) : null;
      const overview = $("releaseChanges");
      overview.replaceChildren();
      if (delta) {
        overview.append(tag("small", "Since v" + book.pack.version));
        for (const [kind, counts] of Object.entries(delta)) {
          if (onlyLists() && kind !== "lists") continue;
          overview.append(
            tag(
              "p",
              kind.charAt(0).toUpperCase() +
                kind.slice(1) +
                " · " +
                counts.added +
                " new · " +
                counts.edited +
                " edited · " +
                counts.removed +
                " removed",
            ),
          );
        }
      }
      const photos = [...all.values()].filter((c) => c.src).length;
      const originals = [...all.values()].filter((c) => c.original).length;
      $("finish").querySelector("p:last-of-type").textContent =
        "Saves one local file. You decide where to send it. Includes answers" +
        (photos ? ", " + photos + " picture cards" : "") +
        (originals ? " and " + originals + " back pictures" : "") +
        ".";
      $("save").textContent = "Save v" + (book.pack.version + 1) + " .quizpack";
      $("releaseNote").value = book.pendingNote || "";
      const missing = [...all.values()].filter((c) => c.photoMissing).length;
      if (
        missing &&
        !confirm(
          missing + " pictures are missing. Release those cards as text only?",
        )
      )
        return;
      $("creator").closest("label").hidden = !!book.library;
      showTarget();
      $("finish").showModal();
    });
  $("save").onclick = () =>
    guard(() => {
      mustSave();
      const doc = B.toFile(
        book,
        onlyLists() ? [] : [...all.values()],
        $("title").value,
        $("creator").value,
        book.pack.version + 1,
        acceptSpec,
      );
      const filename = db.writePack(
        $("title").value + " v" + (book.pack.version + 1),
        book.library ? doc : JSON.stringify(doc),
        $("releaseNote").value.trim(),
      );
      if (!filename) return;
      book.pack.version++;
      book.pendingNote = "";
      mustSave(true);
      const note = $("releaseNote").value.trim();
      checkpoint("Exported v" + book.pack.version + (note ? " · " + note : ""));
      $("releaseNote").value = "";
      $("finish").close();
      if (typeof filename === "string")
        receipt(
          filename,
          $("title").value +
            " v" +
            book.pack.version +
            " — open the attached .quizpack in QuizReady to import the study library." +
            (note ? " " + note : ""),
        );
      status.textContent =
        "Exported v" + book.pack.version + " · Saved locally";
    });
  db.commands((key) => {
    if (key === "saveDraft") {
      if ($("night").open) host.save();
      else save(true);
    } else if (!document.querySelector("dialog[open]")) $(key).click();
  });
  organize();
  explorer.refresh();
  guard(() => {
    const latest = db
      .list()
      .find((x) => !x.error && !x.previous && !x.archived);
    if (latest) install(db.load(latest.id));
    else {
      status.textContent = "Example · Edit to save a local draft";
      showDrafts();
    }
  });
  db.ready?.();
})();
