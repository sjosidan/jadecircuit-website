// A set can contain thousands of cards. Only mount the current page.
function gridEditor({
  tag,
  act,
  guard,
  getCards,
  title,
  checkpoint,
  schedule,
  mustSave,
  openCard,
  refresh,
}) {
  const panel = tag("dialog", "");
  panel.id = "sheetView";
  panel.innerHTML = [
    '<section><h2>Table view</h2><div id="sheetTitle"></div><small id="sheetStatus"></small><button id="sheetDone" class="primary">Done</button></section>',
    '<section class="sheetControls"><input type="search" id="sheetFind" placeholder="Search this set" aria-label="Search this set"><select id="sheetFilter" aria-label="Filter cards"><option value="">All cards</option><option value="missing">Needs attention</option><option value="duplicate">Possible duplicates</option><option value="photo">Pictures</option><option value="plain">Text only</option></select><strong id="sheetCount"></strong><div></div><button id="sheetPrev">←</button><button id="sheetNext">→</button></section>',
    '<div class="sheetScroll"><table><thead><tr><th><input id="sheetAll" aria-label="Select page" type="checkbox"></th><th>Card</th><th>Prompt</th><th>Answer</th><th>Other accepted answers</th><th>Tags</th><th></th></tr></thead><tbody id="sheetBody"></tbody></table></div>',
    '<section class="sheetFoot"><button id="sheetResults">Select all results</button><button id="sheetNone">Clear</button><strong id="sheetSelection"></strong><div></div><input id="sheetTag" placeholder="Tag selected cards" aria-label="Tag selected cards"><button id="sheetApply">Add tag</button><button id="sheetRemove">Remove tag</button></section>',
  ].join("");
  document.body.append(panel);
  const launch = act("Table", () => {
    mustSave(true);
    reset();
    panel.showModal();
    $("sheetFind").focus();
  });
  launch.id = "tableView";
  $("add").before(launch);
  let offset = 0,
    selected = new Set(),
    results = [],
    timer;
  const limit = 40;
  const key = (c) =>
    JSON.stringify([normalized(c.q), normalized(c.a), c.src || ""]);
  function reset() {
    selected.clear();
    offset = 0;
    $("sheetTitle").textContent = title();
    $("sheetTag").value = $("sheetFind").value = $("sheetFilter").value = "";
    renderTable();
  }
  function count() {
    $("sheetSelection").textContent = selected.size + " selected";
    $("sheetAll").checked =
      results.length > 0 &&
      results.slice(offset, offset + limit).every((j) => selected.has(j));
    $("sheetApply").disabled =
      $("sheetRemove").disabled =
      $("sheetNone").disabled =
        !selected.size;
    for (const box of $("sheetBody").querySelectorAll("input[type=checkbox]"))
      box.checked = selected.has(Number(box.value));
  }
  function renderTable() {
    const cards = getCards(),
      term = normalized($("sheetFind").value),
      filter = $("sheetFilter").value,
      seen = new Set(),
      dupes = new Set();
    if (filter === "duplicate")
      for (const c of cards) {
        const id = key(c);
        if (seen.has(id)) dupes.add(id);
        seen.add(id);
      }
    results = [];
    for (const [j, c] of cards.entries()) {
      if (
        term &&
        !normalized(
          [c.q, c.a, c.aliases, c.tags, c.hint, c.explanation].join(" "),
        ).includes(term)
      )
        continue;
      if (
        (filter === "duplicate" && !dupes.has(key(c))) ||
        (filter === "missing" && valid(c) && !c.photoMissing) ||
        (filter === "photo" && !c.src && !c.original) ||
        (filter === "plain" && (c.src || c.original))
      )
        continue;
      results.push(j);
    }
    if (offset >= results.length) offset = 0;
    $("sheetPrev").disabled = offset === 0;
    $("sheetNext").disabled = offset + limit >= results.length;
    $("sheetCount").textContent = results.length
      ? offset +
        1 +
        "–" +
        Math.min(results.length, offset + limit) +
        " of " +
        results.length
      : "No matches";
    const body = $("sheetBody");
    body.replaceChildren();
    body.parentElement.parentElement.scrollTop = 0;
    for (const j of results.slice(offset, offset + limit)) {
      const c = cards[j],
        row = tag("tr", "");
      const cell = () => {
        const td = tag("td", "");
        row.append(td);
        return td;
      };
      const check = tag("input", "");
      check.type = "checkbox";
      check.value = j;
      check.setAttribute("aria-label", "Select " + (j + 1));
      check.onchange = () => {
        if (check.checked) selected.add(j);
        else selected.delete(j);
        count();
      };
      cell().append(check);
      const info = cell();
      info.append(tag("small", String(j + 1)));
      if (c.src) {
        const image = tag("img", "");
        image.loading = "lazy";
        image.src = c.src;
        image.alt = "";
        info.append(image);
      }
      for (const k of ["q", "a", "aliases", "tags"]) {
        const input = tag("textarea", "");
        input.value = c[k] || "";
        input.rows = 2;
        input.dataset.field = k;
        input.id = "cell-" + j + "-" + k;
        input.setAttribute("aria-label", k + " " + (j + 1));
        input.oninput = () => {
          c[k] = input.value;
          schedule();
          row.classList.toggle("issue", !valid(c));
        };
        input.onkeydown = (e) => {
          if (e.key !== "Enter" || e.shiftKey) return;
          const next = row.nextElementSibling?.querySelector(
            'textarea[data-field="' + k + '"]',
          );
          if (next) {
            e.preventDefault();
            next.select();
          }
        };
        cell().append(input);
      }
      row.classList.toggle("issue", !valid(c));
      cell().append(
        act("Edit", () => {
          mustSave();
          panel.close();
          openCard(j);
        }),
      );
      body.append(row);
    }
    count();
  }
  function search() {
    offset = 0;
    renderTable();
  }
  $("sheetFind").oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(search, 130);
  };
  $("sheetFilter").onchange = search;
  $("sheetPrev").onclick = () => {
    offset -= limit;
    renderTable();
  };
  $("sheetNext").onclick = () => {
    offset += limit;
    renderTable();
  };
  $("sheetAll").onchange = () => {
    for (const j of results.slice(offset, offset + limit))
      if ($("sheetAll").checked) selected.add(j);
      else selected.delete(j);
    count();
  };
  $("sheetResults").onclick = () => {
    results.forEach((j) => selected.add(j));
    count();
  };
  $("sheetNone").onclick = () => {
    selected.clear();
    count();
  };
  function label(add) {
    const value = $("sheetTag").value.trim();
    if (!value || value.includes(","))
      throw Error("Enter one tag without commas.");
    checkpoint("Before " + (add ? "adding" : "removing") + " tag " + value);
    const cards = getCards();
    for (const j of selected) {
      const c = cards[j],
        tags =
          c.originalTags && c.originalTags.join(", ") === c.tags
            ? [...c.originalTags]
            : (c.tags || "")
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean);
      const without = tags.filter(
        (t) => t.toLowerCase() !== value.toLowerCase(),
      );
      if (add) without.push(value);
      c.originalTags = without;
      c.tags = without.join(", ");
    }
    schedule();
    mustSave();
    renderTable();
  }
  $("sheetApply").onclick = () => guard(() => label(true));
  $("sheetRemove").onclick = () => guard(() => label(false));
  $("sheetDone").onclick = () =>
    guard(() => {
      mustSave();
      panel.close();
      refresh();
    });
  panel.oncancel = (e) => {
    e.preventDefault();
    $("sheetDone").click();
  };
  panel.onclose = () => clearTimeout(timer);
  new MutationObserver(() => {
    $("sheetStatus").textContent = $("mode").textContent;
  }).observe($("mode"), { childList: true });
}
