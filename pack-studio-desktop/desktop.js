(() => {
  const db = window.packDesktop,
    status = $("mode");
  let id,
    timer,
    cache = new Map();
  document.title = "QuizReady Pack Studio";
  $("storageNote").textContent =
    "Drafts save on this computer, including pictures. Export a .quizpack to share or back up a finished round.";
  $("fresh").insertAdjacentHTML(
    "beforebegin",
    '<button id="drafts">Drafts</button><button id="saveDraft">Save</button>',
  );
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="library"><h2>My drafts</h2><p>Saved on this computer. Opening a previous version creates a separate draft.</p><div id="savedList"></div><button id="dismiss">Close</button></dialog>',
  );
  const library = $("library");
  $("dismiss").onclick = () => library.close();
  function save(force = false) {
    clearTimeout(timer);
    if (!dirty && !force) return true;
    try {
      id ??= crypto.randomUUID();
      const next = new Map();
      const snapshot = cards.map((c) => {
        const record = { ...c };
        delete record.credit;
        for (const k of ["src", "original"])
          if (c[k]) {
            record[k] = cache.get(c[k]) || next.get(c[k]) || db.put(c[k]);
            next.set(c[k], record[k]);
          }
        return record;
      });
      db.save({
        id,
        title: $("title").value,
        creator: $("creator").value,
        multi: $("multi").checked,
        index: i,
        cards: snapshot,
      });
      cache = next;
      dirty = false;
      demo = false;
      status.textContent =
        "SAVED ON THIS COMPUTER · " + new Date().toLocaleTimeString();
      return true;
    } catch (e) {
      dirty = true;
      status.textContent = "SAVE FAILED · " + e.message;
      return false;
    }
  }
  function schedule() {
    dirty = true;
    status.textContent = "SAVING…";
    clearTimeout(timer);
    timer = setTimeout(save, 350);
  }
  function restore(entry) {
    const d = db.load(entry.id, entry.previous);
    cache.clear();
    demo = false;
    dirty = false;
    id = entry.previous ? crypto.randomUUID() : entry.id;
    cards = d.cards;
    i = Math.min(cards.length - 1, d.index || 0);
    $("title").value = d.title + (entry.previous ? " (recovered)" : "");
    $("creator").value = d.creator;
    $("multi").checked = d.multi;
    render();
    status.textContent = "OPENED FROM THIS COMPUTER";
    if (entry.previous) save(true);
  }
  function showDrafts() {
    if (!save()) return;
    const list = $("savedList");
    list.replaceChildren();
    const entries = db.list();
    if (!entries.length)
      list.textContent = "Start editing a pack and it will appear here.";
    for (const entry of entries) {
      const button = document.createElement("button");
      button.disabled = !!entry.error;
      button.textContent = entry.error
        ? "Unreadable draft · " + entry.id
        : (entry.previous ? "↳ Previous version · " : "") +
          (entry.title || "Untitled") +
          "  ·  " +
          entry.count +
          " Q  ·  " +
          new Date(entry.modified).toLocaleString();
      button.style.cssText =
        "display:block;width:100%;text-align:left;margin-bottom:8px;overflow-wrap:anywhere;" +
        (entry.previous ? "font-weight:400;color:#52655f;" : "");
      button.onclick = () => {
        try {
          restore(entry);
          library.close();
        } catch (e) {
          alert("Could not open draft. " + e.message);
        }
      };
      list.append(button);
    }
    library.showModal();
  }
  $("drafts").onclick = showDrafts;
  $("saveDraft").onclick = () => save(true);
  $("creator").addEventListener("input", schedule);
  window.addEventListener("draftchange", schedule);
  window.addEventListener("beforedraftreset", (e) => {
    if (!save()) e.preventDefault();
  });
  window.addEventListener("draftreset", () => {
    id = undefined;
    cache.clear();
  });
  window.onbeforeunload = (e) => {
    if (!save()) {
      e.preventDefault();
      e.returnValue = true;
    }
  };
  db.commands((key) => {
    if (key === "saveDraft") save(true);
    else if (!document.querySelector("dialog[open]")) $(key).click();
  });
  try {
    const latest = db.list().find((x) => !x.error);
    if (latest) restore(latest);
    else status.textContent = "EXAMPLE PACK · EDIT TO SAVE A DRAFT";
  } catch (e) {
    alert(
      "Could not open the latest draft. Check Drafts for a previous version. " +
        e.message,
    );
  }
})();
