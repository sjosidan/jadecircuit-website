// A read-only source next to the editable pack or quiz. Drag data never contains media.
function sideBrowser({
  db,
  tag,
  guard,
  quiz = false,
  targetId,
  deliver,
  copy,
}) {
  const root = tag("div", "", "sourcePane");
  root.hidden = true;
  root.id = quiz ? "nightSource" : "packSource";
  root.innerHTML = `
    <div class="sourceBar"><b>Copy from</b><small>Read only</small><button class="sourceClose" aria-label="Close source">×</button></div>
    <select class="sourcePack" aria-label="Source pack or quiz"></select>
    <input class="sourceFilter" type="search" placeholder="Find a set…" aria-label="Filter source sets">
    <div class="sourceSets"></div>
    <div class="sourceBar selectedSet"><strong></strong><span></span></div>
    <input class="sourceSearch" type="search" placeholder="Search questions and answers" aria-label="Search source cards">
    <div class="sourceHead"><button class="allSource">Select all</button><span></span></div>
    <div class="sourceScroll" tabindex="0" aria-label="Source rows"><div class="sourceRows"></div></div>
    <div class="sourceActions"><button class="takeSet"></button><button class="takeCards"></button></div>`;
  const get = (cls) => root.querySelector("." + cls),
    pack = get("sourcePack"),
    groups = get("sourceSets"),
    scroll = get("sourceScroll"),
    body = get("sourceRows"),
    filter = get("sourceFilter"),
    search = get("sourceSearch");
  let packs = [],
    night,
    data,
    group = -1,
    order = [],
    anchor,
    drag,
    selected = new Set();
  const height = 56,
    kind = () => (night ? "round" : "set");
  function status() {
    get("sourceHead").querySelector("span").textContent =
      selected.size + " selected";
    get("allSource").disabled = !order.length;
    get("allSource").textContent =
      order.length && selected.size === order.length ? "Clear" : "Select all";
    get("takeCards").textContent = quiz ? "Add selected" : "Copy selected";
    get("takeCards").disabled = !selected.size;
    get("takeSet").textContent = "Copy whole " + kind();
    get("takeSet").disabled = !data?.rows.length;
    get("takeSet").title =
      "Drag a " + kind() + " name to copy all of its questions.";
    get("takeCards").title =
      "Drag selected rows onto a destination " +
      (quiz ? "round" : "set") +
      " or click to add them.";
  }
  function paint() {
    status();
    const start = Math.max(0, Math.floor(scroll.scrollTop / height) - 3);
    const end = Math.min(
      order.length,
      start + Math.ceil((scroll.clientHeight || 400) / height) + 7,
    );
    const fragment = document.createDocumentFragment();
    for (let n = start; n < end; n++) {
      const j = order[n],
        c = data.rows[j],
        row = tag("button", "", "sourceRow");
      row.dataset.index = j;
      row.draggable = true;
      row.style.top = n * height + "px";
      row.setAttribute("aria-pressed", selected.has(j));
      const image = tag("span", "");
      if (c.src || c.original) {
        const img = tag("img", "");
        img.alt = "";
        img.src = c.src || c.original;
        img.draggable = false;
        image.append(img);
      } else image.textContent = j + 1;
      row.append(image, tag("span", c.q || "Untitled"), tag("small", c.a));
      row.title = c.q + "\n" + c.a;
      row.onclick = (e) => {
        if (e.shiftKey && anchor != null) {
          if (!e.ctrlKey && !e.metaKey) selected.clear();
          for (let k = Math.min(n, anchor); k <= Math.max(n, anchor); k++)
            selected.add(order[k]);
        } else {
          const multi = e.ctrlKey || e.metaKey;
          if (!multi) selected.clear();
          if (multi && selected.has(j)) selected.delete(j);
          else selected.add(j);
          anchor = n;
        }
        paint();
        scroll.focus({ preventScroll: true });
      };
      row.ondragstart = (e) =>
        startDrag(e, group, selected.has(j) ? chosen() : [j]);
      fragment.append(row);
    }
    if (!order.length)
      fragment.append(
        tag(
          "p",
          data ? "No matching cards" : "Choose a source or open a saved pack.",
        ),
      );
    body.replaceChildren(fragment);
  }
  const chosen = () => order.filter((j) => selected.has(j));
  function query() {
    const q = normalized(search.value);
    order = [];
    selected.clear();
    anchor = null;
    data?.rows.forEach((c, j) => {
      if (!q || normalized([c.q, c.a, c.tags].join(" ")).includes(q))
        order.push(j);
    });
    scroll.scrollTop = 0;
    body.style.height = order.length * height + "px";
    paint();
  }
  function groupData(j) {
    if (night) {
      const r = night.rounds[j];
      return { source: night.id, setName: r.name, rows: r.questions, round: r };
    }
    return db.browseSet(pack.value, j);
  }
  function openGroup(j) {
    const next = groupData(j);
    data = next;
    group = j;
    search.value = "";
    get("selectedSet").querySelector("strong").textContent = data.setName;
    get("selectedSet").querySelector("span").textContent = data.rows.length;
    for (const node of groups.children)
      node.setAttribute("aria-current", Number(node.dataset.group) === j);
    query();
  }
  function load() {
    data = null;
    group = -1;
    groups.replaceChildren();
    query();
    night = pack.value.startsWith("night:")
      ? db.loadNight(pack.value.slice(6))
      : null;
    const entry = packs.find((p) => p.id === pack.value);
    const labels = night
      ? night.rounds.map((r, j) => j + 1 + ". " + r.name)
      : entry?.destinations.map((s) => s.sourceLabel || s.label) || [];
    filter.placeholder = night ? "Find a round…" : "Find a set…";
    filter.value = search.value = "";
    groups.replaceChildren(
      ...labels.map((name, j) => {
        const button = tag("button", name);
        button.title = "Drag to copy · " + name;
        button.dataset.group = j;
        button.draggable = true;
        button.onclick = () => guard(() => openGroup(j));
        button.ondragstart = (e) => startDrag(e, j, null);
        return button;
      }),
    );
    groups.scrollTop = 0;
    data = null;
    group = -1;
    get("selectedSet").querySelector("strong").textContent = "";
    get("selectedSet").querySelector("span").textContent = "";
    if (labels.length) openGroup(0);
    else query();
  }
  function refresh(preferred) {
    const old = pack.value,
      previous = packs.find((p) => p.id === old);
    packs = db
      .list()
      .filter(
        (p) => !p.error && !p.previous && !p.archived && p.destinations?.length,
      );
    const options = packs.map(
      (p) =>
        new Option(
          p.title + (p.revision ? " v" + p.revision : "") + " · " + p.count,
          p.id,
        ),
    );
    if (quiz)
      for (const n of db.nights())
        if (n.id !== targetId())
          options.push(
            new Option(
              ["Quiz", n.title, n.venue, n.date].filter(Boolean).join(" · "),
              "night:" + n.id,
            ),
          );
    const id = [
      preferred,
      old,
      packs.find((p) => p.packId === "quizready-general")?.id,
      packs.find((p) => p.id !== targetId())?.id,
      options[0]?.value,
    ].find((v) => options.some((o) => o.value === v));
    pack.replaceChildren(...options);
    pack.value = id || "";
    if (!quiz) {
      get("sourceBar").querySelector("small").textContent =
        pack.value === targetId() ? "Copies start a new pack" : "Read only";
      get("sourceBar").querySelector("#swapPacks").disabled =
        !pack.value || pack.value === targetId();
    }
    if (
      !data ||
      old !== pack.value ||
      previous?.modified !== packs.find((p) => p.id === old)?.modified ||
      (quiz && night)
    )
      load();
  }
  function send(j, indices, where) {
    const source = group === j ? data : groupData(j);
    if (!source?.rows.length) return;
    const subset = indices ? indices.map((n) => source.rows[n]) : source.rows;
    if (!subset.length) return;
    if (
      quiz &&
      subset.length > 100 &&
      !confirm("Add " + subset.length + " questions to this quiz?")
    )
      return;
    const rows = night
      ? structuredClone(subset)
      : db.readRows(
          source.source,
          source.modified,
          j,
          subset.map((c) => c.key),
          quiz,
        );
    if (where === scroll) copy({ ...source, rows });
    else deliver({ ...source, rows }, !indices, where);
  }
  function startDrag(e, j, indices) {
    drag = { j, indices };
    e.dataTransfer.setData("application/x-studio-source", "copy");
    e.dataTransfer.effectAllowed = "copy";
    root.classList.add("copying");
  }
  function finish() {
    drag = null;
    root.classList.remove("copying");
    document
      .querySelectorAll(".sourceDrop")
      .forEach((n) => n.classList.remove("sourceDrop"));
  }
  root.ondragend = finish;
  function bind(container, selector) {
    function hit(e) {
      return drag && e.target.closest(selector);
    }
    container.addEventListener(
      "dragover",
      (e) => {
        const node = hit(e);
        if (!node) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "copy";
        node.classList.add("sourceDrop");
      },
      true,
    );
    container.addEventListener(
      "dragleave",
      (e) => hit(e)?.classList.remove("sourceDrop"),
      true,
    );
    container.addEventListener(
      "drop",
      (e) => {
        const node = hit(e);
        if (!node) return;
        e.preventDefault();
        e.stopPropagation();
        const { j, indices } = drag;
        finish();
        guard(() => send(j, indices, node));
      },
      true,
    );
  }
  get("takeSet").onclick = () => guard(() => send(group, null));
  get("takeCards").onclick = () => guard(() => send(group, chosen()));
  get("allSource").onclick = () => {
    selected = new Set(selected.size === order.length ? [] : order);
    paint();
  };
  filter.oninput = () => {
    const q = normalized(filter.value);
    for (const b of groups.children)
      b.hidden = !normalized(b.textContent).includes(q);
  };
  pack.onchange = () =>
    guard(() => {
      load();
      refresh();
    });
  search.oninput = query;
  scroll.onscroll = paint;
  scroll.onkeydown = (e) => {
    if (
      copy &&
      selected.size &&
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === "c"
    ) {
      e.preventDefault();
      guard(() => send(group, chosen(), scroll));
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      e.preventDefault();
      selected = new Set(order);
      paint();
    }
    if (e.key === "Enter" && selected.size) get("takeCards").click();
  };
  if (window.ResizeObserver) new ResizeObserver(paint).observe(scroll);
  return { root, refresh, bind, source: () => pack.value };
}
