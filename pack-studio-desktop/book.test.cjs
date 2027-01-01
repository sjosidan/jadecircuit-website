const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  B = require("./book.js");
const sample = {
  kind: "quizready-study-pack",
  formatVersion: 1,
  pack: { id: "sample", title: "Starter", version: 3 },
  topic: { id: "t", title: "Starter", categoryId: "geography" },
  sets: [
    {
      id: "one",
      title: "A",
      section: "Flags",
      cards: [
        {
          id: "q1",
          q: "Where?",
          a: "UK",
          img: "flag.png",
          credit: "hidden",
          audio: "q.mp3",
        },
      ],
    },
    {
      id: "two",
      title: "B",
      section: "Cities & capitals",
      cards: [{ id: "q2", q: "Capital?", a: "London" }],
    },
  ],
  media: { "flag.png": "YQ==", "q.mp3": "Yg==" },
};
const render = (d) =>
  B.toFile(
    d.book,
    d.cards,
    d.title,
    d.creator,
    d.book.pack.version + 1,
    () => undefined,
  );
test("round trip, revision, grouping, media and independent copy", () => {
  const d = B.fromFile(sample),
    out = render(d);
  assert.equal(out.pack.version, 4);
  assert.equal(out.pack.id, "sample");
  assert.equal(out.topic.categoryId, "geography");
  assert.deepEqual(
    out.sets.map((s) => s.section),
    ["Flags", "Cities & capitals"],
  );
  assert.equal(out.media[out.sets[0].cards[0].img], "YQ==");
  assert.equal(out.media["q.mp3"], "Yg==");
  assert.ok(!JSON.stringify(out).includes("hidden"));
  B.fork(d.book, d.cards);
  const copy = render(d);
  assert.notEqual(copy.pack.id, "sample");
  assert.equal(copy.pack.version, 1);
  assert.notEqual(copy.sets[0].cards[0].id, "q1");
});
test("format 2 shared questions keep membership and stable ids", () => {
  const d = B.fromFile({
    ...sample,
    formatVersion: 2,
    cards: sample.sets.flatMap((s) => s.cards),
    sets: sample.sets.map((s, j) => ({
      ...s,
      cardIds: j ? ["q2", "q1"] : ["q1"],
    })),
  });
  d.cards[0].a = "United Kingdom";
  const out = render(d);
  assert.equal(out.cards.length, 2);
  assert.equal(out.cards[0].a, "United Kingdom");
  assert.deepEqual(out.sets[1].cardIds, ["q2", "q1"]);
});
test("reject invalid and partial documents", () => {
  assert.throws(() => B.fromFile({ ...sample, reuse: ["old"] }));
  assert.throws(() => B.fromFile({ ...sample, media: {} }));
});
