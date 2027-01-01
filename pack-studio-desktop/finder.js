function makeFinder({
  db,
  choices,
  tag,
  act,
  currentId,
  prepare,
  go,
  category,
  assemble,
}) {
  const panel = $("locate");
  panel.innerHTML =
    '<section><h2 id="findHeading">Search study library</h2><div></div><button id="makeSelection">Select for a new pack</button><button id="closeFind">Close</button></section><input type="search" id="query" placeholder="Search questions, answers, tags, lists or topics" aria-label="Search library"><section class="facets"><select id="findPack" aria-label="Pack"></select><select id="findKind" aria-label="Content"><option value="">Cards and lists</option><option value="cards">All cards</option><option value="picture">Picture cards</option><option value="card">Text cards</option><option value="list">Lists</option></select><select id="findCat" aria-label="Category"></select><select id="findTopic" aria-label="Topic"></select><select id="findSub" aria-label="Subcategory"></select><select id="findSet" aria-label="Set or list"></select></section><section class="matchBar"><strong id="foundCount" role="status"></strong><div></div><label id="hideUsedLabel"><input id="hideUsed" type="checkbox"> Hide used cards</label><button id="reviewPicks">Review</button><button id="findPrev">← Previous</button><button id="findNext">Next →</button></section><div id="matches"></div><section id="findBatch"><input id="selectionName" placeholder="New pack name" aria-label="New pack name" maxlength="70"><label>Random cards <input type="number" min="1" max="100" value="10" id="sampleSize"></label><button id="sample">Pick from results</button><div></div><button id="addSelection" class="primary">Add selected</button></section>';
  let venue = "",
    reviewing = false,
    used = [],
    assembling = false,
    packs = [],
    selected = new Map(),
    add,
    offset = 0,
    timer,
    query;
  const page = 40;
  function count() {
    $("reviewPicks").hidden = !add;
    $("reviewPicks").disabled = !reviewing && !selected.size;
    $("reviewPicks").textContent = reviewing
      ? "Back to results"
      : "Review (" + selected.size + ")";
    $("sample").disabled = reviewing || $("findKind").value === "list";
    $("addSelection").textContent =
      (assembling ? "Create pack (" : "Add selected (") + selected.size + ")";
    $("addSelection").disabled = !selected.size;
  }
  const key = (r) => r.draft + "/" + r.key;
  function toggle(r) {
    if (selected.has(key(r))) selected.delete(key(r));
    else selected.set(key(r), r);
    count();
  }
  function results() {
    clearTimeout(timer);
    const ids = $("findPack").value ? [$("findPack").value] : packs;
    query = {
      used: $("hideUsed").checked ? used : [],
      venue: $("hideUsed").checked ? venue : "",
      term: $("query").value,
      kind: $("findKind").value,
      category: $("findCat").value,
      topic: $("findTopic").value,
      section: $("findSub").value,
      set: $("findSet").value,
    };
    const response = reviewing
      ? {
          items: [...selected.values()].slice(offset, offset + page),
          total: selected.size,
        }
      : db.search(ids, { ...query, offset, limit: page });
    for (const el of panel.querySelectorAll(".facets select,#query,#hideUsed"))
      el.disabled = reviewing;
    if (!reviewing) {
      const options = (id, all, values, label = (v) => v) =>
        choices(
          $(id),
          [["", all], ...values.map((v) => [v, label(v)])],
          values.includes($(id).value) ? $(id).value : "",
        );
      options("findCat", "Categories", response.categories, category);
      options("findTopic", "Topics", response.topics);
      options("findSub", "Subcategories", response.sections);
      options("findSet", "Sets and lists", response.sets);
    }
    const total = response.total;
    $("foundCount").textContent = total
      ? offset +
        1 +
        "–" +
        Math.min(offset + page, total) +
        " of " +
        total.toLocaleString()
      : "No matches";
    $("findPrev").disabled = offset === 0;
    $("findNext").disabled = offset + page >= total;
    const area = $("matches");
    area.replaceChildren();
    area.scrollTop = 0;
    if (!total)
      area.append(
        tag("p", "Try a shorter search or choose another pack or category."),
      );
    for (const r of response.items) {
      const b = act("", () => {
        if (!add) {
          panel.close();
          go(r);
        } else {
          toggle(r);
          if (reviewing) {
            if (offset >= selected.size) offset = Math.max(0, offset - page);
            if (!selected.size) reviewing = false;
            results();
            return;
          }
          b.setAttribute("aria-pressed", String(selected.has(key(r))));
        }
      });
      if (add) b.setAttribute("aria-pressed", String(selected.has(key(r))));
      b.append(
        tag(
          "small",
          [
            r.pack,
            r.kind === "list" ? "List · " + r.size + " rows" : r.set,
            r.kind === "picture" ? "Picture" : "",
          ]
            .filter(Boolean)
            .join("  /  "),
        ),
        tag("strong", r.q || "Missing prompt"),
        tag("span", r.a || "Missing answer"),
      );
      if (r.photo) {
        const thumb = tag("img", "");
        thumb.loading = "lazy";
        thumb.alt = "";
        thumb.src = r.photo;
        b.prepend(thumb);
        b.classList.add("hasPhoto");
      }
      area.append(b);
    }
    count();
  }
  function search() {
    offset = 0;
    results();
  }
  for (const [i, id] of [
    "findPack",
    "findKind",
    "findCat",
    "findTopic",
    "findSub",
    "findSet",
  ].entries())
    $(id).onchange = () => {
      for (const other of [
        "findPack",
        "findKind",
        "findCat",
        "findTopic",
        "findSub",
        "findSet",
      ].slice(Math.max(2, i + 1)))
        $(other).value = "";
      search();
    };
  $("reviewPicks").onclick = () => {
    reviewing = !reviewing;
    search();
  };
  $("hideUsed").onchange = search;
  $("matches").onkeydown = (e) => {
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const next =
      e.key === "ArrowDown"
        ? e.target.nextElementSibling
        : e.target.previousElementSibling;
    if (next) next.focus();
    else if (!reviewing && e.key === "ArrowUp") $("query").focus();
  };
  $("query").oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(search, 140);
  };
  $("query").onkeydown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      search();
      $("matches").querySelector("button")?.focus();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      search();
      $("matches").querySelector("button")?.click();
    }
  };
  $("findPrev").onclick = () => {
    offset -= page;
    results();
  };
  $("findNext").onclick = () => {
    offset += page;
    results();
  };
  $("sample").onclick = () => {
    search();
    const ids = $("findPack").value ? [$("findPack").value] : packs;
    const limit = Number($("sampleSize").value);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100)
      return alert("Choose 1 to 100 cards.");
    const sampled = db.search(ids, {
      ...query,
      kind: query.kind || "cards",
      sample: true,
      limit,
      exclude: [...selected.keys()],
    });
    if (!sampled.items.length)
      return alert("No more matching cards. Broaden the filters.");
    for (const r of sampled.items) selected.set(key(r), r);
    reviewing = true;
    search();
  };
  $("addSelection").onclick = () => {
    try {
      if (assembling) {
        if (!$("selectionName").value.trim()) return $("selectionName").focus();
        assemble(
          $("selectionName").value.trim(),
          db.selection([...selected.values()]),
        );
        panel.close();
        return;
      }
      const rows = [...selected.values()].flatMap((r) =>
        db.selectQuestions(r.draft, r.key),
      );
      if (rows.length > 200)
        throw Error("Choose up to 200 questions at a time.");
      if (add(rows) !== false) panel.close();
    } catch (e) {
      alert(e.message);
    }
  };
  $("makeSelection").onclick = () => {
    assembling = true;
    add = true;
    $("makeSelection").hidden = true;
    $("findBatch").hidden = false;
    $("selectionName").hidden = false;
    $("findHeading").textContent = "Create pack from selection";
    results();
    $("selectionName").focus();
  };
  $("closeFind").onclick = () => panel.close();
  panel.onclose = () => clearTimeout(timer);
  return function open(onAdd, prior = [], layout, place = "") {
    venue = place;
    reviewing = false;
    used = prior;
    $("hideUsedLabel").hidden = !prior.length && !venue;
    $("hideUsed").checked = !!prior.length || !!venue;
    prepare();
    assembling = false;
    $("selectionName").hidden = true;
    $("selectionName").value = "";
    $("makeSelection").hidden = !!onAdd;
    add = onAdd;
    selected.clear();
    const list = db
      .list()
      .filter(
        (x) => !x.error && !x.previous && (!x.archived || x.id === currentId()),
      );
    packs = list.map((x) => x.id);
    $("findHeading").textContent = add
      ? "Add from study library"
      : "Search study library";
    $("findBatch").hidden = !add;
    choices(
      $("findPack"),
      [
        ["", "All active packs"],
        ...list.map((x) => [x.id, x.title || "Untitled"]),
      ],
      add ? "" : currentId() || "",
    );
    for (const k of [
      "query",
      "findKind",
      "findCat",
      "findTopic",
      "findSub",
      "findSet",
    ])
      $(k).value = "";
    if (layout === "grid") $("findKind").value = "picture";
    search();
    panel.showModal();
    $("query").focus();
  };
}
