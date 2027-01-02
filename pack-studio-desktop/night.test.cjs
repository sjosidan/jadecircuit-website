const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const N = require("./night.js"),
  catalog = require("./catalog.cjs"),
  store = require("./storage.cjs");
const image = "data:image/png;base64,AAAA";
function fixture() {
  const n = N.create("Quiz <night>");
  n.rounds = N.fromTable([
    ["Round", "Question", "Answer", "Tags"],
    ["Europe", "Capital of Sweden?", "Stockholm", "Nordic, city"],
    ["Art", "Who painted this?", "Monet", "French"],
  ]);
  n.rounds[0].pause = true;
  n.rounds[1].questions[0].src = image;
  return n;
}
test("player deck omits answers and reveal media, team sheet omits key", () => {
  const n = fixture();
  n.rounds[1].questions[0].original = "reveal";
  n.answers = "none";
  assert.doesNotMatch(
    JSON.stringify(N.slides(n)) + N.paper(n, false),
    /Monet|Stockholm|reveal/,
  );
  assert.match(N.paper(n, true), /Stockholm/);
  assert.match(N.paper(n, false), /&lt;night&gt;/);
  assert.deepEqual(
    N.slides(n).map((s) => s.type),
    ["title", "intro", "question", "break", "intro", "question", "end"],
  );
  n.answers = "round";
  assert.deepEqual(N.slides(n)[4], N.slides(n)[2]);
  assert.equal(N.slides(n)[5].title, "Stockholm");
  n.answers = "end";
  const slides = N.slides(n);
  assert.equal(slides[6].type, "mark");
  assert.deepEqual(slides[10], slides[5]);
  assert.equal(slides[10].picture, image);
  assert.equal(slides[11].picture, "reveal");
});
test("grid splits at four, choices require four distinct values", () => {
  const n = fixture(),
    r = n.rounds[1],
    c = r.questions[0];
  r.layout = "grid";
  r.questions = Array(5).fill(c);
  assert.deepEqual(
    N.slides(n)
      .filter((s) => s.photos)
      .map((s) => s.photos.length),
    [4, 1],
  );
  delete c.src;
  assert.throws(() => N.slides(n), /picture/);
  r.layout = "choices";
  c.trapAnswers = ["A", "B", "monet"];
  assert.throws(() => N.slides(n), /distinct/);
  c.trapAnswers[2] = "C";
  assert.equal(N.choices(c).length, 4);
  const label = N.choices(c).find((v) => v.endsWith("Monet"));
  assert.ok(N.paper(n, true).includes(label));
  assert.ok(N.slides(n).some((s) => s.type === "answer" && s.title === label));
  assert.deepEqual(N.choices({ ...c, id: "copy" }), N.choices(c));
});
test("reusable templates carry branding, editable copies carry questions", async () => {
  const n = fixture();
  n.background = image;
  const empty = N.importProject(N.preset(n));
  assert.equal(empty.background, image);
  assert.equal(N.total(empty), 0);
  const doc = await N.project(n, (x) => x),
    copy = N.importProject(doc);
  assert.notEqual(n.id, copy.id);
  assert.equal(copy.rounds[1].questions[0].src, image);
  doc.rounds[1].questions[0].src = "file:///private.png";
  assert.throws(() => N.importProject(doc), /embedded/);
});
test("quiz revisions, image deduplication, input limits and malformed scoring", async () => {
  const n = fixture(),
    c = n.rounds[0].questions[0];
  n.revision = 5;
  c.src = image;
  c.trapAnswers = ["", "", ""];
  const file = await N.playable(n, (x) => x);
  assert.equal(file.document.revision, 6);
  assert.equal(Object.keys(file.media).length, 1);
  assert.deepEqual(N.fromQuiz(file).rounds[0].questions[0].tags, [
    "Nordic",
    "city",
  ]);
  file.media = {};
  assert.throws(() => N.fromQuiz(file), /picture/);
  c.accept = "any 3: A + B";
  assert.throws(() => N.validate(n), /accepted/);
  c.accept = "any 2: A + B | C";
  N.validate(n);
  n.rounds[0].questions = Array(200).fill(c);
  await assert.rejects(
    N.playable(n, (x) => x),
    /200/,
  );
});
test("portable table quotes fields and escapes spreadsheet formulas", () => {
  assert.ok(N.csv([['a"b', "=SUM(A1)"]]).includes('"a""b","\'=SUM(A1)"'));
  assert.throws(
    () =>
      N.fromTable([
        ["Q", "A"],
        ["Question", ""],
      ]),
    /complete/,
  );
});
test("search aliases and accents across sets, lists and excluded samples", () => {
  const source = catalog.index({
    id: "p",
    cards: [{ id: "1", q: "City", a: "Göteborg", aliases: "Gothenburg" }],
    book: {
      sets: [{ title: "Sweden", cardIds: ["1"] }],
      lists: [
        {
          title: "Capitals",
          prompt: "Name them",
          entries: [{ values: ["Åland"] }],
        },
      ],
    },
  });
  assert.equal(
    catalog.query([source], {
      kind: "cards",
      used: [{ q: "City", a: "Goteborg" }],
    }).total,
    0,
  );
  for (const term of ["goteborg", "gothenburg sweden", "aland"])
    assert.equal(catalog.query([source], { term }).total, 1);
  assert.equal(
    catalog.query([source], { sample: true, exclude: ["p/c0"] }).total,
    0,
  );
});
test("night saves survive restart and recover from damaged current file", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "night-check-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const n = fixture(),
    db = store(root);
  db.saveNight(n);
  assert.deepEqual(store(root).loadNight(n.id), n);
  n.title = "Changed";
  db.saveNight(n);
  assert.equal(db.nights().length, 1);
  fs.writeFileSync(path.join(root, "nights", n.id + ".json"), "{");
  assert.equal(db.loadNight(n.id).title, "Quiz <night>");
});
