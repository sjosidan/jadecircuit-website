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
    const data = book.assets[ref];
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
  after("clone", '<button id="locateCard">Find across sets</button>');
  $("closeFind").onclick = () => $("locate").close();
  $("locateCard").onclick = () => {
    sync();
    $("query").value = "";
    $("matches").textContent = "";
    $("locate").showModal();
    $("query").focus();
  };
  $("query").oninput = () => {
    const q = $("query").value.trim().toLowerCase(),
      results = $("matches");
    results.replaceChildren();
    if (!q) return;
    for (const [j, s] of book.sets.entries())
      for (const [n, key] of s.cardIds.entries()) {
        const c = all.get(key);
        if (
          ![c.q, c.a, c.explanation, c.tags, c.aliases]
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
          continue;
        results.append(
          act(s.title + " · " + c.q + " → " + c.a, () => {
            focusRound(j, n);
            $("locate").close();
          }),
        );
        if (results.children.length >= 60) {
          results.append(
            tag(
              "p",
              "Showing the first 60 results. Narrow the search to see more.",
            ),
          );
          return;
        }
      }
    if (!results.children.length) results.textContent = "No matching cards.";
  };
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
        Object.entries(book.assets).map(([k, v]) => [k, store(v)]),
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
            .includes($("search").value.trim().toLowerCase())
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
  function filter() {
    const q = $("find").value.trim().toLowerCase(),
      f = $("filter").value;
    [...$("list").children].forEach((b, j) => {
      const c = cards[j];
      b.hidden =
        ![c.q, c.a, c.hint, c.aliases, c.tags, c.explanation]
          .join(" ")
          .toLowerCase()
          .includes(q) ||
        (f === "missing" && !!valid(c) && !c.photoMissing) ||
        (f === "photo" && !c.src) ||
        (f === "plain" && !!c.src);
      b.title = c.q;
    });
    $("up").disabled = i === 0;
    $("down").disabled = i === cards.length - 1;
  }
  $("find").oninput = $("filter").onchange = filter;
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
  window.addEventListener("editorrender", filter);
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
      if (
        !db.writePack(
          $("title").value + " v" + (book.pack.version + 1),
          book.library ? doc : JSON.stringify(doc),
        )
      )
        return;
      book.pack.version++;
      mustSave(true);
      checkpoint("Exported v" + book.pack.version);
      $("finish").close();
      status.textContent =
        "Exported v" + book.pack.version + " · Saved locally";
    });
  db.commands((key) => {
    if (key === "saveDraft") save(true);
    else if (!document.querySelector("dialog[open]")) $(key).click();
  });
  organize();
  filter();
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
