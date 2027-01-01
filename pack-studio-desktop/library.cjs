const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  zlib = require("node:zlib");
const yauzl = require("yauzl"),
  { Zip, ZipPassThrough, ZipDeflate } = require("fflate");
const B = require("./book.js");
const mime = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
const idRe = /^[0-9a-f-]{36}$/;
function bytes(fd, start, size) {
  const buf = Buffer.alloc(size);
  for (let n = 0; n < size;) {
    const got = fs.readSync(fd, buf, n, size - n, start + n);
    if (!got) throw Error("Incomplete pack data");
    n += got;
  }
  return buf;
}
function write(fd, data) {
  for (let n = 0; n < data.length;)
    n += fs.writeSync(fd, data, n, data.length - n);
}
function libraries(root) {
  const dir = path.join(root, "libraries");
  fs.mkdirSync(dir, { recursive: true });
  const base = (id) => {
    if (!idRe.test(id)) throw Error("Invalid library reference");
    return path.join(dir, id);
  };
  const indices = new Map();
  function index(id) {
    if (!indices.has(id))
      indices.set(id, JSON.parse(fs.readFileSync(base(id) + ".json", "utf8")));
    return indices.get(id);
  }
  function picture(url, openFd) {
    const m =
      /^qrmedia:\/\/([0-9a-f-]{36})\/([0-9a-f]{64}\.(jpg|png|webp|gif))$/.exec(
        url,
      );
    if (!m) throw Error("Invalid library picture");
    const [, id, key, ext] = m;
    const [offset, length] = index(id)[key];
    const fd = openFd ?? fs.openSync(base(id) + ".bin", "r");
    try {
      return { data: bytes(fd, offset, length), type: mime[ext], key };
    } finally {
      if (openFd === undefined) fs.closeSync(fd);
    }
  }
  async function ingest(file) {
    if (!/\.quizpack$/i.test(file) || fs.statSync(file).size > 2 ** 31)
      throw Error("Choose a complete .quizpack under 2 GB.");
    const zip = await yauzl.openPromise(file, { autoClose: false });
    const id = crypto.randomUUID(),
      prefix = base(id),
      entries = new Map(),
      refs = new Map(),
      idx = {};
    let input, out;
    try {
      if (zip.entryCount > 20000) throw Error("Too many archive entries.");
      input = fs.openSync(file, "r");
      let total = 0;
      for await (const e of zip.eachEntry()) {
        total += e.uncompressedSize;
        if (
          total > 4 * 2 ** 30 ||
          e.uncompressedSize > 64 * 2 ** 20 ||
          e.compressedSize > 64 * 2 ** 20 ||
          entries.has(e.fileName) ||
          ![0, 8].includes(e.compressionMethod) ||
          e.isEncrypted()
        )
          throw Error("Unsupported archive structure.");
        entries.set(e.fileName, e);
      }
      function get(name) {
        const e = entries.get(name);
        if (!e) throw Error("Missing " + name);
        const h = bytes(input, e.relativeOffsetOfLocalHeader, 30);
        if (h.readUInt32LE(0) !== 0x04034b50)
          throw Error("Invalid archive header");
        const start =
          e.relativeOffsetOfLocalHeader +
          30 +
          h.readUInt16LE(26) +
          h.readUInt16LE(28);
        const raw = bytes(input, start, e.compressedSize);
        const data =
          e.compressionMethod === 8
            ? zlib.inflateRawSync(raw, {
                maxOutputLength: e.uncompressedSize + 1,
              })
            : raw;
        if (data.length !== e.uncompressedSize || zlib.crc32(data) !== e.crc32)
          throw Error("Damaged archive entry " + name);
        return data;
      }
      const m = JSON.parse(get("manifest.json")),
        lists = entries.has("lists.json") ? JSON.parse(get("lists.json")) : [],
        onlyLists = !entries.has("drills.json"),
        d = onlyLists
          ? {
              version: 6,
              categories: [
                {
                  id: "general",
                  title: "General",
                  color: "#176451",
                  icon: "🧠",
                },
              ],
              topics: [{ ...B.create().topic, title: m.title }],
              sets: [],
              cards: [],
            }
          : JSON.parse(get("drills.json"));
      if (
        !Array.isArray(lists) ||
        lists.some(
          (l) =>
            !l.id ||
            !Array.isArray(l.entries) ||
            !Array.isArray(l.columns) ||
            !l.columns.length ||
            l.entries.some(
              (e) =>
                !Array.isArray(e.values) ||
                e.values.length !== l.columns.length,
            ),
        )
      )
        throw Error("Invalid study lists.");
      if (d.version !== 6 || entries.has("quiz_life.json"))
        throw Error(
          "Select a version 6 study library without Quiz Life history.",
        );
      if (
        m.kind !== "quizready-content-pack" ||
        m.formatVersion !== 1 ||
        m.baseRevision ||
        !m.packId ||
        !Number.isSafeInteger(m.revision) ||
        (onlyLists
          ? !lists.length
          : !d.sets?.length || !d.topics?.length || !d.cards?.length)
      )
        throw Error(
          "Open a complete library with study cards, not an incremental update.",
        );
      if (onlyLists)
        d.sets.push({
          ...B.round(m.title || "Study set"),
          topicId: d.topics[0].id,
        });
      const book = B.create();
      book.library = id;
      book.lists = lists;
      book.pack = { id: m.packId, title: m.title, version: m.revision };
      book.categories = d.categories;
      book.topics = d.topics;
      book.topic = d.topics[0];
      book.collections = d.collections || [];
      book.schema = d.version;
      book.sets = d.sets.map((s) => ({ ...s, multi: false }));
      out = fs.openSync(prefix + ".bin", "wx");
      let offset = 0;
      for (const [name, desc] of Object.entries(m.media || {})) {
        const ext = Object.keys(mime).find((x) => mime[x] === desc.mimeType);
        if (!ext || !name.startsWith("media/"))
          throw Error("Unsupported library media " + name);
        const data = get(name),
          digest = hash(data);
        if (digest !== (desc.sha256 || desc.hash))
          throw Error("Damaged image " + name);
        const key = digest + "." + ext;
        if (!idx[key]) {
          idx[key] = [offset, data.length];
          write(out, data);
          offset += data.length;
        }
        refs.set(name, "qrmedia://" + id + "/" + key);
      }
      fs.writeFileSync(prefix + ".json", JSON.stringify(idx));
      function src(name) {
        if (name && !refs.has(name)) throw Error("Missing picture " + name);
        return refs.get(name);
      }
      for (const l of lists)
        for (const e of l.entries)
          if (e.imgReveal) e.imgReveal = src(e.imgReveal);
      const cards = d.cards.map(
        ({
          id,
          question: q,
          answer: a,
          img,
          imgReveal,
          hint,
          accept,
          trapAnswers,
          tags,
          explanation,
          credit,
          imageCredit,
          ...extra
        }) => {
          const aliases = accept
            ?.split("|")
            .map((x) => x.trim())
            .filter((x) => x !== a.trim())
            .join(" | ");
          return {
            id,
            q,
            a,
            src: src(img),
            original: src(imgReveal),
            hint,
            aliases,
            match: { a, aliases, accept },
            extra,
            trapAnswers,
            tags: tags?.join(", "),
            originalTags: tags,
            explanation,
          };
        },
      );
      const ids = new Set(cards.map((c) => c.id));
      if (
        ids.size !== cards.length ||
        book.sets.some(
          (s) =>
            !book.topics.some((t) => t.id === s.topicId) ||
            s.cardIds.some((k) => !ids.has(k)),
        )
      )
        throw Error("Broken library membership");
      return { book, cards, title: m.title || m.packId, creator: "Me" };
    } catch (e) {
      for (const ext of [".bin", ".json", ".lists"]) {
        if (ext === ".bin" && out !== undefined) {
          fs.closeSync(out);
          out = undefined;
        }
        fs.rmSync(prefix + ext, { force: true });
      }
      throw e;
    } finally {
      zip.close();
      if (input !== undefined) fs.closeSync(input);
      if (out !== undefined) fs.closeSync(out);
    }
  }
  function exportFile(dest, doc) {
    const { library, manifest, drills, added } = doc;
    const prefix = base(library),
      temp = dest + "." + crypto.randomUUID() + ".tmp";
    const input = fs.existsSync(prefix + ".bin")
      ? fs.openSync(prefix + ".bin", "r")
      : undefined;
    let output;
    try {
      output = fs.openSync(temp, "wx");
      let finished = false;
      const zip = new Zip((err, chunk, last) => {
        if (err) throw err;
        write(output, chunk);
        if (last) finished = true;
      });
      function add(name, buf, compress = true) {
        const entry = compress
          ? new ZipDeflate(name)
          : new ZipPassThrough(name);
        zip.add(entry);
        entry.push(buf, true);
      }
      manifest.media = {};
      function include(url) {
        if (!url) return;
        let key, type, data;
        if (url.startsWith("qrmedia://")) {
          key = url.split("/").pop();
          if (manifest.media["media/" + key]) return "media/" + key;
          ({ data, type } = picture(
            url,
            url.startsWith("qrmedia://" + library + "/") ? input : undefined,
          ));
        } else {
          const src = added[url];
          if (!src) throw Error("Missing new picture");
          const ext = url.split(".").pop();
          type = mime[ext];
          if (!type) throw Error("Invalid image type");
          data = Buffer.from(src, "base64");
          key = hash(data) + "." + ext;
        }
        const ref = "media/" + key;
        if (!manifest.media[ref]) {
          manifest.media[ref] = { sha256: key.split(".")[0], mimeType: type };
          add(ref, data, false);
        }
        return ref;
      }
      for (const c of drills.cards) {
        c.img = include(c.img);
        c.imgReveal = include(c.imgReveal);
      }
      if (drills.cards.length)
        add("drills.json", Buffer.from(JSON.stringify(drills)));
      if (doc.lists?.length) {
        for (const l of doc.lists)
          for (const e of l.entries)
            if (e.imgReveal) e.imgReveal = include(e.imgReveal);
        add("lists.json", Buffer.from(JSON.stringify(doc.lists)));
      } else if (!drills.cards.length)
        throw Error("Add a list or study card first.");
      add("manifest.json", Buffer.from(JSON.stringify(manifest)));
      zip.end();
      if (!finished) throw Error("Incomplete export");
      fs.fsyncSync(output);
      fs.closeSync(output);
      output = undefined;
      fs.renameSync(temp, dest);
    } finally {
      if (input !== undefined) fs.closeSync(input);
      if (output !== undefined) fs.closeSync(output);
      fs.rmSync(temp, { force: true });
    }
  }
  return { ingest, picture, exportFile };
}
module.exports = libraries;
