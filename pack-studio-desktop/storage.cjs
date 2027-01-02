const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const idPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
function atomic(file, data) {
  const temp = file + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(temp, data, { flag: "wx", flush: true });
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}
function store(root) {
  const media = path.join(root, "pictures");
  fs.mkdirSync(media, { recursive: true });
  const file = (id, previous = false) => {
    if (!idPattern.test(id)) throw Error("Invalid draft ID");
    return path.join(root, id + (previous ? ".previous" : "") + ".json");
  };
  const versions = path.join(root, "versions");
  fs.mkdirSync(versions, { recursive: true });
  function versionFile(id, key) {
    file(id);
    if (!idPattern.test(key)) throw Error("Invalid snapshot");
    return path.join(versions, id + "." + key + ".json");
  }
  function checkpoint(id, label) {
    const data = read(id),
      key = randomUUID();
    atomic(
      versionFile(id, key),
      JSON.stringify({ ...data, note: label, saved: Date.now() }),
    );
    return key;
  }
  function history(id) {
    file(id);
    return fs
      .readdirSync(versions)
      .filter((x) => x.startsWith(id + ".") && x.endsWith(".json"))
      .map((x) => {
        const key = x.split(".")[1];
        const { saved, note, cards, book, total } = JSON.parse(
          fs.readFileSync(versionFile(id, key), "utf8"),
        );
        return {
          key,
          saved,
          note,
          count: total || cards.length,
          revision: book?.pack.version || 0,
        };
      })
      .sort((a, b) => b.saved - a.saved);
  }
  function image(key) {
    if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Invalid picture reference");
    return path.join(media, key);
  }
  function block(data) {
    const key = createHash("sha256").update(data).digest("hex");
    if (!fs.existsSync(image(key))) atomic(image(key), data);
    return key;
  }
  function put(data) {
    if (
      typeof data !== "string" ||
      !/^data:(image\/(jpeg|png|webp|gif)|audio\/(mpeg|mp4|wav|ogg));base64,/.test(
        data,
      )
    )
      throw Error("Invalid picture");
    const key = createHash("sha256").update(data).digest("hex");
    if (!fs.existsSync(image(key))) atomic(image(key), data);
    return key;
  }
  function read(id, previous = false) {
    const data = JSON.parse(fs.readFileSync(file(id, previous), "utf8"));
    if (
      data.id !== id ||
      !Array.isArray(data.cards) ||
      (!data.cards.length && !data.blocks?.length) ||
      !data.cards.every(
        (c) => typeof c.a === "string" && typeof c.q === "string",
      )
    )
      throw Error("Invalid draft");
    return data;
  }
  function load(id, previous = false, compact = false) {
    const data =
      typeof previous === "string"
        ? JSON.parse(fs.readFileSync(versionFile(id, previous), "utf8"))
        : read(id, previous);
    // Studio 1.1 stored the original lists outside its draft snapshots.
    if (
      data.book?.library &&
      !data.book.lists &&
      idPattern.test(data.book.library)
    ) {
      const sidecar = path.join(
        root,
        "libraries",
        data.book.library + ".lists",
      );
      if (fs.existsSync(sidecar)) {
        data.book.lists = JSON.parse(fs.readFileSync(sidecar, "utf8"));
        for (const l of data.book.lists)
          for (const e of l.entries)
            if (e.imgReveal)
              e.imgReveal =
                "qrmedia://" +
                data.book.library +
                "/" +
                e.imgReveal.replace(/^media\//, "");
      }
    }
    if (data.blocks)
      data.cards = data.blocks.flatMap((key) =>
        JSON.parse(fs.readFileSync(image(key), "utf8")),
      );
    if (compact) return data;
    for (const [k, v] of Object.entries(data.book?.assets || {}))
      data.book.assets[k] = fs.readFileSync(image(v), "utf8");
    for (const card of data.cards)
      for (const field of ["src", "original"])
        if (card[field] && !card[field].startsWith("qrmedia://"))
          card[field] = fs.readFileSync(image(card[field]), "utf8");
    return data;
  }
  function save(data) {
    indices.delete(data.id);
    const f = file(data.id);
    if (
      !Array.isArray(data.cards) ||
      (!data.cards.length && !data.blocks?.length)
    )
      throw Error("Empty draft");
    if (fs.existsSync(f)) {
      // Never replace a good recovery copy with a corrupt current file.
      let old;
      try {
        old = read(data.id);
      } catch (e) {
        if (e.code) throw e;
      }
      if (old) atomic(file(data.id, true), JSON.stringify(old));
    }
    atomic(f, JSON.stringify({ ...data, modified: Date.now() }));
  }
  function list() {
    const ids = new Set(
      fs
        .readdirSync(root)
        .filter((n) => n.endsWith(".json"))
        .map((n) => n.split(".")[0])
        .filter((id) => idPattern.test(id)),
    );
    const result = [];
    for (const id of ids)
      for (const previous of [false, true]) {
        try {
          const d = read(id, previous);
          result.push({
            id,
            previous,
            title: d.title,
            count: d.total || d.cards.length,
            categories: d.book?.topics?.map((t) => t.categoryId),
            groups: d.book?.sets.map((s) => [
              d.book?.topics?.find((t) => t.id === s.topicId)?.categoryId ||
                d.book.topic.categoryId,
              s.section,
            ]),
            packId: d.book?.pack.id,
            revision: d.book?.pack.version || 0,
            category: d.book?.topic.categoryId || "other",
            sections: [
              ...new Set(
                d.book?.sets.map((x) => x.section).filter(Boolean) || [],
              ),
            ],
            destinations: d.book?.sets.map(s => ({
              sourceLabel:[s.title,d.book.topics?.find(t=>t.id===s.topicId)?.title,s.section].filter(Boolean).join(' · '),
              id:s.id,
              label:[d.book.topics?.find(t=>t.id===s.topicId)?.title,s.section,s.title].filter(Boolean).join(" / "),
            })),
            rounds: d.book?.sets.length || 1,
            listCount: d.book?.lists?.length || 0,
            archived: !!d.archived,
            creator: d.creator,
            searchText: [
              ...(d.book?.lists || []).flatMap((l) => [
                l.title,
                l.prompt,
                l.topic,
                ...(l.tags || []),
              ]),
              ...(d.book?.topics?.map((t) => t.title) || []),
              ...(d.book?.sets.map((s) => s.title) || []),
              ...d.cards.flatMap((c) => [c.q, c.a, c.tags, c.explanation]),
            ].join(" "),
            modified: d.modified,
          });
        } catch (e) {
          if (e.code !== "ENOENT")
            result.push({ id, previous, error: true, modified: 0 });
        }
      }
    return result.sort(
      (a, b) =>
        b.modified - a.modified || Number(a.previous) - Number(b.previous),
    );
  }
  function archive(id, archived) {
    save({ ...read(id), archived });
  }
  const catalog = require("./catalog.cjs"),
    indices = new Map();
  function indexed(id) {
    if (!indices.has(id)) indices.set(id, catalog.index(load(id, false, true)));
    return indices.get(id);
  }
  function search(ids, opts) {
    return catalog.query(ids.map(indexed), {
      ...opts,
      prior: opts.venue ? venues.used(opts.venue) : undefined,
    });
  }
  // Only send the current set across IPC. Keep full size pictures on disk.
  function browseSet(id,j){
    const {d}=indexed(id), s=d.book?.sets[j];
    if(!s) throw Error("Reopen the source pack to refresh its sets.");
    const topic=d.book.topics?.find(t=>t.id===s.topicId)||d.book.topic;
    const byId=new Map(d.cards.map((c,i)=>[c.id,i]));
    const photo=v=>!v||v.startsWith("qrmedia://")?v:"qrmedia://draft/"+v;
    return {source:id,title:d.title,modified:d.modified,setId:s.id,setName:s.title,section:s.section,
      multi:s.multi,topicId:topic.id,topicName:topic.title||d.title,categoryId:topic.categoryId||"general",
      category:d.book.categories?.find(c=>c.id===topic.categoryId),
      rows:s.cardIds.map(k=>{
        const index=byId.get(k),c=d.cards[index];
        return {key:"c"+index,q:c.q,a:c.a,src:photo(c.src),original:photo(c.original),tags:c.tags};
      })};
  }
  function readRows(id,modified,j,keys,quiz){
    const {d}=indexed(id);
    if(d.modified!==modified)throw Error("This source has changed. Select the set again.");
    return quiz?keys.flatMap(key=>selectQuestions(id,key)):
      selection(keys.map(key=>({draft:id,key,j}))).map(x=>x.card);
  }
  function selectQuestions(id, key) {
    const rows = catalog.questions(indexed(id).d, key);
    for (const row of rows) row.sourceKeys = require("./weekly.cjs").keys(row);
    for (const c of rows)
      for (const k of ["src", "original"])
        if (c[k] && !c[k].startsWith("qrmedia://"))
          c[k] = fs.readFileSync(image(c[k]), "utf8");
    return rows;
  }
  function changes(id) {
    const current = load(id, false, true);
    const revision = current.book?.pack.version;
    if (!revision) return;
    const record = history(id).find(
      (item) =>
        item.revision === revision && /^(Opened|Exported) v\d+/.test(item.note),
    );
    if (!record) return;
    const original = load(id, record.key, true);
    function compare(oldRows = [], newRows = []) {
      const old = new Map(oldRows.map((x) => [x.id, x]));
      let added = 0,
        edited = 0;
      for (const row of newRows) {
        if (!old.has(row.id)) added++;
        else if (JSON.stringify(row) !== JSON.stringify(old.get(row.id)))
          edited++;
        old.delete(row.id);
      }
      return { added, edited, removed: old.size };
    }
    const nonblank = (d) => d.cards.filter((c) => c.q || c.a || c.src);
    return {
      cards: compare(nonblank(original), nonblank(current)),
      lists: compare(original.book.lists, current.book.lists),
      sets: compare(original.book.sets, current.book.sets),
    };
  }
  function selection(items) {
    const out = [];
    for (const { draft, key, j } of items) {
      const d = indexed(draft).d;
      const i = Number(key.slice(1));
      if (key.startsWith("l")) {
        out.push({ list: structuredClone(d.book.lists[i]) });
        continue;
      }
      const card = structuredClone(d.cards[i]);
      if (card.extra?.audio || card.extra?.audioReveal)
        throw Error(
          "Select text and picture cards only. Keep audio in its original pack.",
        );
      for (const k of ["src", "original"])
        if (card[k] && !card[k].startsWith("qrmedia://"))
          card[k] = fs.readFileSync(image(card[k]), "utf8");
      const set = d.book?.sets[j],
        topic =
          d.book?.topics?.find((t) => t.id === set?.topicId) || d.book?.topic;
      out.push({
        card,
        draft,
        setId: set?.id,
        setName: set?.title || d.title,
        section: set?.section,
        topicId: topic?.id,
        topicName: topic?.title || d.title,
        categoryId: topic?.categoryId || "general",
      });
    }
    return out;
  }
  const folder = path.join(root, "nights");
  fs.mkdirSync(folder, { recursive: true });
  function nightPath(id, previous = false) {
    file(id);
    return path.join(folder, id + (previous ? ".bak" : "") + ".json");
  }
  function pictures(doc, fn) {
    for (const o of [doc, ...doc.rounds.flatMap((r) => [r, ...r.questions])])
      for (const k of ["src", "original", "background"])
        if (o[k] && !o[k].startsWith("qrmedia://")) o[k] = fn(o[k]);
    return doc;
  }
  function saveNight(doc) {
    const dst = nightPath(doc.id);
    const json = JSON.stringify(pictures(structuredClone(doc), put));
    if (fs.existsSync(dst)) {
      const old = fs.readFileSync(dst, "utf8");
      try {
        JSON.parse(old);
        atomic(nightPath(doc.id, true), old);
      } catch (e) {
        if (e.code) throw e;
      }
    }
    atomic(dst, json);
  }
  function readNight(id) {
    try {
      return JSON.parse(fs.readFileSync(nightPath(id), "utf8"));
    } catch {
      return JSON.parse(fs.readFileSync(nightPath(id, true), "utf8"));
    }
  }
  function loadNight(id) {
    return pictures(readNight(id), (k) => fs.readFileSync(image(k), "utf8"));
  }
  function nights() {
    return fs
      .readdirSync(folder)
      .filter((n) => n.endsWith(".json") && idPattern.test(n.slice(0, -5)))
      .flatMap((n) => {
        try {
          const { id, title, updated, venue, date, reserved, seriesWeek } = readNight(n.slice(0, -5));
          return [{ id, title, updated, venue, date, reserved, seriesWeek }];
        } catch {
          return [];
        }
      })
      .sort((a, b) => b.updated - a.updated);
  }
  const historyFile = path.join(root, "hosted.json");
  const { used, ...api } = require("./weekly.cjs").weekly({
    indexed,
    selectQuestions,
    readNight,
    reserved: () => nights().filter(n => n.reserved).map(n => readNight(n.id)),
    read: () =>
      fs.existsSync(historyFile)
        ? JSON.parse(fs.readFileSync(historyFile, "utf8"))
        : [],
    write: (entries) => atomic(historyFile, JSON.stringify(entries)),
  });
  const venues = { used };
  const { venueKey } = require("./weekly.cjs");
  function series() {
    const byVenue = new Map();
    for (const night of nights()) {
      const key = venueKey(night.venue);
      if (!key || night.reserved === false) continue;
      const last = byVenue.get(key);
      if (!last || (night.date || "") > (last.date || "") ||
          (night.date === last.date && (night.seriesWeek || 0) > (last.seriesWeek || 0)))
        byVenue.set(key, night);
    }
    return [...byVenue.values()];
  }
  function nextWeek(venue, day) {
    const last = series().find(x => venueKey(x.venue) === venueKey(venue));
    if (!last) throw Error("Save a weekly setup for this venue first.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || (last.date && day <= last.date))
      throw Error("Choose a date after the latest night.");
    const N = require("./night.js"), n = N.fromPreset(N.preset(loadNight(last.id)));
    const ids = list().filter(p => !p.error && !p.archived && !p.previous).map(p => p.id);
    const rules = n.rounds.map(r => ({ ...r.recipe, name: r.name, layout: r.layout }));
    const rows = api.generate(last.venue, rules, ids);
    n.rounds.forEach((r, i) => r.questions = rows[i]);
    n.venue = last.venue;
    n.date = day;
    n.reserved = true;
    n.seriesWeek = (last.seriesWeek || 1) + 1;
    n.title = n.title.replace(/\s*· Week \d+$/, "") + " · Week " + n.seriesWeek;
    N.validate(n);
    n.updated = Date.now();
    saveNight(n);
    return n;
  }
  function releaseNight(id) {
    const n = loadNight(id);
    n.reserved = false;
    saveNight(n);
  }
  function sourceSets(pack) {
    const titles = new Set();
    for (const p of list()) {
      if (p.error || p.archived || p.previous || (pack && pack !== (p.packId || p.id))) continue;
      for (const s of indexed(p.id).d.book?.sets || []) if (s.title) titles.add(s.title);
    }
    return [...titles].sort();
  }
  return {
    ...api,
    unhost(id, venue) {
      const n = readNight(id);
      if (n.reserved && venueKey(n.venue) === venueKey(venue)) releaseNight(id);
      api.unhost(id, venue);
    },
    series,
    nextWeek,
    releaseNight,
    sourceSets,
    browseSet,readRows,
    block,
    save,
    load,
    list,
    put,
    checkpoint,
    history,
    archive,
    search,
    changes,
    selection,
    selectQuestions,
    saveNight,
    loadNight,
    nights,
  };
}
module.exports = store;
module.exports.atomic = atomic;
module.exports.thumbnail = (root, key) => {
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Invalid picture");
  const url = fs.readFileSync(path.join(root, "pictures", key), "utf8");
  const header = /^data:(image\/(?:jpeg|png|webp|gif));base64,/.exec(url);
  if (!header) throw Error("Not a picture");
  return {
    data: Buffer.from(url.slice(header[0].length), "base64"),
    type: header[1],
  };
};
