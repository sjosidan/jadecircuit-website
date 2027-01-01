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
  function load(id, previous = false) {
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
    for (const [k, v] of Object.entries(data.book?.assets || {}))
      data.book.assets[k] = fs.readFileSync(image(v), "utf8");
    for (const card of data.cards)
      for (const field of ["src", "original"])
        if (card[field] && !card[field].startsWith("qrmedia://"))
          card[field] = fs.readFileSync(image(card[field]), "utf8");
    return data;
  }
  function save(data) {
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
  return { block, save, load, list, put, checkpoint, history, archive };
}
module.exports = store;
module.exports.atomic = atomic;
