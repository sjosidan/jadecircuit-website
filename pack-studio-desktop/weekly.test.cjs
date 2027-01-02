const test = require("node:test"),
  assert = require("node:assert/strict"),
  N = require("./night.js"),
  paper = require("./paper.js"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  store = require("./storage.cjs");
function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "qr-week-check-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const db = store(root),
    id = crypto.randomUUID(),
    cards = Array.from({ length: 20 }, (_, i) => ({
      id: "id-" + i,
      q: "What is the capital of country " + i + "?",
      a: "City " + i,
      tags: i < 10 ? "Europe" : "Asia",
      trapAnswers: ["A", "B", "C"],
    }));
  const draft = {
    id,
    title: "Places",
    cards,
    book: {
      pack: { id: "places" },
      topic: { categoryId: "Geography" },
      sets: [{ cardIds: cards.map((c) => c.id), title: "Capitals" }],
    },
  };
  db.save(draft);
  const rule = {
    name: "Cities",
    layout: "choices",
    count: 10,
    term: "Europe",
    pack: "places",
  };
  return { db, id, root, draft, rule };
}
test("two weeks without repeats, several venues, undo, limits, restart and edited sources", (t) => {
  const { db, id, root, draft, rule } = setup(t),
    n = N.create();
  n.rounds[0].questions = db.generate("The Shed", [rule], [id])[0];
  db.saveNight(n);
  assert.equal(db.generate("The Shed", [rule], [id])[0].length, 10);
  db.markHosted(n.id, "The Shed", "2027-01-01");
  const restart = store(root);
  assert.throws(
    () => restart.generate(" the   shed ", [rule], [id]),
    /0 of 10/,
  );
  assert.equal(restart.generate("The Other Pub", [rule], [id])[0].length, 10);
  const next = restart.generate("The Shed", [{ ...rule, term: "" }], [id])[0];
  assert.ok(next.every((q) => q.tags.includes("Asia")));
  assert.equal(restart.search([id], { venue: "The Shed" }).total, 10);
  assert.throws(
    () => restart.markHosted(n.id, "THE SHED", "2027-01-08"),
    /already/,
  );
  const other = { ...n, id: crypto.randomUUID() };
  restart.saveNight(other);
  assert.equal(restart.repeats("The Shed", other.id).length, 10);
  draft.cards[0].q = "Reworded clue";
  draft.cards[1].id = "new-id";
  restart.save(draft);
  assert.throws(() => restart.generate("The Shed", [rule], [id]), /0 of 10/);
  restart.unhost(n.id, "The Shed");
  assert.equal(restart.generate("The Shed", [rule], [id])[0].length, 10);
});
test("narrow rounds get priority, stable recipe and backgrounds, no repeated rows", (t) => {
  const { db, id, rule } = setup(t);
  const draw = db.generate("Pub", [{ ...rule, term: "" }, rule], [id]);
  assert.equal(new Set(draw.flat().map((c) => c.cid)).size, 20);
  assert.throws(
    () => db.generate("Pub", [{ ...rule, layout: "grid" }], [id]),
    /0 of 10/,
  );
  const n = N.create();
  n.rounds[0].recipe = rule;
  n.rounds[0].background = "data:image/png;base64,AAAA";
  n.stock = "Letter";
  n.paper = "round";
  const copy = N.fromPreset(N.preset(n));
  assert.equal(copy.stock, "Letter");
  assert.equal(copy.rounds[0].recipe.term, "Europe");
  assert.equal(copy.rounds[0].background, n.rounds[0].background);
});
test("print model contains no clues, key, instructions or images and splits long rounds", () => {
  const n = N.create("Thursday");
  n.rounds = ["History", "Music", "Pictures"].map((name, i) => ({
    name,
    info: "SECRET",
    points: 2,
    questions: Array(i === 2 ? 23 : 10).fill({
      q: "CLUE",
      a: "KEY",
      src: "IMAGE",
    }),
  }));
  const html = N.paper(n, false),
    m = paper.model(n);
  assert.doesNotMatch(html + JSON.stringify(m), /SECRET|CLUE|KEY|IMAGE/);
  assert.equal(html.match(/class="line"/g).length, 43);
  assert.equal(paper.pages(m).length, 2);
  assert.equal(html.match(/Team name/g).length, 2);
  assert.ok(html.includes("/ 46"));
  n.paper = "round";
  assert.equal(paper.pages(paper.model(n)).length, 4);
});

test("five ten-question rounds fit on two sides with five rows per column", () => {
  const n = N.create();
  n.rounds = Array.from({ length: 5 }, (_, i) => ({
    name: "Round " + (i + 1),
    questions: Array(10).fill({ q: "Private", a: "Hidden" }),
  }));
  for (const stock of ["A4", "Letter"]) {
    n.stock = stock;
    const m = paper.model(n), html = paper.render(m);
    assert.deepEqual(paper.pages(m).map(page => page.map(r => r.number)), [[1, 2, 3], [4, 5]]);
    assert.equal(html.match(/repeat\(5,auto\)/g).length, 5);
    assert.equal(html.match(/class="line"/g).length, 50);
    assert.doesNotMatch(html, /Private|Hidden/);
  }
});

test("venue quick draw saves and reserves separate weeks across restarts", (t) => {
  const { db, root, draft, rule } = setup(t);
  const n = N.create("Local");
  n.venue = "Local";
  n.date = "2027-01-01";
  n.reserved = true;
  n.rounds[0].recipe = { ...rule, sets: ["Capitals"], count: 3 };
  n.rounds[0].questions = db.generate(n.venue, [{ ...rule, count: 3 }], [draft.id])[0];
  db.saveNight(n);
  assert.deepEqual(db.sourceSets("places"), ["Capitals"]);
  const second = store(root).nextWeek(" LOCAL ", "2027-01-08");
  assert.equal(second.title, "Local · Week 2");
  db.markHosted(second.id, n.venue, second.date);
  const third = store(root).nextWeek("Local", "2027-01-15");
  assert.equal(third.title, "Local · Week 3");
  assert.deepEqual(third.rounds[0].recipe.sets, ["Capitals"]);
  const picks = [n, second, third].flatMap(x => x.rounds[0].questions);
  assert.equal(new Set(picks.map(c => c.a)).size, 9);
  assert.equal(db.venueLog("Local").length, 3);
  assert.throws(() => db.nextWeek("Local", "2027-01-22"), /1 of 3/);
  assert.equal(db.nights().length, 3);
  db.releaseNight(third.id);
  assert.equal(db.series()[0].id, second.id);
  assert.equal(db.nextWeek("Local", "2027-01-15").rounds[0].questions.length, 3);
  assert.throws(() => db.generate("Other", [{ ...rule, sets: ["Unknown"] }], [draft.id]), /0 of 10/);
});

test("different cards cannot reuse a prompt, answer or reveal picture", (t) => {
  const { db, draft, rule } = setup(t);
  draft.cards[1].q = draft.cards[0].q;
  draft.cards[2].a = draft.cards[3].a;
  draft.cards[4].original = draft.cards[5].src = db.put("data:image/png;base64,AAAA");
  db.save(draft);
  assert.throws(() => db.generate("Pub", [rule], [draft.id]), /7 of 10/);
});
