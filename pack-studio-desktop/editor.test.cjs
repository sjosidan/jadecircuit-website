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
      runScripts: "outside-only",
    });
    t.after(() => app.window.close());
    const w = app.window,
      errors = [];
    w.alert = (msg) => errors.push(msg);
    w.confirm = () => true;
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
    const before = a.el("q").value;
    const tags = new Map(
      db.load(db.list()[0].id).cards.map((c) => [c.id, c.originalTags]),
    );
    a.input("explanation", "Test study explanation");
    a.click("saveDraft");
    const b = boot();
    assert.equal(b.el("q").value, before);
    assert.equal(b.el("explanation").value, "Test study explanation");
    b.click("export");
    b.click("save");
    assert.equal(b.el("finish").open, false);
    const d = await archive.ingest(output);
    assert.equal(d.book.pack.version, 71);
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
  },
);
