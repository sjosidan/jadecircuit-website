const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const store = require("./storage.cjs"),
  { randomUUID } = require("node:crypto");
function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "quizready-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return {
    root,
    db: store(root),
    doc: {
      id: randomUUID(),
      title: "Test",
      cards: [
        {
          q: "Unfinished",
          a: "",
          aliases: "A | B",
          trapAnswers: ["C", "", ""],
        },
      ],
    },
  };
}
test("restart restores incomplete cards, aliases and both photo layers", (t) => {
  const { root, db, doc } = setup(t);
  const src = "data:image/png;base64,YQ==",
    original = "data:image/png;base64,Yg==";
  Object.assign(doc.cards[0], { src: db.put(src), original: db.put(original) });
  db.save(doc);
  const reopened = store(root);
  assert.deepEqual(reopened.load(doc.id).cards, [
    { ...doc.cards[0], src, original },
  ]);
  assert.equal(db.put(src), doc.cards[0].src);
  assert.equal(fs.readdirSync(path.join(root, "pictures")).length, 2);
});
test("two drafts and previous version survive a damaged current file", (t) => {
  const { root, db, doc } = setup(t);
  db.save(doc);
  db.save({ ...doc, title: "Updated" });
  db.save({ ...doc, id: randomUUID(), title: "Second" });
  assert.equal(db.list().length, 3);
  fs.writeFileSync(path.join(root, doc.id + ".json"), "{");
  assert.equal(db.load(doc.id, true).title, "Test");
  assert.ok(db.list().some((x) => x.error));
  db.save({ ...doc, title: "Recovered" });
  assert.equal(db.load(doc.id, true).title, "Test");
});
test("invalid paths cannot address arbitrary files", (t) => {
  const { db, doc } = setup(t);
  assert.throws(() => db.save({ ...doc, id: "../test" }));
  assert.throws(() => db.load("../file"));
  assert.throws(() => db.put("file:///test"));
});
test("named checkpoints retain earlier work through many saves and archiving", (t) => {
  const { db, doc } = setup(t);
  db.save(doc);
  const key = db.checkpoint(doc.id, "Before edits");
  for (let j = 0; j < 5; j++) db.save({ ...doc, title: "Revision " + j });
  db.archive(doc.id, true);
  assert.equal(db.load(doc.id).archived, true);
  assert.equal(db.history(doc.id)[0].note, "Before edits");
  assert.equal(db.load(doc.id, key).title, "Test");
});
test("1.1 list sidecars migrate into snapshots and deleted lists stay deleted", (t) => {
  const { root, db, doc } = setup(t);
  const key = randomUUID();
  doc.book = { library: key, assets: {} };
  fs.mkdirSync(path.join(root, "libraries"));
  const old = [{ id: "original", entries: [] }];
  fs.writeFileSync(
    path.join(root, "libraries", key + ".lists"),
    JSON.stringify(old),
  );
  db.save(doc);
  const loaded = db.load(doc.id);
  assert.deepEqual(loaded.book.lists, old);
  loaded.book.lists = [];
  db.save(loaded);
  assert.deepEqual(db.load(doc.id).book.lists, []);
});
