/* Local worker. No network requests for deck contents or remote media. */
importScripts("vendor/fflate-0.8.3.js", "vendor/sql-wasm-inline-1.15.2.js");
function plain(s) {
  const entities = {
    apos: "'",
    quot: '"',
    nbsp: " ",
    amp: "&",
    lt: "<",
    gt: ">",
  };
  return s
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/\[sound:[^\]]+\]/gi, "")
    .replace(/<br\s*\/?>|<\/(div|li|p)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, n) => {
      if (n[0] !== "#") return entities[n] ?? match;
      const code = n[1] === "x" ? parseInt(n.slice(2), 16) : Number(n.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .trim();
}
function render(template, fields) {
  return template
    .replace(/{{([#^])([^}]+)}}([\s\S]*?){{\/\2}}/g, (_, op, k, body) =>
      Boolean(fields[k]?.trim()) === (op === "#") ? body : "",
    )
    .replace(
      /{{(?:cloze:|text:|type:)?([^}]+)}}/gi,
      (_, key) => fields[key] ?? "",
    );
}
async function convert(file) {
  const MB = 1024 * 1024;
  if (file.size > 150 * MB)
    throw Error("Choose a smaller deck (150 MB maximum).");
  let expanded = 0;
  const entries = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (e) => {
      if (!/^(collection\.anki(2|21|21b)|media|\d+)$/.test(e.name))
        return false;
      expanded += e.originalSize;
      if (expanded > 220 * MB)
        throw Error("Expanded deck exceeds 220 MB. Export fewer cards.");
      return true;
    },
  });
  const collection =
    entries["collection.anki21"] ?? entries["collection.anki2"];
  if (entries["collection.anki21b"] || !collection)
    throw Error(
      "Export from Anki with support for older versions enabled, then try again.",
    );
  const sql = await initSqlJs(),
    db = new sql.Database(collection);
  try {
    db.run("PRAGMA query_only=ON; PRAGMA trusted_schema=OFF");
    const models = JSON.parse(
      db.exec("SELECT models FROM col LIMIT 1")[0].values[0][0] || "{}",
    );
    const refs = new Map(
      Object.entries(
        entries.media ? JSON.parse(fflate.strFromU8(entries.media)) : {},
      ).map(([k, v]) => [v, k]),
    );
    const media = {},
      sets = new Map(),
      id = "anki-" + crypto.randomUUID(),
      title = file.name.replace(/\.apkg$/i, "").replaceAll("_", " ");
    let skipped = 0,
      missing = 0,
      count = 0;
    function asset(html, audio) {
      const matches = [
        ...html.matchAll(
          audio
            ? /\[sound:([^\]]+)\]/gi
            : /<img\b[^>]*?\bsrc\s*=\s*(["'])(.*?)\1/gi,
        ),
      ];
      if (!matches.length) return;
      missing += matches.length - 1;
      const name = plain(matches[0][audio ? 1 : 2]),
        key = refs.get(name),
        bytes = entries[key],
        ext = name.split(".").pop().toLowerCase();
      if (
        !bytes ||
        !bytes.length ||
        bytes.length > 10 * MB ||
        !(audio
          ? ext === "mp3"
          : ["jpg", "jpeg", "png", "gif", "webp"].includes(ext))
      ) {
        missing++;
        return;
      }
      const path = "media/" + key + "." + ext;
      if (!media[path]) {
        let binary = "";
        for (let j = 0; j < bytes.length; j += 8192)
          binary += String.fromCharCode(...bytes.subarray(j, j + 8192));
        media[path] = btoa(binary);
      }
      return path;
    }
    const rows =
      db.exec(
        "SELECT cards.id, cards.ord, notes.mid, notes.flds, notes.tags FROM cards JOIN notes ON cards.nid=notes.id ORDER BY cards.id LIMIT 30001",
      )[0]?.values ?? [];
    if (rows.length > 30000)
      throw Error("Export fewer than 30,001 cards at a time.");
    for (const [cid, ord, mid, data, tags] of rows) {
      const model = models[mid],
        values = data.split("\x1f"),
        fields = Object.create(null);
      model?.flds?.forEach(
        (field, index) => (fields[field.name] = values[index]),
      );
      const tmpl = model?.tmpls?.[model.type === 1 ? 0 : ord];
      let front = tmpl ? render(tmpl.qfmt, fields) : values[0],
        back = tmpl ? render(tmpl.afmt, fields) : values[1] || "";
      if (/{{c\d+::/i.test(front)) {
        const fill = (s, hide) =>
          s.replace(/{{c(\d+)::([\s\S]*?)(?:::(.*?))?}}/gi, (_, n, v, h) =>
            hide && Number(n) === ord + 1 ? "[" + (h || "…") + "]" : v,
          );
        back = fill(back || front, false);
        front = fill(front, true);
      }
      const img = asset(front, false),
        audio = asset(front, true),
        imgReveal = asset(back, false),
        audioReveal = asset(back, true);
      const q =
          plain(front) ||
          (img ? "What is shown here?" : audio ? "What do you hear?" : ""),
        a = plain(back);
      if (!q || !a) {
        skipped++;
        continue;
      }
      const key = mid + "-" + (model?.type === 1 ? 0 : ord);
      if (!sets.has(key))
        sets.set(key, {
          id: id + "-s" + sets.size,
          title: tmpl?.name || "Questions",
          tags: ["anki"],
          cards: [],
        });
      sets
        .get(key)
        .cards.push({
          id: id + "-" + cid,
          q,
          a,
          img,
          audio,
          imgReveal,
          audioReveal,
          tags: tags.trim().split(/\s+/).filter(Boolean),
        });
      count++;
    }
    if (!count) throw Error("No readable cards. Try an Anki text export.");
    const used = new Set(
      [...sets.values()].flatMap((s) =>
        s.cards.flatMap((c) => [c.img, c.audio, c.imgReveal, c.audioReveal]),
      ),
    );
    for (const key in media) if (!used.has(key)) delete media[key];
    const pack = {
      kind: "quizready-study-pack",
      formatVersion: 1,
      pack: {
        id,
        title,
        description: "Converted from a personal Anki deck",
        language: "en",
        tags: ["anki"],
        version: 1,
        minAppVersion: 1,
        updated: new Date().toISOString(),
        author: "Anki import",
        license: "Original deck terms apply.",
      },
      topic: { id: id + "-topic", title, tags: [] },
      sets: [...sets.values()],
      media,
    };
    const blob = new Blob([JSON.stringify(pack)], {
      type: "application/octet-stream",
    });
    return {
      blob,
      title,
      count,
      skipped,
      missing,
      rounds: sets.size,
      assets: Object.keys(media).length,
    };
  } finally {
    db.close();
  }
}
self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await convert(data));
  } catch (e) {
    self.postMessage({ error: e.message || "Unable to read Anki deck." });
  }
};
