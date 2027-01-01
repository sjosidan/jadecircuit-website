const { fold } = require("./catalog.cjs"),
  Night = require("./night.js");
const { createHash, randomUUID, randomInt } = require("node:crypto");
const digest = (v) => createHash("sha256").update(v).digest("hex");
const venueKey = (v) =>
  String(v || "")
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
function keys(c) {
  const text = fold(c.q),
    answer = fold(c.a);
  const result = [digest(JSON.stringify([text, answer]))];
  if (c.packId && c.cid) result.push(digest(JSON.stringify([c.packId, c.cid])));
  if (c.src) {
    const image = c.src.startsWith("data:")
      ? digest(c.src)
      : c.src.split("/").pop().split(".")[0];
    result.push("image-" + image);
  } else if (text.length > 18 && !c.listPrompt)
    result.push(digest("prompt:" + text));
  if (c.sourceKeys) result.push(...c.sourceKeys);
  return [...new Set(result)];
}
function weekly({ read, write, indexed, selectQuestions, readNight }) {
  function records(venue) {
    return read().filter((e) => venueKey(e.venue) === venueKey(venue));
  }
  function venues() {
    return [
      ...new Map(read().map((e) => [venueKey(e.venue), e.venue])).values(),
    ];
  }
  function log(venue) {
    return records(venue)
      .map(({ id, title, date, count }) => ({ id, title, date, count }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  function used(venue, except) {
    return new Set(
      records(venue)
        .filter((e) => e.id !== except)
        .flatMap((e) => e.keys),
    );
  }
  function repeats(venue, id) {
    const prior = used(venue, id),
      n = readNight(id),
      hits = [];
    for (const r of n.rounds)
      for (const [i, c] of r.questions.entries())
        if (keys(c).some((k) => prior.has(k)))
          hits.push(r.name + " #" + (i + 1));
    return hits;
  }
  function markHosted(id, venue, date) {
    if (
      !venueKey(venue) ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      new Date(date + "T12:00Z").toISOString().slice(0, 10) !== date
    )
      throw Error("Enter the venue and date.");
    const events = read(),
      n = readNight(id);
    Night.validate(n);
    if (
      events.some((e) => e.id === id && venueKey(e.venue) === venueKey(venue))
    )
      throw Error(
        "This night is already recorded here. Create a new week or undo its history entry first.",
      );
    const questions = n.rounds.flatMap((r) => r.questions);
    events.push({
      id,
      date,
      venue: venue.trim(),
      title: n.title,
      count: questions.length,
      keys: [...new Set(questions.flatMap(keys))],
    });
    write(events);
  }
  function unhost(id, venue) {
    write(
      read().filter(
        (e) => e.id !== id || venueKey(e.venue) !== venueKey(venue),
      ),
    );
  }
  function generate(venue, rules, ids) {
    if (!venueKey(venue)) throw Error("Enter a venue.");
    if (!ids.length) throw Error("Save a study pack before drawing questions.");
    const prior = used(venue),
      pools = rules.map((rule, i) => {
        if (!Number.isInteger(rule.count) || rule.count < 1 || rule.count > 100)
          throw Error("Choose 1–100 questions per round.");
        const terms = fold(rule.term).split(" ").filter(Boolean),
          pool = [];
        for (const id of ids) {
          const { d, rows } = indexed(id);
          if (rule.pack && rule.pack !== d.book?.pack?.id && rule.pack !== id)
            continue;
          for (const row of rows) {
            if (
              row.kind === "list" ||
              !row.q?.trim() ||
              !row.a?.trim() ||
              !terms.every((w) => row.text.includes(w))
            )
              continue;
            const c = d.cards[Number(row.key.slice(1))];
            if (c.extra?.audio || c.extra?.audioReveal || c.photoMissing)
              continue;
            if (
              ((rule.layout === "grid" || rule.kind === "picture") && !c.src) ||
              (rule.layout !== "grid" && rule.kind === "text" && c.src)
            )
              continue;
            if (rule.layout === "choices" && !Night.choices(c).length) continue;
            if (!row.identity)
              row.identity = keys({
                ...c,
                cid: c.id,
                packId: d.book?.pack?.id,
              });
            if (!row.identity.some((k) => prior.has(k))) pool.push({ row, id });
          }
        }
        return { i, pool, rule };
      });
    const result = [],
      errors = [];
    // Draw from narrow sources first so an unrestricted warm-up doesn't exhaust a specialist round.
    pools.sort(
      (a, b) => a.pool.length - a.rule.count - (b.pool.length - b.rule.count),
    );
    for (const { i, pool, rule } of pools) {
      const draw = [];
      while (pool.length && draw.length < rule.count) {
        const j = randomInt(pool.length),
          { row, id } = pool[j];
        pool[j] = pool[pool.length - 1];
        pool.pop();
        if (row.identity.some((k) => prior.has(k))) continue;
        const [q] = selectQuestions(id, row.key);
        try {
          Night.validate({
            title: "Draw",
            rounds: [{ name: "Test", questions: [q] }],
          });
        } catch {
          continue;
        }
        row.identity.forEach((k) => prior.add(k));
        draw.push({ ...q, id: randomUUID(), sourceKeys: row.identity });
      }
      if (draw.length !== rule.count)
        errors.push(rule.name + " — " + draw.length + " of " + rule.count);
      result[i] = draw;
    }
    if (errors.length)
      throw Error(
        "Not enough fresh questions for this draw. " +
          errors.join(", ") +
          ". Lower the count or broaden the source. No new night was saved.",
      );
    return result;
  }
  return { venues, venueLog: log, markHosted, unhost, generate, repeats, used };
}
module.exports = { weekly, keys };
