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
  if (answer) result.push(digest("answer:" + answer));
  if (text) result.push(digest("wording:" + text));
  for (const src of [c.src, c.original]) {
    if (!src) continue;
    const image = src.startsWith("data:")
      ? digest(src)
      : src.split("/").pop().split(".")[0];
    result.push("image-" + image);
  }
  if (!c.src && text.length > 18 && !c.listPrompt)
    result.push(digest("prompt:" + text));
  if (c.sourceKeys) result.push(...c.sourceKeys);
  return [...new Set(result)];
}
function weekly({ read, write, indexed, selectQuestions, readNight, reserved = () => [] }) {
  function records(venue) {
    const played = read().filter((e) => venueKey(e.venue) === venueKey(venue));
    const ids = new Set(played.map(e => e.id));
    for (const n of reserved()) {
      if (ids.has(n.id) || venueKey(n.venue) !== venueKey(venue)) continue;
      const cards = n.rounds.flatMap(r => r.questions);
      played.push({ id: n.id, date: n.date || "", title: n.title, reserved: true,
        count: cards.length, keys: cards.flatMap(keys) });
    }
    return played;
  }
  function venues() {
    return [
      ...new Map([...read(), ...reserved()].map((e) => [venueKey(e.venue), e.venue])).values(),
    ];
  }
  function log(venue) {
    return records(venue)
      .map(({ id, title, date, count, reserved }) => ({ id, title, date, count, reserved }))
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
              (rule.sets?.length && !row.groups.some(g => rule.sets.includes(g.set))) ||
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
      // Give selected study sets equal turns, regardless of their library sizes.
      const buckets = new Map(), draw = [];
      for (const item of pool) {
        const name = rule.sets?.length
          ? item.row.groups.find(g => rule.sets.includes(g.set)).set
          : "";
        if (!buckets.has(name)) buckets.set(name, []);
        buckets.get(name).push(item);
      }
      let turn = [];
      while (buckets.size && draw.length < rule.count) {
        if (!turn.length) turn = [...buckets.keys()];
        const index = randomInt(turn.length), name = turn[index];
        const bucket = buckets.get(name), j = randomInt(bucket.length);
        const { row, id } = bucket[j];
        bucket[j] = bucket[bucket.length - 1];
        bucket.pop();
        if (!bucket.length) {
          buckets.delete(name);
          turn.splice(index, 1);
        }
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
        if (bucket.length) turn.splice(index, 1);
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
module.exports = { weekly, keys, venueKey };
