// Keep the index local. Images stay in the asset store until a host picks a card.
const fold = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function index(d) {
  const b = d.book || {},
    topics = new Map((b.topics || []).map((t) => [t.id, t])),
    membership = new Map(),
    rows = [];
  const add = (item, group, context, more) => {
    const front = fold(item.q),
      back = fold(item.a);
    rows.push({
      ...item,
      ...group,
      front,
      back,
      text: [
        front,
        back,
        fold(
          [
            d.title,
            group.category,
            group.topic,
            group.set,
            group.section,
            context,
            more,
          ]
            .flat()
            .join(" "),
        ),
      ].join(" "),
    });
  };
  for (const [j, s] of (b.sets || []).entries()) {
    const topic = topics.get(s.topicId) || b.topic || {};
    for (const [n, id] of s.cardIds.entries()) {
      if (!membership.has(id)) membership.set(id, []);
      membership.get(id).push({
        j,
        n,
        set: s.title,
        section: s.section,
        topic: topic.title,
        category: topic.categoryId,
      });
    }
  }
  for (const [i, c] of d.cards.entries()) {
    const groups = membership.get(c.id) || [{ j: 0, n: i, set: d.title }];
    if (!c.q && !c.a && !c.src) continue;
    add(
      {
        key: "c" + i,
        q: c.q,
        a: c.a,
        kind: c.src ? "picture" : "card",
        photo: c.src,
        groups,
      },
      groups[0],
      groups.flatMap((g) => [g.set, g.section, g.topic]),
      [c.tags, c.explanation, c.hint, c.aliases],
    );
  }
  for (const [i, l] of (b.lists || []).entries()) {
    add(
      {
        key: "l" + i,
        q: l.title,
        a: l.prompt,
        kind: "list",
        size: l.entries.length,
      },
      { category: l.topic, set: l.title },
      l.tags,
      l.entries.flatMap((e) => [...e.values, e.accept]),
    );
  }
  return { rows, d };
}
function query(
  sources,
  {
    term = "",
    category = "",
    kind = "",
    offset = 0,
    limit = 40,
    section = "",
    topic = "",
    set = "",
    sample = false,
    exclude = [],
    used = [],
    prior: hosted,
  } = {},
) {
  const prior = new Set(
    used.map((c) => JSON.stringify([fold(c.q), fold(c.a)])),
  );
  const words = fold(term).split(" ").filter(Boolean),
    phrase = words.join(" ");
  const categories = new Set(),
    topics = new Set(),
    sections = new Set(),
    sets = new Set(),
    buckets = [[], [], [], []];
  for (const { rows, d } of sources) {
    for (const r of rows) {
      if (kind && kind !== r.kind && !(kind === "cards" && r.kind !== "list"))
        continue;
      if (
        prior.size &&
        r.kind !== "list" &&
        prior.has(JSON.stringify([r.front, r.back]))
      )
        continue;
      if (hosted?.size && r.kind !== "list") {
        const c = d.cards[Number(r.key.slice(1))];
        r.identity ??= require("./weekly.cjs").keys({
          ...c,
          cid: c.id,
          packId: d.book?.pack?.id,
        });
        if (r.identity.some((k) => hosted.has(k))) continue;
      }
      let match = null;
      for (const g of r.groups || [r]) {
        if (g.category) categories.add(g.category);
        if (category && category !== g.category) continue;
        if (g.topic) topics.add(g.topic);
        if (topic && topic !== g.topic) continue;
        if (g.section) sections.add(g.section);
        if (section && section !== g.section) continue;
        if (g.set) sets.add(g.set);
        if (set && set !== g.set) continue;
        match ??= g;
      }
      if (!match || !words.every((w) => r.text.includes(w))) continue;
      const score = !phrase
        ? 0
        : r.back === phrase || r.front === phrase
          ? 0
          : r.back.startsWith(phrase) || r.front.startsWith(phrase)
            ? 1
            : r.front.includes(phrase) || r.back.includes(phrase)
              ? 2
              : 3;
      buckets[score].push([r, d, match]);
    }
  }
  const hits = buckets.flat();
  if (sample) {
    const seen = new Set(exclude);
    for (let i = hits.length - 1; i >= 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [hits[i], hits[j]] = [hits[j], hits[i]];
    }
    const picks = hits.filter(
      ([r, d]) =>
        r.kind !== "list" && !seen.has(d.id + "/" + r.key) && r.a && r.q,
    );
    hits.length = 0;
    hits.push(...picks.slice(0, limit));
  }
  const items = hits
    .slice(offset, offset + Math.min(200, limit))
    .map(([r, d, g]) => ({
      draft: d.id,
      pack: d.title,
      key: r.key,
      q: r.q,
      a: r.a,
      photo: r.photo?.startsWith("qrmedia://")
        ? r.photo
        : r.photo
          ? "qrmedia://draft/" + r.photo
          : undefined,
      kind: r.kind,
      size: r.size,
      set: g.set,
      category: g.category,
      section: g.section,
      j: g.j,
      n: g.n,
    }));
  return {
    items,
    total: hits.length,
    categories: [...categories].sort(),
    topics: [...topics].sort(),
    sections: [...sections].sort(),
    sets: [...sets].sort(),
  };
}
function questions(d, key) {
  const i = Number(key.slice(1)),
    source = d.book?.pack?.id;
  if (key.startsWith("c")) {
    const c = d.cards[i];
    const accept =
      c.match && c.match.a === c.a && c.match.aliases === c.aliases
        ? c.match.accept
        : c.aliases
          ? [c.a, ...c.aliases.split("|")]
              .map((x) => x.trim())
              .filter(Boolean)
              .join(" | ")
          : undefined;
    if (c.extra?.audio || c.extra?.audioReveal)
      throw Error("This question uses audio. Choose a text or picture card.");
    return [
      {
        q: c.q,
        a: c.a,
        accept,
        src: c.src,
        original: c.original,
        packId: source,
        cid: c.id,
        hint: c.hint,
        explanation: c.explanation,
        trapAnswers: c.trapAnswers,
        tags:
          c.originalTags?.join(", ") === c.tags
            ? c.originalTags
            : (c.tags || "")
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
      },
    ];
  }
  const l = d.book.lists[i];
  if (!l.entries.length) throw Error("This list has no entries.");
  if (l.columns.length === 1) {
    const answers = l.entries.map((e) => e.values[0]);
    const target = Number(String(l.target).replace(/^any\s+/i, ""));
    if (answers.some((a) => !a.trim() || a.includes("|") || a.includes("+")))
      throw Error("Review blank or compound list answers first.");
    return [
      {
        q: l.prompt,
        a: answers.join(", "),
        accept:
          (target < answers.length ? "any " + target + ": " : "") +
          answers.join(" + "),
        tags: l.tags,
      },
    ];
  }
  return l.entries.map((e, n) => {
    const clues = e.values.flatMap((v, j) =>
      j === l.answerIndex ? [] : [l.columns[j] + " · " + v],
    );
    return {
      q: clues.length
        ? clues.join("\n")
        : l.prompt + " (" + (n + 1) + " of " + l.entries.length + ")",
      listPrompt: l.prompt,
      a: e.values[l.answerIndex],
      accept: e.accept,
      original: e.imgReveal,
      tags: l.tags,
    };
  });
}
module.exports = { index, query, questions, fold };
