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
  function image(key) {
    if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Invalid picture reference");
    return path.join(media, key);
  }
  function put(data) {
    if (
      typeof data !== "string" ||
      !/^data:image\/(jpeg|png|webp);base64,/.test(data)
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
      !data.cards.length ||
      !data.cards.every(
        (c) => typeof c.a === "string" && typeof c.q === "string",
      )
    )
      throw Error("Invalid draft");
    return data;
  }
  function load(id, previous = false) {
    const data = read(id, previous);
    for (const card of data.cards)
      for (const field of ["src", "original"])
        if (card[field])
          card[field] = fs.readFileSync(image(card[field]), "utf8");
    return data;
  }
  function save(data) {
    const f = file(data.id);
    if (!Array.isArray(data.cards) || !data.cards.length)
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
            count: d.cards.length,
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
  return { save, load, list, put };
}
module.exports = store;
