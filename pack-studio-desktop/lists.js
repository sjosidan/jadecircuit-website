function studyLists({
  getBook,
  tag,
  act,
  choices,
  categories,
  uid,
  schedule,
  mustSave,
  checkpoint,
  guard,
}) {
  const launch = act("Lists", () => open());
  launch.id = "studyLists";
  $("play").before(launch);
  document.body.insertAdjacentHTML(
    "beforeend",
    `
 <dialog id="listStudio" aria-label="Study lists">
 <section class="lsBar"><h2>Study lists</h2><div id="lsPack"></div><span id="lsStatus"></span><button id="lsDone" class="primary">Done</button></section>
 <div class="lsSplit">
 <div class="lsNav"><button id="lsNew" class="primary">＋ New list</button>
 <input id="lsQuery" type="search" placeholder="Find lists or answers" aria-label="Find lists or answers">
 <select id="lsFilter" aria-label="Filter by category"></select><small id="lsCount"></small><div id="lsItems"></div></div>
 <div id="lsEmpty"><h2>What should you remember?</h2><p>Build a list of names, or match clues to answers with a table.</p><button id="lsStart">Create your first list</button></div>
 <div id="lsEdit">
 <section><label>List title<input id="lsTitle" placeholder="US state capitals"></label><label>Category<select id="lsTopic"></select></label><button id="lsCopy">Duplicate</button><button id="lsDelete">Delete</button></section>
 <label>Study prompt<input id="lsPrompt" placeholder="Can you name every US state capital?"></label>
 <section><label>Tags<input id="lsTags" placeholder="Geography, capitals"></label><label>Answer column<select id="lsAnswer"></select></label><label>Goal<select id="lsGoal"><option value="all">All answers</option><option value="some">Any number…</option></select></label><label id="lsNumber">Target<input type="number" min="1" id="lsTarget"></label></section>
 <section class="lsTools"><strong id="lsRows"></strong><div></div><button id="lsImport">Paste or import</button><button id="lsColumn">＋ Column</button><button id="lsAdd" class="primary">＋ Row</button></section>
 <div id="lsTable"><table><thead id="lsHead"></thead><tbody id="lsBody"></tbody></table></div>
 <p id="lsHelp" role="status"></p></div></div></dialog>
 <dialog id="lsPaste"><h2>Add rows</h2><p>Paste a table from Excel or choose a CSV, TSV or Excel file. Put the answers in the last column, then adjust the answer column if needed.</p>
 <input type="file" id="lsFile" accept=".csv,.tsv,.txt,.xlsx"><textarea id="lsData" rows="8" placeholder="Country&#9;Capital&#10;Sweden&#9;Stockholm&#10;Norway&#9;Oslo"></textarea>
 <label><input type="checkbox" id="lsHeader"> First row contains column names</label>
 <section><select id="lsFormat" aria-label="Separator"><option value="">Detect separator</option><option value="lines">One answer per line</option><option value=",">Comma</option></select><div></div><button id="lsCancel">Cancel</button><button class="primary" id="lsAppend">Add rows</button></section></dialog>`,
  );
  const dialog = $("listStudio"),
    data = () => getBook().lists || [];
  let l, selected;
  window.addEventListener(
    "drop",
    (e) => {
      if (dialog.open) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  const target = (x) => Number(String(x.target).replace(/^any\s+/i, ""));
  function refresh() {
    launch.hidden = !getBook().library;
    launch.textContent = "Lists · " + data().length;
    $("lsStatus").textContent = $("mode").textContent;
  }
  new MutationObserver(refresh).observe($("mode"), { childList: true });
  function open(item) {
    $("lsPack").textContent = $("title").value;
    reset();
    if (!dialog.open) dialog.showModal();
    select(item || data().find((x) => x.id === selected) || data()[0]);
  }
  function reset() {
    $("lsQuery").value = "";
    choices($("lsFilter"), [["", "All categories"], ...topics()], "");
  }
  function topics() {
    const opts = new Map(categories);
    for (const x of [...data().map((x) => x.topic), getBook().topic.categoryId])
      if (x && !opts.has(x)) opts.set(x, x);
    return [...opts];
  }
  function browse() {
    const term = $("lsQuery").value.trim().toLowerCase(),
      filter = $("lsFilter").value;
    const items = $("lsItems");
    items.replaceChildren();
    for (const x of data()) {
      if (filter && filter !== x.topic) continue;
      if (
        term &&
        ![
          x.title,
          x.prompt,
          x.topic,
          ...(x.tags || []),
          ...x.entries.flatMap((e) => [...e.values, e.accept]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(term)
      )
        continue;
      const b = act(x.title || "Untitled list", () => select(x));
      b.classList.toggle("picked", x === l);
      b.append(tag("small", x.topic + " · " + x.entries.length + " rows"));
      items.append(b);
    }
    $("lsCount").textContent =
      items.childElementCount + " of " + data().length + " lists";
  }
  function select(x) {
    l = x;
    selected = x?.id;
    browse();
    $("lsEmpty").hidden = !!l;
    $("lsEdit").hidden = !l;
    if (!l) return;
    $("lsTitle").value = l.title;
    $("lsPrompt").value = l.prompt;
    choices($("lsTopic"), topics(), l.topic);
    $("lsTags").value = (l.tags || []).join(", ");
    $("lsGoal").value =
      target(l) === l.entries.length && typeof l.target === "number"
        ? "all"
        : "some";
    $("lsTarget").value = target(l);
    table();
    $("lsTable").scrollTop = 0;
  }
  function issue(x) {
    if (!x.title?.trim() || !x.prompt?.trim() || !x.topic?.trim())
      return "Enter a title, category and study prompt.";
    if (
      !x.columns.length ||
      x.columns.some((v) => !v.trim()) ||
      !x.columns[x.answerIndex]
    )
      return "Name each column and select the answer.";
    if (!x.entries.length) return "Add at least one row.";
    for (const [i, e] of x.entries.entries()) {
      if (e.values.some((v) => !v.trim()))
        return "Complete row " + (i + 1) + ".";
      if (
        !e.accept ||
        e.accept.split("|").some((part) => {
          const s = part.trim(),
            m = /^(ordered|any\s+(\d+))\s*:\s*/i.exec(s);
          const body = s.slice(m?.[0].length || 0),
            parts = body.split(/\s\+\s/.test(body) ? /\s\+\s/ : /\+(?!$)/);
          return (
            !body ||
            parts.some((v) => !v.trim()) ||
            (m?.[2] && (+m[2] < 1 || +m[2] > parts.length))
          );
        })
      )
        return "Check accepted answers in row " + (i + 1) + ".";
    }
    if (
      !Number.isInteger(target(x)) ||
      target(x) < 1 ||
      target(x) > x.entries.length
    )
      return "Choose a target between 1 and " + x.entries.length + ".";
  }
  function info() {
    $("lsNumber").hidden = $("lsGoal").value === "all";
    $("lsTarget").max = l.entries.length;
    $("lsRows").textContent = l.entries.length + " rows";
    const problem = issue(l);
    $("lsHelp").classList.toggle("warn", !!problem);
    $("lsHelp").textContent =
      problem ||
      "The highlighted column is the answer. Separate accepted spellings with | or leave blank to use the answer.";
  }
  function change(redraw = false) {
    if ($("lsGoal").value === "all") l.target = l.entries.length;
    schedule();
    if (redraw) {
      table();
      browse();
    } else info();
  }
  function pin() {
    l.entries.forEach((e, i) => (e.id ??= l.id + ":" + (i + 1)));
  }
  function columns() {
    choices(
      $("lsAnswer"),
      l.columns.map((v, i) => [i, v || "Column " + (i + 1)]),
      l.answerIndex,
    );
  }
  function cellInput(v, label, fn) {
    const field = tag("input", "");
    field.value = v;
    field.setAttribute("aria-label", label);
    field.oninput = () => fn(field.value);
    return field;
  }
  function table() {
    columns();
    const head = tag("tr", "");
    head.append(tag("th", "#"));
    l.columns.forEach((v, i) => {
      const th = tag("th", "");
      th.classList.toggle("answerCell", i === l.answerIndex);
      const wrap = tag("section", "");
      wrap.append(
        cellInput(v, "Column " + (i + 1), (val) => {
          l.columns[i] = val;
          columns();
          change();
        }),
      );
      if (l.columns.length > 1) {
        const del = act("×", () => {
          if (!confirm("Delete this column and all its values?")) return;
          checkpoint("Before deleting column");
          const wasAnswer = l.answerIndex === i;
          l.columns.splice(i, 1);
          if (l.answerIndex > i) l.answerIndex--;
          else if (wasAnswer) l.answerIndex = l.columns.length - 1;
          for (const e of l.entries) {
            e.values.splice(i, 1);
            if (wasAnswer) e.accept = e.values[l.answerIndex];
          }
          change(true);
        });
        del.title = "Delete column";
        wrap.append(del);
      }
      th.append(wrap);
      head.append(th);
    });
    head.append(tag("th", "Accepted answers"), tag("th", "Row actions"));
    $("lsHead").replaceChildren(head);
    $("lsBody").replaceChildren();
    l.entries.forEach((e, j) => {
      const row = tag("tr", "");
      row.append(tag("td", String(j + 1)));
      const answer = () => e.values[l.answerIndex];
      const accepted = cellInput(
        e.accept === answer() ? "" : e.accept,
        "Accepted answers " + (j + 1),
        (val) => {
          e.accept = val.trim() || answer();
          change();
        },
      );
      accepted.placeholder = answer() || "Use answer";
      e.values.forEach((v, i) => {
        const td = tag("td", "");
        td.classList.toggle("answerCell", i === l.answerIndex);
        const inp = cellInput(v, l.columns[i] + " " + (j + 1), (val) => {
          if (i === l.answerIndex) {
            const old = answer();
            if (!accepted.value.trim() || e.accept === old) e.accept = val;
            else if (e.accept.split("|")[0].trim() === old)
              e.accept = [
                ...new Set([
                  val,
                  ...e.accept
                    .split("|")
                    .slice(1)
                    .map((x) => x.trim()),
                ]),
              ].join(" | ");
            accepted.value = e.accept === val ? "" : e.accept;
            accepted.placeholder = val || "Use answer";
          }
          e.values[i] = val;
          change();
        });
        inp.id = "lsCell-" + j + "-" + i;
        td.append(inp);
        row.append(td);
      });
      const td = tag("td", "");
      accepted.id = "lsAccept-" + j;
      td.append(accepted);
      row.append(td);
      const actions = tag("td", "");
      for (const [n, label] of [
        [-1, "↑"],
        [1, "↓"],
      ]) {
        const b = act(label, () => {
          pin();
          l.entries.splice(j + n, 0, ...l.entries.splice(j, 1));
          change(true);
        });
        b.disabled = !l.entries[j + n];
        b.title = n < 0 ? "Move up" : "Move down";
        actions.append(b);
      }
      const del = act("×", () => {
        if (e.values.some(Boolean) && !confirm("Delete row " + (j + 1) + "?"))
          return;
        pin();
        l.entries.splice(j, 1);
        change(true);
      });
      del.title = "Delete row";
      actions.append(del);
      row.append(actions);
      $("lsBody").append(row);
    });
    info();
  }
  function create(copy) {
    const x = copy
      ? structuredClone(l)
      : {
          title: "",
          prompt: "",
          topic: getBook().topic.categoryId,
          columns: ["Answer"],
          answerIndex: 0,
          entries: [{ values: [""], accept: "" }],
          target: 1,
          mode: "any",
          tags: ["list"],
        };
    x.id = "list-" + uid();
    if (copy) {
      x.title += " (copy)";
      for (const e of x.entries) e.id = uid();
    }
    (getBook().lists ??= []).unshift(x);
    reset();
    select(x);
    schedule();
    refresh();
    $("lsTitle").select();
  }
  $("lsNew").onclick = $("lsStart").onclick = () => create(false);
  $("lsCopy").onclick = () => create(true);
  $("lsDelete").onclick = () =>
    guard(() => {
      if (!confirm("Delete this list? A snapshot will be kept in History."))
        return;
      checkpoint("Before deleting list");
      data().splice(data().indexOf(l), 1);
      select(data()[0]);
      schedule();
      refresh();
    });
  $("lsQuery").oninput = $("lsFilter").onchange = browse;
  for (const [id, key] of [
    ["lsTitle", "title"],
    ["lsPrompt", "prompt"],
    ["lsTags", "tags"],
    ["lsTopic", "topic"],
  ]) {
    $(id).oninput = () => {
      l[key] =
        key === "tags"
          ? $(id)
              .value.split(",")
              .map((t) => t.trim())
              .filter(Boolean)
          : $(id).value;
      change();
    };
    $(id).onchange = browse;
  }
  $("lsGoal").onchange = () => {
    if ($("lsGoal").value === "some")
      $("lsTarget").value = Math.max(1, l.entries.length - 1);
    $("lsTarget").oninput();
  };
  $("lsTarget").oninput = () => {
    l.target = Number($("lsTarget").value);
    change();
  };
  $("lsAnswer").onchange = () =>
    guard(() => {
      const next = Number($("lsAnswer").value);
      if (next === l.answerIndex) return;
      if (
        l.entries.some((e) => e.accept !== e.values[l.answerIndex]) &&
        !confirm(
          "Switch answers and reset the accepted spellings for this list?",
        )
      )
        return columns();
      checkpoint("Before switching answer column");
      l.answerIndex = next;
      for (const e of l.entries) e.accept = e.values[next];
      change(true);
    });
  $("lsColumn").onclick = () => {
    l.columns.push("Clue");
    for (const e of l.entries) e.values.push("");
    change(true);
    $("lsHead").querySelector("th:nth-last-child(3) input").select();
  };
  $("lsAdd").onclick = () => {
    l.entries.push({ id: uid(), values: l.columns.map(() => ""), accept: "" });
    change(true);
    $("lsCell-" + (l.entries.length - 1) + "-0").focus();
  };
  $("lsImport").onclick = () => {
    $("lsFile").value = $("lsData").value = $("lsFormat").value = "";
    $("lsHeader").checked = false;
    $("lsPaste").showModal();
    $("lsData").focus();
  };
  $("lsFile").onchange = async () => {
    const f = $("lsFile").files[0];
    if (!f) return;
    try {
      $("lsData").value = /\.xlsx$/i.test(f.name)
        ? await excelRows(f)
        : await f.text();
    } catch (e) {
      alert(e.message);
    }
  };
  $("lsCancel").onclick = () => $("lsPaste").close();
  $("lsAppend").onclick = () =>
    guard(() => {
      const text = $("lsData").value;
      const rows =
        $("lsFormat").value === "lines"
          ? text
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean)
              .map((s) => [s])
          : readTable(text, $("lsFormat").value);
      const names = $("lsHeader").checked ? rows.shift() : null;
      const hasAccept = names?.at(-1)?.toLowerCase() === "accept";
      if (hasAccept) names.pop();
      const accepted = hasAccept ? rows.map((r) => r.pop()) : [];
      const empty =
        !l.entries.length ||
        (l.entries.length === 1 &&
          !l.entries[0].values.some(Boolean) &&
          !l.entries[0].accept);
      const width = empty ? rows[0]?.length : l.columns.length;
      if (
        !width ||
        !rows.length ||
        rows.some((r) => r.length !== width) ||
        (names && names.length !== width)
      )
        throw Error(
          "Match the number of columns in every row and the current table.",
        );
      if (empty) {
        if (width !== l.columns.length) {
          l.answerIndex = width - 1;
          l.columns = rows[0].map((_, i) =>
            i === width - 1 ? "Answer" : "Clue " + (i + 1),
          );
        }
        if (names) l.columns = names;
        l.entries = [];
      }
      for (const [index, values] of rows.entries())
        l.entries.push({
          id: uid(),
          values,
          accept: accepted[index] || values[l.answerIndex],
        });
      $("lsPaste").close();
      change(true);
    });
  $("lsDone").onclick = () =>
    guard(() => {
      mustSave();
      dialog.close();
    });
  dialog.oncancel = (e) => {
    try {
      mustSave();
    } catch (err) {
      e.preventDefault();
      alert(err.message);
    }
  };
  return {
    refresh,
    open,
    validate() {
      for (const x of data()) {
        const problem = issue(x);
        if (problem) {
          open(x);
          alert(problem);
          return false;
        }
      }
      return true;
    },
  };
}
