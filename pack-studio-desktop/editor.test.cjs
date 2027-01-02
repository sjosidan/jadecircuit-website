const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { JSDOM } = require("jsdom"),
  vm = require("node:vm"),
  store = require("./storage.cjs"),
  libraries = require("./library.cjs");
const source = "../public/quizready/studio/";
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qr-study-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const db = store(dir),
    archive = libraries(dir),
    output = path.join(dir, "test.quizpack");
  function boot() {
    const app = new JSDOM(fs.readFileSync(source + "index.html", "utf8"), {
      url: "https://studio.test/",
      runScripts: "outside-only",
    });
    t.after(() => app.window.close());
    const w = app.window,
      errors = [];
    w.alert = (msg) => errors.push(msg);
    w.confirm = () => true;
    w.TextEncoder = TextEncoder;
    w.TextDecoder = TextDecoder;
    w.structuredClone = structuredClone;
    w.HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    w.HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    w.packDesktop = {
      ...db,
      commands() {},
      readLibrary: () => archive.ingest(process.env.STUDIO_FIXTURE || output),
      writePack: (name, doc) => {
        archive.exportFile(output, doc);
        return true;
      },
    };
    const run = (code) => vm.runInContext(code, app.getInternalVMContext());
    run("const example=[{q:'Front',a:'Back'}]");
    for (const f of [
      source + "spreadsheet.js",
      source + "studio.js",
      source + "anki.js",
      "categories.js",
      "book.js",
      "lists.js",
      "paper.js",
      "weekly-ui.js",
      "night.js",
      "power-template.js",
      "projector.js",
      "finder.js",
      "side.js",
      "host.js",
      "grid-editor.js",
      "explorer.js",
      "desktop.js",
    ])
      run(fs.readFileSync(f, "utf8"));
    const el = (id) => w.document.getElementById(id);
    function click(id) {
      el(id).click();
      assert.deepEqual(errors, []);
    }
    function input(id, val) {
      el(id).value = val;
      el(id).dispatchEvent(new w.Event("input"));
      el(id).dispatchEvent(new w.Event("change"));
      assert.deepEqual(errors, []);
    }
    return { run, w, el, click, input, errors };
  }
  return { boot, archive, db, output };
}
test("Side by side preserves a source set, swaps packs and copies into quiz nights", async (t) => {
  const { boot, db } = setup(t);
  const { click, input, run, el, w, errors } = boot();
  click("libraryNew");
  input("packName", "Source");
  input("newTopicName", "Places");
  input("newSection", "Europe");
  input("newSet", "Nordic");
  click("make");
  await run('parse("Front,Back\\nSweden,Stockholm\\nNorway,Oslo")');
  click("saveDraft");
  const from = db.list().find((p) => p.title === "Source");
  click("fresh");
  input("packName", "Personal");
  click("make");
  click("splitView");
  const to = db.list().find((p) => p.title === "Personal");
  function pick(id, value) {
    const dropdown = el(id).querySelector(".sourcePack");
    dropdown.value = value;
    dropdown.dispatchEvent(new w.Event("change"));
    assert.deepEqual(errors, []);
  }
  pick("packSource", from.id);
  el("packSource").querySelector(".takeSet").click();
  assert.deepEqual(errors, []);
  const dest = db.load(to.id);
  assert.deepEqual(
    dest.book.sets.map((s) => s.title),
    ["Nordic"],
  );
  assert.equal(dest.book.sets[0].section, "Europe");
  assert.equal(dest.cards.length, 2);
  assert.notEqual(dest.cards[0].id, db.load(from.id).cards[0].id);
  click("swapPacks");
  assert.equal(el("packSwitch").value, from.id);
  assert.equal(el("packSource").querySelector("select").value, to.id);
  click("swapPacks");
  assert.equal(el("packSwitch").value, to.id);
  w.HTMLCanvasElement.prototype.getContext = () => null;
  click("nightLaunch");
  click("nhSplit");
  pick("nightSource", from.id);
  el("nightSource").querySelector(".takeSet").click();
  assert.deepEqual(errors, []);
  assert.equal(el("nhRound").value, "Nordic");
  assert.equal(el("nhQuestions").children.length, 2);
  input("nhInfo", "Name each capital");
  click("nhNew");
  input("nhName", "Another night");
  click("nhCreate");
  const old = db.nights().find((n) => n.title !== "Another night");
  pick("nightSource", "night:" + old.id);
  el("nightSource").querySelector(".takeSet").click();
  assert.equal(el("nhQuestions").children.length, 2);
  assert.equal(el("nhInfo").value, "Name each capital");
  click("nhDone");
  assert.equal(db.load(from.id).cards.length, 2);
  assert.equal(db.nights().length, 2);
  click("githubButton");
  const calls = [];
  w.packDesktop.distribute = async (action, value) => {
    calls.push(action);
    return "me/packs";
  };
  el("repoName").value = "packs";
  await el("ghVerify").onclick();
  assert.deepEqual(calls, ["verify"]);
  assert.equal(el("shareRepo").textContent, "me/packs");
  click("closeGithub");
  input("packSwitch", from.id);
  click("githubButton");
  assert.equal(el("repoName").value, "");
});
test("Explorer edits the selected card in sorted and filtered views and preserves both pictures", async (t) => {
  const { boot, output, archive } = setup(t);
  const { click, input, run, el, w } = boot();
  click("libraryNew");
  input("packName", "Explorer test");
  input("newTopicName", "Capitals");
  click("make");
  await run('parse("Front,Back\\nSweden,Stockholm\\nNorway,Oslo")');
  const send = (target, key) =>
    target.dispatchEvent(
      new w.KeyboardEvent("keydown", { key, bubbles: true }),
    );
  const view = el("viewport");
  el("columnNames").children[3].click();
  assert.equal(el("a").value, "Oslo");
  send(view, "ArrowRight");
  send(view, "F2");
  const edit = el("rows").querySelector("textarea");
  edit.value = "Edited";
  edit.dispatchEvent(new w.Event("input"));
  assert.equal(el("a").value, "Edited");
  send(edit, "Escape");
  assert.equal(el("a").value, "Oslo");
  input("find", "Stockholm");
  assert.equal(el("q").value, "Sweden");
  send(view, "F2");
  const answer = el("rows").querySelector("textarea");
  answer.value = "Stockholm city";
  answer.dispatchEvent(new w.Event("input"));
  send(answer, "Enter");
  input("find", "");
  input("find", "Sweden");
  assert.equal(el("a").value, "Stockholm city");
  run('pictureData=async f=>"data:image/jpeg;base64,"+f.name');
  el("fileSide").click = () => {};
  const put = async (id, name) => {
    click(id);
    Object.defineProperty(el("fileSide"), "files", {
      value: [{ name, type: "image/jpeg" }],
      configurable: true,
    });
    await el("fileSide").onchange();
  };
  await put("replace", "YWJj");
  await put("backPick", "ZGVm");
  click("remove");
  assert.equal(run("current().original"), "data:image/jpeg;base64,ZGVm");
  click("flip");
  assert.equal(el("thumb").hidden, false);
  await put("replace", "Z2hp");
  click("saveDraft");
  const b = boot();
  assert.equal(b.run("current().original"), "data:image/jpeg;base64,ZGVm");
  assert.equal(b.run("current().src"), "data:image/jpeg;base64,Z2hp");
  b.click("export");
  b.click("save");
  const doc = await archive.ingest(output);
  assert.equal(doc.cards[0].a, "Stockholm city");
  assert.equal(archive.picture(doc.cards[0].original).data.toString(), "def");
  assert.equal(archive.picture(doc.cards[0].src).data.toString(), "ghi");
  b.click("backClear");
  assert.equal(b.run("current().original"), undefined);
  assert.ok(b.run("current().src"));
});
test("Explorer copies filtered ranges, dragged rows and snapshots across packs", async (t) => {
  const { boot, db, archive, output } = setup(t);
  const { w, run, el, input, click } = boot();
  const cell = (j) =>
    el("rows").querySelector('[data-row="' + j + '"] [data-col=q]');
  function select(j, opts = {}) {
    cell(j).dispatchEvent(
      new w.MouseEvent("click", { bubbles: true, ...opts }),
    );
  }
  const key = (key, opts = { ctrlKey: true }) =>
    el("viewport").dispatchEvent(
      new w.KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...opts,
      }),
    );
  click("libraryNew");
  input("packName", "Countries");
  input("newSection", "European cities");
  click("make");
  await run(
    'parse("Front,Back\\nSweden,Stockholm\\nItaly,Rome\\nNorway,Oslo\\nFrance,Paris")',
  );
  click("saveDraft");
  const source = db.list()[0].id;
  select(0);
  select(2, { shiftKey: true });
  select(1, { ctrlKey: true });
  assert.equal(el("selectedRows").textContent, "2 selected");
  key("c");
  assert.equal(el("rowPaste").textContent, "Paste 2");
  input("a", "Changed after copy");
  click("addRound");
  input("roundName", "North");
  click("applyRound");
  key("v", { metaKey: true });
  assert.equal(run("cards.map(c=>c.a).join()"), "Stockholm,Oslo");
  assert.ok(
    db.history(source).some((v) => v.note.startsWith("Before copying")),
  );
  const firstIds = run("cards.map(c=>c.id)");
  const tree = (j) => el("tree").querySelector('[data-set="' + j + '"]');
  tree(0).click();
  input("find", "Paris");
  key("a");
  assert.equal(el("selectedRows").textContent, "1 selected");
  const dataTransfer = { setData() {} };
  const drag = (node, type) =>
    node.dispatchEvent(
      Object.assign(new w.Event(type, { bubbles: true, cancelable: true }), {
        dataTransfer,
      }),
    );
  drag(cell(3), "dragstart");
  drag(tree(1), "dragover");
  drag(tree(1), "drop");
  assert.equal(run("cards.map(c=>c.a).join()"), "Stockholm,Oslo,Paris");
  select(0);
  key("ArrowDown", { shiftKey: true });
  assert.equal(el("selectedRows").textContent, "2 selected");
  click("rowSend");
  input("copyTitle", "Independent");
  click("copyConfirm");
  assert.equal(el("title").value, "Independent");
  assert.equal(run("cards.length"), 2);
  assert.ok(run("cards.every(c=>c.id)"));
  assert.ok(!firstIds.includes(run("cards[0].id")));
  input("a", "Independent answer");
  click("saveDraft");
  const fresh = db.list().find((p) => !p.previous && p.title === "Independent");
  assert.equal(db.load(source).cards.length, 7);
  assert.equal(
    db.load(source).cards.find((c) => c.id === firstIds[0]).a,
    "Stockholm",
  );
  key("v");
  assert.equal(run("cards.length"), 4);
  click("rowSend");
  input("copyPack", source);
  el("copySet").selectedIndex = 1;
  click("copyConfirm");
  assert.equal(el("title").value, "Countries");
  assert.equal(run("cards.length"), 5);
  assert.equal(db.load(fresh.id).cards.length, 4);
  click("returnPack");
  assert.equal(el("title").value, "Independent");
  click("returnPack");
  assert.equal(el("title").value, "Countries");
  click("export");
  click("save");
  const doc = await archive.ingest(output);
  assert.equal(doc.book.sets[0].cardIds.length, 4);
  assert.equal(doc.book.sets[1].cardIds.length, 5);
  assert.equal(new Set(doc.cards.map((c) => c.id)).size, 9);
  click("rowSend");
  input("copyPack", fresh.id);
  input("copySet", "");
  input("copySetName", "Extra practice");
  click("copyConfirm");
  const updated = db.load(fresh.id);
  assert.equal(updated.book.sets.length, 2);
  assert.equal(updated.book.sets[1].title, "Extra practice");
  assert.equal(updated.book.topics.length, 1);
  assert.equal(updated.book.sets[1].cardIds.length, 1);
});
test(
  "General v70 subset reopens with both sides, categorization and new identities",
  { skip: !process.env.STUDIO_FIXTURE },
  async (t) => {
    const { boot, db, archive, output } = setup(t),
      a = boot();
    await a.w.openStudyFile(new Blob(["PK"]));
    const original = db.list()[0].id;
    const biggest = [...a.el("tree").querySelectorAll("button")].sort(
      (x, y) =>
        Number(y.lastChild.textContent) - Number(x.lastChild.textContent),
    )[0];
    biggest.click();
    a.input("filter", "back");
    const keys = [...a.el("rows").children]
      .slice(0, 3)
      .map((r) => Number(r.dataset.row));
    assert.equal(keys.length, 3);
    const originals = keys.map((k) => a.run("cards[" + k + "]"));
    a.el("rows")
      .querySelector('[data-row="' + keys[2] + '"] [data-col=a]')
      .dispatchEvent(
        new a.w.MouseEvent("click", { bubbles: true, shiftKey: true }),
      );
    assert.equal(a.el("selectedRows").textContent, "3 selected");
    a.click("rowSend");
    a.input("copyTitle", "Three places");
    a.click("copyConfirm");
    const b = boot();
    assert.equal(b.el("title").value, "Three places");
    b.click("export");
    b.click("save");
    const pack = await archive.ingest(output);
    assert.equal(pack.cards.length, 3);
    assert.equal(pack.book.sets[0].title, biggest.title);
    assert.equal(pack.book.sets[0].section, a.el("section").value);
    assert.equal(pack.book.topic.categoryId, "geography");
    for (const [index, c] of pack.cards.entries()) {
      const src = originals[index];
      assert.notEqual(c.id, src.id);
      assert.equal(c.q, src.q);
      assert.equal(c.a, src.a);
      assert.equal(c.explanation, src.explanation);
      for (const field of ["src", "original"]) {
        assert.ok(c[field]);
        assert.notEqual(c[field], src[field]);
        assert.ok(
          archive
            .picture(c[field])
            .data.equals(archive.picture(src[field]).data),
        );
      }
    }
    assert.equal(db.load(original).cards.length, 24232);
  },
);
test("night examples create a playable quiz and reusable weekly preset", async (t) => {
  const { run, w } = setup(t).boot();
  w.sample = fs.readFileSync("examples/first-night.csv", "utf8");
  w.preset = JSON.parse(fs.readFileSync("examples/weekly-pub.json", "utf8"));
  const night = run("Night.create()");
  night.rounds = run("Night.fromTable(readTable(sample))");
  night.rounds[0].layout = "choices";
  w.currentNight = night;
  assert.equal(night.rounds.length, 2);
  const playable = await run("Night.playable(currentNight)");
  assert.equal(playable.document.questions.length, 7);
  const slides = run("Night.slides(currentNight)");
  assert.ok(
    slides.some(
      (s) => s.type === "answer" && /^[ABCD]\. Mercury$/.test(s.title),
    ),
  );
  const preset = run("Night.importProject(preset)");
  assert.equal(preset.rounds.length, 5);
  assert.equal(preset.rounds[1].layout, "single");
  assert.equal(preset.rounds[1].recipe.kind, "picture");
  assert.equal(preset.rounds[4].points, 2);
  assert.ok(preset.rounds.every((r) => r.questions.length === 0));
});
test("grouped study CSV creates a new draft retaining set membership and answer options", async (t) => {
  const { boot, db } = setup(t),
    { click, run, input } = boot();
  click("libraryNew");
  input("packName", "Original");
  click("make");
  click("saveDraft");
  await run(
    'parse(Night.csv([["Question","Answer","Accept","Hint","Explanation","Tags","Wrong1","Wrong2","Wrong3","Category","Topic","Section","Set"],["Q","A","A | Alias","","","","","","","history","Europe","Cities","Cities"],["Second","B","","","","","X","Y","Z","history","Europe","Places","Other"]]))',
  );
  const d = db.load(db.list().find((x) => x.title === "Europe import").id);
  assert.equal(d.book.topics.length, 1);
  assert.equal(d.book.sets[1].section, "Places");
  assert.equal(d.cards[0].aliases, "Alias");
  assert.ok(!d.cards[0].trapAnswers);
  assert.equal(d.cards[1].trapAnswers.length, 3);
  assert.ok(db.list().some((x) => x.title === "Original"));
});
test("new study library, spreadsheet, categories, snapshots, restart and version updates", async (t) => {
  const { boot, db, archive, output } = setup(t);
  let { click, input, run, el } = boot();
  click("libraryNew");
  input("packName", "Capital cities");
  input("newSection", "Cities & capitals");
  click("make");
  await run(
    'parse("Front,Back,Explanation,Tags\\nSweden,Stockholm,A capital,Europe\\nNorway,Oslo,A capital,Europe")',
  );
  click("saveDraft");
  click("versions");
  input("note", "First countries");
  click("snap");
  const d = db.list()[0];
  assert.equal(db.history(d.id)[0].note, "First countries");
  el("history").close();
  click("newTopic");
  input("newCategory", "history");
  input("newTopicName", "Ancient Egypt");
  click("make");
  input("q", "River?");
  input("a", "Nile");
  click("saveDraft");
  const b = boot();
  assert.equal(b.el("a").value, "Nile");
  b.click("export");
  b.click("save");
  assert.equal(b.el("finish").open, false);
  const one = await archive.ingest(output);
  assert.equal(one.book.pack.version, 1);
  assert.equal(one.cards.length, 3);
  assert.equal(one.book.sets[0].section, "Cities & capitals");
  assert.equal(one.cards[0].explanation, "A capital");
  assert.deepEqual(
    one.book.categories.map((c) => c.id),
    ["geography", "history"],
  );
  b.input("a", "The Nile");
  b.click("export");
  b.click("save");
  const two = await archive.ingest(output);
  assert.equal(two.book.pack.version, 2);
  assert.equal(two.book.pack.id, one.book.pack.id);
  b.click("clone");
  assert.equal(new Set(db.list().map((x) => x.packId)).size, 2);
});
test(
  "General library import, edit, restart, export, and reopen",
  { skip: !process.env.STUDIO_FIXTURE },
  async (t) => {
    const { boot, db, archive, output } = setup(t);
    const a = boot();
    await a.w.openStudyFile(new Blob(["PK"]));
    assert.equal(a.el("category").options.length, 11);
    assert.equal(db.list()[0].count, 24232);
    const sourceId = db.list()[0].id,
      Night = require("./night.js");
    const rules = ["single", "grid", "choices", "single", "single"].map(
      (layout, i) => ({ name: "Round " + (i + 1), count: 10, layout }),
    );
    const seen = new Set();
    for (let i = 1; i <= 4; i++) {
      const night = Night.create();
      const draws = db.generate("Weekly pub", rules, [sourceId]);
      night.rounds = draws.map((questions, j) => ({ ...rules[j], questions }));
      for (const c of draws.flat()) {
        assert.ok(!seen.has(c.cid));
        seen.add(c.cid);
        assert.ok(!c.src || archive.picture(c.src).data.length > 0);
      }
      db.saveNight(night);
      assert.deepEqual(db.repeats("Weekly pub", night.id), []);
      db.markHosted(
        night.id,
        "Weekly pub",
        "2027-01-" + String(i * 7).padStart(2, "0"),
      );
    }
    assert.equal(seen.size, 200);
    const original = db.load(db.list()[0].id).book.lists;
    assert.equal(original.length, 386);
    a.click("studyLists");
    assert.equal(a.el("lsItems").children.length, 386);
    a.input("lsFilter", "geography");
    assert.equal(a.el("lsItems").children.length, 108);
    a.input("lsQuery", "Montgomery");
    assert.ok(a.el("lsItems").children.length > 0);
    a.input("lsTitle", "State capitals (edited)");
    a.input("lsAccept-0", "Montgomery | Montgomery AL");
    a.click("lsDone");
    const before = a.el("q").value;
    const tags = new Map(
      db.load(db.list()[0].id).cards.map((c) => [c.id, c.originalTags]),
    );
    a.input("explanation", "Test study explanation");
    a.click("saveDraft");
    const b = boot();
    const delta = db.changes(db.list().find((x) => !x.previous).id);
    assert.equal(delta.cards.edited, 1);
    assert.equal(delta.lists.edited, 1);
    assert.equal(delta.sets.removed, 0);
    assert.equal(b.el("q").value, before);
    assert.equal(b.el("explanation").value, "Test study explanation");
    b.click("export");
    b.click("save");
    assert.equal(b.el("finish").open, false);
    const d = await archive.ingest(output);
    assert.equal(d.book.pack.version, 71);
    original[0].title = "State capitals (edited)";
    original[0].entries[0].accept = "Montgomery | Montgomery AL";
    assert.deepEqual(d.book.lists, original);
    for (const c of d.cards)
      assert.equal(
        JSON.stringify(c.originalTags),
        JSON.stringify(tags.get(c.id)),
        c.id,
      );
    assert.equal(d.cards.length, 24232);
    assert.equal(d.book.sets.length, 151);
    assert.equal(
      d.cards.find((c) => c.id === d.book.sets[0].cardIds[0]).explanation,
      "Test study explanation",
    );
    assert.ok(archive.picture(d.cards.find((c) => c.src).src).data.length);
    b.click("locateCard");
    assert.match(b.el("foundCount").textContent, /24,?618/);
    b.click("findNext");
    assert.match(b.el("foundCount").textContent, /41/);
    b.click("makeSelection");
    b.input("selectionName", "From General");
    b.input("findKind", "picture");
    b.el("matches").querySelector("button").click();
    b.input("findKind", "list");
    b.el("matches").querySelector("button").click();
    b.click("addSelection");
    b.click("export");
    b.click("save");
    const subset = await archive.ingest(output);
    assert.equal(subset.cards.length, 1);
    assert.equal(subset.book.lists.length, 1);
    assert.equal(subset.book.pack.version, 1);
    assert.notEqual(d.book.pack.id, subset.book.pack.id);
    assert.ok(archive.picture(subset.cards[0].src).data.length);
    assert.equal(db.list().filter((x) => !x.previous).length, 2);
  },
);
test("list-only spreadsheet, answer selection, autosave, reopen and revision", async (t) => {
  const { boot, archive, output, db } = setup(t);
  const a = boot();
  a.click("libraryNew");
  a.input("packName", "Nordic lists");
  a.input("startType", "lists");
  a.click("make");
  assert.equal(a.el("listStudio").open, true);
  a.input("lsTitle", "Capitals");
  a.input("lsPrompt", "Name the capitals.");
  a.click("lsImport");
  a.input(
    "lsData",
    "Country\tCapital\nSweden\tStockholm\nNorway\tOslo\nDenmark\tCopenhagen",
  );
  a.el("lsHeader").checked = true;
  a.click("lsAppend");
  assert.equal(a.el("lsAnswer").value, "1");
  a.input("lsGoal", "some");
  a.input("lsTarget", "2");
  a.input("lsAccept-2", "Copenhagen | København");
  a.click("lsCopy");
  a.click("lsDelete");
  a.click("lsDone");
  const b = boot();
  b.click("export");
  b.click("save");
  const one = await archive.ingest(output);
  assert.equal(one.cards.length, 0);
  const [list] = one.book.lists;
  assert.equal(list.entries[2].accept, "Copenhagen | København");
  assert.equal(list.target, 2);
  assert.deepEqual(list.columns, ["Country", "Capital"]);
  b.click("studyLists");
  b.input("lsCell-2-1", "København");
  b.click("lsDone");
  b.click("export");
  b.click("save");
  const two = await archive.ingest(output);
  assert.equal(two.book.pack.version, 2);
  assert.equal(two.book.lists[0].id, list.id);
  assert.equal(two.book.lists[0].entries[2].values[1], "København");
  assert.equal(db.list()[0].listCount, 1);
});
test("edit a mixed library, change columns and rows and reject impossible targets", async (t) => {
  const { boot, archive, output } = setup(t);
  const a = boot();
  a.click("libraryNew");
  a.input("packName", "Music");
  a.click("make");
  a.input("q", "Band?");
  a.input("a", "ABBA");
  a.click("studyLists");
  a.click("lsNew");
  a.input("lsTitle", "Members");
  a.input("lsPrompt", "Name the members");
  a.input("lsTopic", "music");
  a.input("lsTags", "band, seventies");
  a.input("lsCell-0-0", "Agnetha");
  a.click("lsColumn");
  a.input("lsCell-0-1", "Fältskog");
  a.input("lsAnswer", "1");
  a.click("lsAdd");
  a.input("lsCell-1-0", "Björn");
  a.input("lsCell-1-1", "Ulvaeus");
  a.el("lsBody").querySelector('button[title="Move down"]').click();
  a.input("lsGoal", "some");
  a.input("lsTarget", "3");
  a.click("lsDone");
  a.el("export").click();
  assert.match(a.errors.pop(), /target/);
  a.input("lsGoal", "all");
  a.click("lsDone");
  a.click("export");
  a.click("save");
  const doc = await archive.ingest(output);
  assert.equal(doc.cards.length, 1);
  const [l] = doc.book.lists;
  assert.equal(l.topic, "music");
  assert.equal(l.target, 2);
  assert.equal(l.entries[0].accept, "Ulvaeus");
  assert.deepEqual(l.tags, ["band", "seventies"]);
});

test("venue shortcut uses the selected venue even from an unrelated open night", (t) => {
  const { boot, db } = setup(t);
  const N = require("./night.js");
  const cards = Array.from({ length: 20 }, (_, i) => ({
    id: "q" + i,
    q: "Pick " + i,
    a: "Answer " + i,
  }));
  const id = require("node:crypto").randomUUID();
  db.save({
    id,
    title: "Mixed",
    cards,
    book: {
      pack: { id: "mix" },
      topic: { categoryId: "general" },
      sets: [
        { title: "Small", cardIds: ["q0"] },
        { title: "Large", cardIds: cards.slice(1).map((c) => c.id) },
      ],
    },
  });
  for (const venue of ["A", "B"]) {
    const n = N.create(venue);
    n.venue = venue;
    n.reserved = true;
    n.date = "2027-01-01";
    n.updated = venue === "B" ? 2 : 1;
    n.rounds[0].questions = [cards[19]];
    n.rounds[0].recipe = { pack: "mix", count: 2, sets: ["Small", "Large"] };
    db.saveNight(n);
  }
  const ui = boot();
  ui.click("nightLaunch");
  ui.click("weekly");
  ui.input("quickVenue", "A");
  ui.el("quickKit").checked = false;
  ui.click("quickGenerate");
  assert.equal(ui.el("nhTitle").value, "A · Week 2");
  const saved = db.loadNight(db.series().find((x) => x.venue === "A").id);
  assert.equal(saved.date, "2027-01-08");
  assert.equal(saved.rounds[0].questions.length, 2);
  assert.ok(saved.rounds[0].questions.some((c) => c.cid === "q0"));
  assert.equal(db.venueLog("B").length, 1);
});
