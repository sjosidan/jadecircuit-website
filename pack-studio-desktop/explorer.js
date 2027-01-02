// Desktop workspace. Card references and set order stay in StudioBook.
// Only visible rows are mounted, even for an entire imported deck.
function cardExplorer({
  tag,
  act,
  guard,
  book,
  set,
  category,
  choose,
  captureRows,
  destinations,
  pasteRows,
  currentId,
  reopen,
}) {
  const main = document.querySelector("main"),
    article = main.querySelector("article");
  const shell = tag("div", "", "explorer");
  shell.innerHTML = `
    <div class="packBar"><div id="packTools"></div><div id="packActions"></div></div>
    <div id="panes">
      <nav id="folders">
        <div class="panelTitle">Explorer <span id="treeCount"></span></div>
        <button id="returnPack" hidden></button>
        <input type="search" id="treeSearch" placeholder="Find a set…" aria-label="Find a study set">
        <div id="tree"></div>
        <div id="folderActions"></div>
      </nav>
      <div class="split" data-pane="left" title="Resize explorer"></div>
      <div id="records">
        <div class="panelTitle"><strong id="setName"></strong><span id="resultCount"></span><button id="wrapRows" aria-pressed="false">Wrap</button><button id="showDetails" aria-pressed="true">Editor</button></div>
        <div id="cardTools"></div>
        <div id="rowTools">
          <button id="rowAll" title="Select all matching rows">Select all</button><span id="selectedRows" aria-live="polite"></span>
          <button id="rowCopy">Copy</button><button id="rowPaste">Paste</button>
          <button id="rowSend" title="Create a new pack or copy to an existing pack">Copy to…</button>
        </div>
        <div id="columnNames" class="columns"></div>
        <div id="viewport" tabindex="0" aria-label="Study cards" role="grid">
          <div id="rows"></div>
        </div>
        <div id="recordActions"></div>
      </div>
      <div class="split" data-pane="right" title="Resize editor"></div>
      <div id="details">
        <div class="panelTitle" id="cardTitle"></div>
        <div id="inspector">
          <div class="face" id="front">
            <div class="faceTitle">Front <span>Question</span></div>
            <div class="pictureTools" id="frontTools"></div>
          </div>
          <div class="face" id="back">
            <div class="faceTitle">Back <span>Answer</span></div>
            <div id="backFrame"><img hidden id="backImage" alt="Answer picture"><span id="backNote"></span></div>
            <div class="pictureTools" id="backTools"><button id="backPick">Add picture</button><button id="backClear">Remove</button></div>
          </div>
          <details id="moreFields"><summary>Answer matching, hints &amp; tags</summary></details>
          <details id="options"><summary>Multiple choice</summary></details>
          <details id="previewPane"><summary>Study preview</summary></details>
        </div>
        <div id="cardActions"></div>
      </div>
    </div>
    <div id="foot"></div>
    <dialog id="copyCards">
      <h2 id="copyHeading"></h2><p id="copySource"></p>
      <label>Destination pack<select id="copyPack"></select></label>
      <label id="newPackLabel">New pack name<input id="copyTitle" maxlength="70" placeholder="My study pack"></label>
      <label id="copySetLabel">Destination set<select id="copySet"></select></label>
      <label id="newSetLabel" hidden>New set name<input id="copySetName" maxlength="100"></label>
      <section><div></div><button id="copyCancel">Cancel</button><button id="copyConfirm" class="primary">Create pack</button></section>
    </dialog>
    <dialog id="pictureZoom"><section><h2 id="pictureName"></h2><div></div><button id="closeZoom">Close</button></section><img id="fullPicture" alt="Full size"></dialog>
    <input type="file" id="fileSide" accept="image/*" hidden>
    <dialog id="settings"><section><h2>Organize study sets</h2><div></div><button id="closeSettings">Done</button></section></dialog>`;
  main.append(shell);
  const move = (target, ...ids) => $(target).append(...ids.map($));
  move("packTools", "title", "revision");
  move(
    "packActions",
    "saveDraft",
    "versions",
    "clone",
    "dataOut",
    "studyLists",
    "play",
  );
  const db = window.packDesktop;
  const picker = tag("select", "");
  picker.id = "packSwitch";
  picker.setAttribute("aria-label", "Switch editable pack");
  const split = act("Side by side", () =>
    guard(() => toggle(source.root.hidden)),
  );
  split.id = "splitView";
  let originalTitle;
  const rename = act("Rename", () => {
    originalTitle = $("title").value;
    $("packTools").classList.add("renaming");
    $("title").focus();
    $("title").select();
  });
  $("title").addEventListener("blur", () => {
    if (!$("title").value.trim()) {
      $("title").value = originalTitle || "Untitled";
      $("title").dispatchEvent(new Event("input"));
    }
    $("packTools").classList.remove("renaming");
  });
  $("title").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("title").blur();
  });
  $("packTools").prepend(split, picker);
  $("title").after(rename);
  const menu = tag("details", "");
  menu.id = "packMenu";
  const actions = tag("div", "");
  actions.append($("saveDraft"), $("versions"), $("clone"), $("dataOut"));
  menu.append(tag("summary", "Pack actions"), actions);
  $("packActions").prepend(menu);
  document.addEventListener("click", (e) => {
    if (e.target !== menu.firstChild) menu.open = false;
  });
  menu.onkeydown = (e) => {
    if (e.key === "Escape") menu.open = false;
  };
  const source = sideBrowser({
    db,
    tag,
    guard,
    targetId: currentId,
    copy(batch) {
      clipboard = batch;
      selectionBar();
      viewport.focus({ preventScroll: true });
    },
    deliver(batch, whole, node) {
      if (batch.source === currentId()) return chooseDestination(batch, true);
      const target = book().sets[Number(node?.dataset.set)] || set();
      transfer(
        batch,
        currentId(),
        target.id,
        undefined,
        whole || node?.id === "addRound" ? batch.setName : undefined,
      );
    },
  });
  $("panes").prepend(source.root);
  source.bind($("panes"), "#records,#tree [data-set],#addRound");
  const close = source.root.querySelector(".sourceClose");
  close.onclick = () => toggle(false);
  const swap = act("Swap", () =>
    guard(() => {
      const old = currentId();
      const next = source.source();
      if (next && old && old !== next) {
        reopen(next);
        source.refresh(old);
      }
    }),
  );
  swap.id = "swapPacks";
  close.before(swap);
  let wasWide;
  function toggle(on) {
    if (on) {
      if (!currentId()) destinations();
      wasWide = $("panes").classList.contains("wide");
    }
    source.root.hidden = !on;
    $("panes").classList.toggle("paired", on);
    split.setAttribute("aria-pressed", on);
    showDetails(!on && !wasWide);
    refreshPicker();
  }
  function refreshPicker() {
    const packs = db
      .list()
      .filter((p) => !p.previous && !p.archived && !p.error);
    const options = packs.map((p) => new Option(p.title, p.id));
    if (!options.some((o) => o.value === currentId()))
      options.unshift(new Option($("title").value, currentId() || ""));
    picker.replaceChildren(
      ...options,
      new Option("＋ New study pack…", "@new"),
    );
    picker.value = currentId() || "";
    picker.title = "Editing " + $("title").value;
    if (!source.root.hidden) source.refresh();
  }
  picker.onchange = () => {
    const next = picker.value;
    picker.value = currentId() || "";
    if (next === "@new") $("fresh").click();
    else guard(() => reopen(next));
  };
  $("title").addEventListener("input", () => {
    if (picker.selectedOptions[0])
      picker.selectedOptions[0].textContent = $("title").value;
  });
  move("settings", "organize");
  $("closeSettings").onclick = () => $("settings").close();
  $("settings").addEventListener("close", () => buildTree());
  $("folderActions").append(act("Organize…", () => $("settings").showModal()));
  move("folderActions", "addRound");
  $("addRound").textContent = "+ Set";
  $("photos").classList.remove("drop");
  $("photos").textContent = "Add photos";
  $("add").textContent = "+ Card";
  $("tableView").textContent = "Bulk edit";
  $("tableView").title = "Edit aliases and tags across rows";
  $("find").placeholder = "Search this set";
  $("filter").append(
    new Option("Back picture", "back"),
    new Option("No back picture", "noBack"),
  );
  move("cardTools", "find", "filter", "add");
  move("recordActions", "tableView", "photos", "up", "down", "copyQuestion");
  $("recordActions").append(tag("span", "↑ ↓ Navigate   ·   F2 Edit"));
  move("cardTitle", "index", "prev", "next");
  const hideInspector = act("Close", () => showDetails(false));
  hideInspector.id = "hideInspector";
  $("cardTitle").append(hideInspector);
  $("front").querySelector(".faceTitle").after($("q"), $("frame"), $("help"));
  move("frontTools", "replace", "remove", "mask", "undo");
  $("back").querySelector(".faceTitle").after($("a"));
  $("q").setAttribute("aria-label", "Question on front");
  $("a").setAttribute("aria-label", "Answer on back");
  $("back").append($("explanation").closest("label"));
  $("moreFields").append(
    $("aliases").closest("label"),
    $("hint").closest("label"),
    $("tags").closest("label"),
  );
  $("aliases").placeholder = "Separate answers with |";
  $("options").append(article.querySelector("fieldset"));
  $("previewPane").append(main.querySelector(".preview"));
  move("cardActions", "delete", "continue");
  move("foot", "mode", "status", "ready");
  main.querySelector(".grid").hidden = true;
  main.querySelector(".top").hidden = true;
  document.body.classList.add("desktopApp");
  // Local view preferences are independent of pack content and version history.
  let prefs;
  try {
    prefs = window.localStorage;
  } catch {}
  for (const split of shell.querySelectorAll(".split")) {
    const left = split.dataset.pane === "left";
    const property = left ? "--tree" : "--editor";
    const saved = Number(prefs?.getItem("explorer." + property));
    if (saved > 0) shell.style.setProperty(property, saved + "px");
    split.ondblclick = () => {
      shell.style.removeProperty(property);
      prefs?.removeItem("explorer." + property);
    };
    split.onpointerdown = (e) => {
      split.setPointerCapture(e.pointerId);
      split.onpointermove = (ev) => {
        const size = left ? ev.clientX : innerWidth - ev.clientX;
        const px = Math.min(left ? 360 : 560, Math.max(left ? 156 : 260, size));
        shell.style.setProperty(property, px + "px");
      };
    };
    split.onlostpointercapture = () => {
      split.onpointermove = null;
      const px = parseInt(shell.style.getPropertyValue(property));
      if (px) prefs?.setItem("explorer." + property, String(px));
    };
  }
  let lastBook, lastSet;
  function buildTree() {
    const b = book(),
      tree = $("tree"),
      term = normalized($("treeSearch").value);
    const open = new Set(
      Array.from(tree.querySelectorAll("details[open]"), (d) => d.dataset.key),
    );
    const groups = new Map(),
      topics = new Map((b.topics || []).map((t) => [t.id, t]));
    const names = new Map((b.categories || []).map((c) => [c.id, c.title]));
    tree.replaceChildren();
    function group(parent, label, path, active) {
      const key = JSON.stringify(path);
      if (!groups.has(key)) {
        const d = tag("details", ""),
          summary = tag("summary", label);
        d.dataset.key = key;
        summary.title = label;
        d.append(summary);
        d.open = !!term || open.has(key);
        parent.append(d);
        groups.set(key, d);
      }
      const d = groups.get(key);
      if (active) d.open = true;
      return d;
    }
    let total = 0;
    b.sets.forEach((s, j) => {
      const t = topics.get(s.topicId) || b.topic,
        name = names.get(t.categoryId) || category(t.categoryId);
      const path = [name, t.title, s.section].filter(Boolean);
      if (term && !normalized([...path, s.title].join(" ")).includes(term))
        return;
      total++;
      let parent = tree;
      path.forEach((label, n) => {
        parent = group(parent, label, path.slice(0, n + 1), s === set());
      });
      const button = act("", () => choose(j));
      dropZone(button, (batch) => {
        if (s !== set()) transfer(batch, currentId(), s.id);
      });
      button.dataset.set = j;
      button.title = s.title;
      button.append(
        tag("span", s.title),
        tag("small", s === set() ? cards.length : s.cardIds.length),
      );
      if (s === set()) button.setAttribute("aria-current", "true");
      parent.append(button);
    });
    $("treeCount").textContent = total + (total === 1 ? " set" : " sets");
    if (!total) tree.append(tag("p", "No matching sets"));
    if (!term)
      tree
        .querySelector("[aria-current]")
        ?.scrollIntoView?.({ block: "nearest" });
  }
  $("treeSearch").oninput = buildTree;
  $("section").addEventListener("change", buildTree);
  $("category").addEventListener("change", buildTree);
  const viewport = $("viewport"),
    body = $("rows");
  let height = prefs?.getItem("explorer.wrap") === "true" ? 68 : 36;
  body.classList.toggle("wrap", height === 68);
  $("wrapRows").setAttribute("aria-pressed", height === 68);
  $("wrapRows").onclick = () => {
    const wrap = height === 36;
    height = wrap ? 68 : 36;
    prefs?.setItem("explorer.wrap", String(wrap));
    $("wrapRows").setAttribute("aria-pressed", wrap);
    body.classList.toggle("wrap", wrap);
    body.style.height = height * order.length + "px";
    ensureVisible();
    paint();
  };
  function showDetails(show) {
    $("panes").classList.toggle("wide", !show);
    $("showDetails").setAttribute("aria-pressed", show);
  }
  $("showDetails").onclick = () =>
    showDetails($("panes").classList.contains("wide"));
  for (const id of ["add", "copyQuestion", "locateCard", "tableView", "export"])
    $(id).addEventListener("click", () => showDetails(true), true);
  $("closeZoom").onclick = () => $("pictureZoom").close();
  function zoom(key) {
    if (!current()[key] || masking) return;
    $("pictureName").textContent =
      key === "src" ? "Front picture" : "Back picture";
    $("fullPicture").src = current()[key];
    $("pictureZoom").showModal();
  }
  $("image").onclick = (e) => {
    if (!e.detail || !suppressZoom) zoom("src");
  };
  let suppressZoom = false;
  $("image").addEventListener(
    "pointerdown",
    () => {
      suppressZoom = masking;
    },
    true,
  );
  $("backImage").onclick = () => zoom("original");
  let order = [],
    sort = "",
    direction = 1,
    selectedField = "q",
    editing = null;
  // Selection follows card objects, not recycled row positions. Ranges and
  // transfers follow the visible order, including sorting and filtering.
  const selected = new Set();
  let anchor, clipboard, dragging, pending, activeCard;
  function single(j) {
    selected.clear();
    anchor = cards[j];
    if (anchor && order.includes(j)) selected.add(anchor);
  }
  function mark(j, event = {}) {
    const toggle = event.ctrlKey || event.metaKey;
    if (event.shiftKey && anchor) {
      const a = order.indexOf(cards.indexOf(anchor)),
        b = order.indexOf(j);
      if (a >= 0 && b >= 0) {
        if (!toggle) selected.clear();
        for (let k = Math.min(a, b); k <= Math.max(a, b); k++)
          selected.add(cards[order[k]]);
        return;
      }
    }
    if (toggle) {
      anchor = cards[j];
      if (selected.has(anchor)) selected.delete(anchor);
      else selected.add(anchor);
    } else single(j);
  }
  function selectionBar() {
    const n = selected.size,
      count = clipboard?.rows.length;
    $("selectedRows").textContent = n + " selected";
    $("rowCopy").disabled = $("rowSend").disabled = !n;
    $("rowAll").disabled = !order.length;
    $("rowPaste").disabled = !count;
    $("rowPaste").textContent = count ? "Paste " + count : "Paste";
    $("rowPaste").title = count
      ? "Copy from " +
        clipboard.title +
        " / " +
        clipboard.setName +
        " into " +
        set().title
      : "Copy cards first";
    $("rowAll").textContent = n && n === order.length ? "Clear" : "Select all";
    for (const id of ["delete", "copyQuestion", "up", "down"]) {
      if (n !== 1) $(id).disabled = true;
      else
        $(id).disabled =
          id === "up"
            ? !!sort || i === 0
            : id === "down"
              ? !!sort || i === cards.length - 1
              : false;
    }
  }
  const rowsSelected = () =>
    order.map((j) => cards[j]).filter((c) => selected.has(c));
  const capture = () => captureRows(rowsSelected());
  function selectAll(clear = false) {
    selected.clear();
    if (!clear) for (const j of order) selected.add(cards[j]);
    anchor = current();
    paint();
    viewport.focus({ preventScroll: true });
  }
  function copy() {
    clipboard = capture();
    selectionBar();
    viewport.focus({ preventScroll: true });
  }
  let previousPack;
  function returnButton() {
    const button = $("returnPack");
    button.hidden = !previousPack || previousPack.id === currentId();
    if (!button.hidden) {
      button.textContent = "← " + previousPack.title;
      button.title = "Return to " + previousPack.title;
    }
  }
  $("returnPack").onclick = () =>
    guard(() => {
      const from = { id: currentId(), title: $("title").value };
      reopen(previousPack.id);
      previousPack = from;
      returnButton();
    });
  function transfer(batch, dest, target, title, newSet) {
    const from = { id: currentId(), title: $("title").value };
    sort = "";
    $("treeSearch").value = "";
    const copies = pasteRows(batch, dest, target, title, newSet);
    if (from.id && currentId() !== from.id) previousPack = from;
    returnButton();
    selected.clear();
    for (const c of copies) selected.add(c);
    anchor = current();
    buildTree();
    paint();
    viewport.focus({ preventScroll: true });
  }
  const dialog = $("copyCards");
  function chooseDestination(batch, create = false) {
    const packs = destinations();
    pending = batch;
    $("copyHeading").textContent =
      "Copy " +
      batch.rows.length +
      (batch.rows.length === 1 ? " card" : " cards");
    $("copySource").textContent =
      "From " +
      batch.title +
      " / " +
      batch.setName +
      ". Originals stay in place.";
    const pack = $("copyPack"),
      target = $("copySet");
    pack.replaceChildren(
      new Option("＋ New pack", ""),
      ...packs.map(
        (p) =>
          new Option(
            p.title + (p.id === currentId() ? " (current)" : ""),
            p.id,
          ),
      ),
    );
    pack.onchange = () => {
      const item = packs.find((p) => p.id === pack.value);
      $("newPackLabel").hidden = !!item;
      $("copySetLabel").hidden = !item;
      target.replaceChildren(
        ...(item?.destinations || []).map((s) => new Option(s.label, s.id)),
        new Option("＋ New set…", ""),
      );
      $("copySetName").value = batch.setName;
      target.onchange = () => {
        $("newSetLabel").hidden = !item || !!target.value;
      };
      target.onchange();
      $("copyConfirm").textContent = item ? "Copy to set" : "Create pack";
    };
    pack.value = create
      ? ""
      : packs.find((p) => p.id !== currentId())?.id || "";
    $("copyTitle").value = "";
    pack.onchange();
    dialog.showModal();
    (pack.value ? target : $("copyTitle")).focus();
  }
  $("copyCancel").onclick = () => dialog.close();
  dialog.onclose = () => {
    pending = null;
    viewport.focus({ preventScroll: true });
  };
  $("copyConfirm").onclick = () =>
    guard(() => {
      const pack = $("copyPack").value;
      const title = pack ? "" : $("copyTitle").value.trim();
      if (!pack && !title) return $("copyTitle").focus();
      const target = $("copySet").value;
      const newSet = pack && !target ? $("copySetName").value.trim() : "";
      if (pack && !target && !newSet) return $("copySetName").focus();
      transfer(pending, pack, target, title, newSet);
      dialog.close();
    });
  $("copyTitle").onkeydown = (e) => {
    if (e.key === "Enter") $("copyConfirm").click();
  };
  $("rowAll").onclick = () => selectAll(selected.size === order.length);
  $("rowCopy").onclick = () => guard(copy);
  $("rowSend").onclick = () => guard(() => chooseDestination(capture(), true));
  $("rowPaste").onclick = () => guard(() => transfer(clipboard));
  viewport.setAttribute("aria-multiselectable", "true");
  // Card shortcuts never intercept native text editing.
  document.addEventListener("keydown", (e) => {
    if (
      e.defaultPrevented ||
      e.target.closest?.(".sourcePane") ||
      !(e.ctrlKey || e.metaKey) ||
      e.altKey ||
      document.querySelector("dialog[open]") ||
      e.target.closest?.("input,textarea,select,[contenteditable]")
    )
      return;
    const key = e.key.toLowerCase();
    if (key === "a") selectAll();
    else if (key === "c" && selected.size) guard(copy);
    else if (key === "v" && clipboard) guard(() => transfer(clipboard));
    else return;
    e.preventDefault();
  });
  const type = "application/x-quizready-rows";
  function endDrag() {
    dragging = null;
    shell
      .querySelectorAll(".dropTarget")
      .forEach((e) => e.classList.remove("dropTarget"));
    document.body.classList.remove("draggingRows");
  }
  body.ondragstart = (e) => {
    const row = e.target.closest(".record");
    if (!row || editing) {
      e.preventDefault();
      return;
    }
    const card = cards[Number(row.dataset.row)];
    dragging = guard(() =>
      selected.has(card) ? capture() : captureRows([card]),
    );
    if (!dragging) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData(type, String(dragging.rows.length));
    document.body.classList.add("draggingRows");
  };
  body.ondragend = endDrag;
  function dropZone(node, onDrop) {
    node.ondragover = (e) => {
      if (!dragging) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "copy";
      node.classList.add("dropTarget");
    };
    node.ondragleave = () => node.classList.remove("dropTarget");
    node.ondrop = (e) => {
      if (!dragging) return;
      e.preventDefault();
      e.stopPropagation();
      const batch = dragging;
      endDrag();
      guard(() => onDrop(batch));
    };
  }
  dropZone($("rowSend"), (batch) => chooseDestination(batch, true));
  dropZone($("fresh"), (batch) => chooseDestination(batch, true));
  dropZone($("drafts"), (batch) => chooseDestination(batch));
  $("tree").addEventListener(
    "dragover",
    (e) => {
      if (!dragging) return;
      const folder = e.target.closest("summary");
      if (folder) folder.parentElement.open = true;
    },
    true,
  );
  const cols = [
    ["", "#"],
    ["src", "Front"],
    ["q", "Question"],
    ["a", "Answer"],
    ["original", "Back"],
  ];
  const collator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  });
  for (const [key, name] of cols) {
    const button = act(name, () => {
      direction = sort === key ? -direction : 1;
      sort = key;
      if (!key) direction = 1;
      apply(true);
    });
    button.title = key ? "Sort by " + name : "Restore set order";
    $("columnNames").append(button);
  }
  function apply(reset = false) {
    const term = normalized($("find").value),
      filter = $("filter").value;
    order = [];
    cards.forEach((card, j) => {
      if (
        term &&
        !normalized(
          [
            card.q,
            card.a,
            card.tags,
            card.explanation,
            card.hint,
            card.aliases,
          ].join(" "),
        ).includes(term)
      )
        return;
      if (
        (filter === "missing" && valid(card) && !card.photoMissing) ||
        (filter === "photo" && !card.src && !card.original) ||
        (filter === "plain" && (card.src || card.original)) ||
        (filter === "back" && !card.original) ||
        (filter === "noBack" && card.original)
      )
        return;
      order.push(j);
    });
    if (sort)
      order.sort(
        (a, b) =>
          direction *
          (["src", "original"].includes(sort)
            ? Number(!!cards[b][sort]) - Number(!!cards[a][sort])
            : collator.compare(cards[a][sort], cards[b][sort])),
      );
    cols.forEach(([key, name], n) => {
      $("columnNames").children[n].textContent =
        name + (sort && key === sort ? (direction > 0 ? " ↑" : " ↓") : "");
    });
    $("resultCount").textContent =
      (order.length === cards.length ? "" : order.length + " of ") +
      cards.length +
      " cards";
    $("setName").textContent = set().title;
    $("setName").title = set().title;
    body.style.height = order.length * height + "px";
    viewport.setAttribute("aria-rowcount", order.length);
    if (reset || activeCard !== current()) {
      single(i);
      activeCard = current();
    } else {
      const visible = new Set(order.map((j) => cards[j]));
      for (const card of selected)
        if (!visible.has(card)) selected.delete(card);
    }
    const pos = order.indexOf(i);
    $("details").classList.toggle("noSelection", pos < 0);
    if (pos < 0) $("index").textContent = "No card selected";
    else $("index").textContent = "Card " + (i + 1) + " of " + cards.length;
    $("copyQuestion").disabled = pos < 0;
    $("up").disabled = pos < 0 || !!sort || i === 0;
    $("down").disabled = pos < 0 || !!sort || i === cards.length - 1;
    $("prev").disabled = pos <= 0;
    $("next").disabled = pos < 0 || pos === order.length - 1;
    $("continue").textContent =
      pos === order.length - 1 ? "Study set →" : "Next card →";
    $("continue").disabled = pos < 0;
    if (reset) {
      viewport.scrollTop = 0;
      if (order.length && order[0] !== i) {
        i = order[0];
        render();
        return;
      }
      paint();
    }
  }
  function select(j, key, event) {
    mark(j, event);
    if (selected.size && !selected.has(cards[j]))
      j = order.find((n) => selected.has(cards[n]));
    activeCard = cards[j];
    if (key === "q" || key === "a") selectedField = key;
    if (j !== i) {
      i = j;
      render();
      $("inspector").scrollTop = 0;
    } else paint();
    viewport.focus({ preventScroll: true });
  }
  function paint() {
    if (editing) return;
    selectionBar();
    shell.style.setProperty(
      "--gutter",
      viewport.offsetWidth - viewport.clientWidth + "px",
    );
    const start = Math.max(0, Math.floor(viewport.scrollTop / height) - 4);
    const end = Math.min(
      order.length,
      start + Math.ceil((viewport.clientHeight || 600) / height) + 10,
    );
    // Retain overlapping rows so scrolling doesn't reload their pictures.
    const mounted = new Map(
      Array.from(body.children, (row) => [Number(row.dataset.row), row]),
    );
    const fragment = document.createDocumentFragment();
    if (!order.length)
      fragment.append(
        tag("p", "No matches. Try another filter or search term."),
      );
    for (let n = start; n < end; n++) {
      const j = order[n],
        c = cards[j];
      const old = mounted.get(j);
      if (
        old &&
        old.card === c &&
        old.front === c.src &&
        old.back === c.original
      ) {
        old.setAttribute("aria-selected", selected.has(c));
        old.setAttribute("aria-rowindex", n + 1);
        old.style.top = n * height + "px";
        old.classList.toggle("issue", !valid(c) || !!c.photoMissing);
        for (const key of ["q", "a"]) {
          const cell = old.children[key === "q" ? 2 : 3];
          if (cell.title !== c[key]) cell.textContent = cell.title = c[key];
          cell.classList.toggle("cursor", j === i && key === selectedField);
        }
        fragment.append(old);
        continue;
      }
      const row = tag("div", "", "columns record");
      row.draggable = true;
      row.card = c;
      row.front = c.src;
      row.back = c.original;
      row.dataset.row = j;
      row.setAttribute("role", "row");
      row.setAttribute("aria-selected", selected.has(c));
      row.setAttribute("aria-rowindex", n + 1);
      row.style.top = n * height + "px";
      row.classList.toggle("issue", !valid(c) || !!c.photoMissing);
      for (const [key, label] of cols) {
        const cell = tag("div", "", "cell");
        cell.dataset.col = key;
        cell.setAttribute("role", "gridcell");
        if (!key) cell.textContent = j + 1;
        else if (key === "src" || key === "original") {
          if (c[key]) {
            const image = tag("img", "");
            image.draggable = false;
            image.src = c[key];
            image.alt = label;
            cell.append(image);
          } else cell.textContent = "+";
          cell.title =
            (c[key] ? "Enlarge " : "Choose ") +
            label.toLowerCase() +
            " picture";
        } else {
          cell.textContent = c[key];
          cell.title = c[key];
          if (j === i && key === selectedField) cell.classList.add("cursor");
        }
        row.append(cell);
      }
      fragment.append(row);
    }
    body.replaceChildren(fragment);
  }
  function ensureVisible() {
    const n = order.indexOf(i);
    if (n < 0) return;
    const top = n * height;
    if (top < viewport.scrollTop) viewport.scrollTop = top;
    else if (top + height > viewport.scrollTop + viewport.clientHeight)
      viewport.scrollTop = top + height - viewport.clientHeight;
  }
  $("prev").onclick = () => step(-1);
  $("next").onclick = () => step(1);
  $("continue").onclick = () =>
    order.indexOf(i) === order.length - 1 ? $("play").click() : step(1);
  function step(delta, event) {
    const n = order.indexOf(i);
    const target =
      order[Math.max(0, Math.min(order.length - 1, n < 0 ? 0 : n + delta))];
    if (target !== undefined) select(target, undefined, event);
  }
  function editCell(initial) {
    if (!order.includes(i) || editing) return;
    ensureVisible();
    paint();
    const key = selectedField,
      field = $(key);
    const cell = body.querySelector(
      '[data-row="' + i + '"] [data-col="' + key + '"]',
    );
    if (!cell) return;
    const input = tag("textarea", ""),
      before = field.value;
    editing = input;
    input.value = initial ?? before;
    input.maxLength = field.maxLength;
    input.setAttribute(
      "aria-label",
      key === "q" ? "Edit question" : "Edit answer",
    );
    cell.replaceChildren(input);
    const sync = () => {
      field.value = input.value;
      field.oninput();
    };
    input.oninput = sync;
    input.onblur = () => {
      editing = null;
      cell.textContent = cell.title = field.value;
      cell.parentNode.classList.toggle(
        "issue",
        !valid(current()) || !!current().photoMissing,
      );
    };
    input.onkeydown = (e) => {
      if (
        !["Escape", "Tab", "Enter"].includes(e.key) ||
        (e.key === "Enter" && e.shiftKey)
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        input.value = before;
        sync();
      }
      viewport.focus({ preventScroll: true });
      if (e.key === "Enter") step(1);
      if (e.key === "Tab") {
        if ((key === "a") !== e.shiftKey) step(e.shiftKey ? -1 : 1);
        selectedField = key === "q" ? "a" : "q";
        paint();
      }
    };
    input.focus({ preventScroll: true });
    if (initial === undefined) input.select();
    else sync();
  }
  let lastClick;
  body.onclick = (e) => {
    if (editing || e.target.tagName === "TEXTAREA") return;
    const cell = e.target.closest(".cell");
    if (!cell) return;
    const key = cell.dataset.col;
    const j = Number(cell.parentNode.dataset.row);
    const double =
      lastClick?.j === j &&
      lastClick.key === key &&
      e.timeStamp - lastClick.time < 450;
    lastClick = { j, key, time: e.timeStamp };
    select(j, key, e);
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      lastClick = null;
      return;
    }
    if (key === "original" || key === "src") {
      if (current()[key]) zoom(key);
      else pickSide(key);
    } else if ((double || e.detail >= 2) && key) editCell();
  };
  viewport.onkeydown = (e) => {
    if (editing || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const delta = {
      ArrowDown: 1,
      ArrowUp: -1,
      PageDown: Math.floor(viewport.clientHeight / height),
      PageUp: -Math.floor(viewport.clientHeight / height),
      Home: -order.length,
      End: order.length,
    }[e.key];
    if (delta !== undefined) step(delta, e);
    else if (e.key === "Escape") select(i);
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      selectedField = e.key === "ArrowLeft" ? "q" : "a";
      paint();
    } else if (e.key === "Enter" || e.key === "F2") editCell();
    else if (e.key.length === 1) editCell(e.key);
    else return;
    e.preventDefault();
  };
  viewport.onscroll = () => {
    if (editing) {
      const n = order.indexOf(i);
      if (
        n * height >= viewport.scrollTop &&
        (n + 1) * height <= viewport.scrollTop + viewport.clientHeight + 1
      )
        return;
      editing.blur();
    }
    paint();
  };
  if (window.ResizeObserver) new ResizeObserver(paint).observe(viewport);
  $("find").oninput = $("filter").onchange = () => apply(true);
  const clearFilter = () => {
    if (!$("find").value && !$("filter").value) return;
    $("find").value = $("filter").value = "";
    apply();
    ensureVisible();
    paint();
  };
  for (const id of [
    "add",
    "copyQuestion",
    "play",
    "open",
    "photos",
    "tableView",
  ])
    $(id).addEventListener("click", clearFilter, true);
  $("play").addEventListener(
    "click",
    () => {
      sort = "";
    },
    true,
  );
  $("find").onkeydown = (e) => {
    if (e.key === "Enter" && order.length) select(order[0]);
  };
  let target, side;
  const undoFront = new WeakMap();
  function pickSide(key) {
    target = current();
    side = key;
    $("fileSide").value = "";
    $("fileSide").click();
  }
  async function setPicture(c, key, file) {
    if (!file) return;
    try {
      if (!file.type.startsWith("image/")) throw Error("Choose an image file.");
      const data = await pictureData(file);
      if (!cards.includes(c))
        throw Error("The set changed. Please select the picture again.");
      c[key] = data;
      if (key === "src") {
        undoFront.delete(c);
        delete c.photoMissing;
        c.filename = file.name;
      }
      change();
      render();
    } catch (e) {
      alert(e.message);
    }
  }
  $("fileSide").onchange = () =>
    setPicture(target, side, $("fileSide").files[0]);
  $("replace").onclick = () => pickSide("src");
  $("backPick").onclick = () => pickSide("original");
  $("remove").onclick = () => {
    const c = current();
    delete c.src;
    delete c.filename;
    delete c.photoMissing;
    undoFront.delete(c);
    change();
    render();
  };
  $("backClear").onclick = () => {
    delete current().original;
    change();
    render();
  };
  const maskEnd = $("image").onpointerup;
  $("image").onpointerup = (e) => {
    const c = current(),
      previous = c.src;
    maskEnd(e);
    if (previous !== c.src) {
      undoFront.set(c, previous);
      $("undo").hidden = false;
    }
  };
  $("undo").onclick = () => {
    const c = current();
    if (!undoFront.has(c)) return;
    c.src = undoFront.get(c);
    undoFront.delete(c);
    change();
    render();
  };
  $("help").textContent =
    "Drag over the front to hide an area. A custom back picture stays unchanged.";
  for (const [id, key] of [
    ["front", "src"],
    ["back", "original"],
  ]) {
    const face = $(id);
    face.ondragover = (e) => {
      e.preventDefault();
      e.stopPropagation();
      face.classList.add("drag");
    };
    face.ondragleave = () => face.classList.remove("drag");
    face.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      face.classList.remove("drag");
      setPicture(current(), key, e.dataTransfer.files[0]);
    };
    face.onpaste = (e) => {
      if (!e.clipboardData.files.length) return;
      e.preventDefault();
      e.stopPropagation();
      setPicture(current(), key, e.clipboardData.files[0]);
    };
  }
  function refresh() {
    const c = current(),
      changed = lastSet !== set() || lastBook !== book();
    if (changed) {
      activeCard = null;
      anchor = null;
      returnButton();
      if (lastBook !== book()) {
        $("treeSearch").value = "";
        refreshPicker();
      }
      lastSet = set();
      lastBook = book();
      sort = "";
      direction = 1;
      $("inspector").scrollTop = 0;
    }
    if (changed || $("setName").textContent !== set().title) buildTree();
    const count = $("tree").querySelector("[aria-current] small");
    if (count) count.textContent = cards.length;
    $("replace").textContent = c.src ? "Replace" : "Add picture";
    $("remove").textContent = "Remove";
    $("undo").hidden = !undoFront.has(c);
    $("backPick").textContent = c.original ? "Replace" : "Add picture";
    $("backClear").hidden = !c.original;
    $("backImage").hidden = !c.original;
    if (c.original) $("backImage").src = c.original;
    $("backNote").textContent = c.original
      ? ""
      : c.src
        ? "Uses front picture"
        : "No picture";
    $("backNote").hidden = !!c.original;
    apply();
    ensureVisible();
    paint();
  }
  window.addEventListener("editorrender", refresh);
  window.addEventListener("draftchange", () => {
    const row = body.querySelector('[data-row="' + i + '"]');
    if (!row || editing || !current()) return;
    for (const key of ["q", "a"]) {
      const cell = row.querySelector('[data-col="' + key + '"]');
      cell.textContent = cell.title = current()[key];
    }
    row.classList.toggle(
      "issue",
      !valid(current()) || !!current().photoMissing,
    );
  });
  return { refresh };
}
