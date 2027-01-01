const StudioBook = (() => {
  const uid = () => crypto.randomUUID();
  function create(title = "Study set 1") {
    const id = "studio-" + uid();
    return {
      formatVersion: 1,
      pack: {
        id,
        version: 0,
        description: "",
        language: "en",
        tags: [],
        minAppVersion: 1,
        license: "Personal use",
      },
      topic: {
        id: id + "-topic",
        tags: [],
        categoryId: "general",
        icon: "🧠",
        color: "#176451",
      },
      sets: [round(title)],
      assets: {},
    };
  }
  const round = (title) => ({
    title,
    id: "round-" + uid(),
    tags: [],
    cardIds: [],
    multi: false,
  });
  function fromFile(doc) {
    if (
      doc.kind !== "quizready-study-pack" ||
      ![1, 2].includes(doc.formatVersion) ||
      !doc.sets?.length ||
      !doc.topic?.id ||
      !doc.pack?.id ||
      !Number.isSafeInteger(doc.pack.version) ||
      doc.pack.version < 1 ||
      !doc.pack.title?.trim() ||
      doc.reuse?.length
    )
      throw Error("Choose a complete QuizReady study pack (format 1 or 2).");
    const book = {
      formatVersion: doc.formatVersion,
      pack: { ...doc.pack },
      topic: { ...doc.topic },
      assets: {},
      sets: [],
    };
    const assets = new Map();
    function asset(key) {
      if (!key) return;
      if (assets.has(key)) return assets.get(key);
      const data = doc.media?.[key],
        ext = key.split(".").pop().toLowerCase();
      const mime = new Map([
        ["gif", "image/gif"],
        ["jpg", "image/jpeg"],
        ["jpeg", "image/jpeg"],
        ["webp", "image/webp"],
        ["png", "image/png"],
        ["mp3", "audio/mpeg"],
        ["m4a", "audio/mp4"],
        ["wav", "audio/wav"],
        ["ogg", "audio/ogg"],
      ]).get(ext);
      if (
        !mime ||
        typeof data !== "string" ||
        !data.length ||
        /[^a-z0-9+/=]/i.test(data) ||
        key === "__proto__"
      )
        throw Error("Missing or unsupported media file: " + key);
      const value = "data:" + mime + ";base64," + data;
      assets.set(key, value);
      return value;
    }
    function retain(key) {
      if (key) book.assets[key] = asset(key);
    }
    retain(book.topic.art);
    const raw =
      doc.formatVersion === 2 ? doc.cards : doc.sets.flatMap((s) => s.cards);
    const map = new Map();
    for (const row of raw) {
      const {
        id,
        q,
        a,
        hint,
        accept,
        trapAnswers,
        img,
        imgReveal,
        filename,
        credit,
        imageCredit,
        explanation,
        ...extra
      } = row;
      if (
        typeof id !== "string" ||
        !id ||
        map.has(id) ||
        !q?.trim() ||
        !a?.trim()
      )
        throw Error(
          "Check for missing answers, questions or duplicate card IDs.",
        );
      retain(extra.audio);
      retain(extra.audioReveal);

      const aliases = accept
        ?.split("|")
        .map((x) => x.trim())
        .filter((x) => x !== a.trim())
        .join(" | ");
      const card = {
        id,
        q,
        a,
        hint,
        filename,
        aliases,
        extra,
        explanation,
        tags: row.tags?.join(", "),
        originalTags: row.tags,
        src: asset(img),
        original: asset(imgReveal),
        trapAnswers: trapAnswers?.length ? trapAnswers : undefined,
      };
      if (accept) card.match = { a, aliases, accept };
      map.set(id, card);
    }
    const seen = new Set();
    for (const { cards, cardIds, ...set } of doc.sets) {
      const ids = doc.formatVersion === 2 ? cardIds : cards.map((c) => c.id);
      if (
        !set.title?.trim() ||
        !set.id ||
        book.sets.some((x) => x.id === set.id) ||
        !Array.isArray(ids) ||
        ids.some((id) => !map.has(id))
      )
        throw Error("Invalid study set membership.");
      ids.forEach((id) => seen.add(id));
      book.sets.push({
        ...set,
        cardIds: ids,
        multi:
          ids.length > 0 &&
          ids.every((id) => map.get(id).trapAnswers?.length === 3),
      });
    }
    const loose = [...map.keys()].filter((id) => !seen.has(id));
    if (loose.length)
      book.sets.push({ ...round("Unassigned"), cardIds: loose });
    if (!map.size) throw Error("This pack has no editable cards.");
    return {
      book,
      cards: [...map.values()],
      title: doc.pack.title,
      creator: doc.pack.author || "Me",
    };
  }
  function fork(book, cards) {
    const ids = new Map(),
      remap = (k) => {
        if (!ids.has(k)) ids.set(k, uid());
        return ids.get(k);
      };
    if (book.library) {
      for (const l of book.lists || []) {
        l.id = uid();
        for (const e of l.entries) if (e.id) e.id = uid();
      }
      const topics = new Map(book.topics.map((t) => [t.id, uid()]));
      for (const t of book.topics) t.id = topics.get(t.id);
      for (const s of book.sets) s.topicId = topics.get(s.topicId);
      book.pack.id = "studio-" + uid();
      book.pack.version = 0;
    }
    if (!book.library) {
      book.pack.id = "studio-" + uid();
      book.pack.version = 0;
      book.topic.id = book.pack.id + "-topic";
    }
    for (const set of book.sets) {
      set.id = remap(set.id);
      if (!book.library) set.topicId = book.topic.id;
      set.cardIds = set.cardIds.map(remap);
      for (const filter of set.filters || []) {
        filter.id = remap(filter.id);
        if (filter.cardIds) filter.cardIds = filter.cardIds.map(remap);
      }
    }
    for (const c of cards) {
      c.id = remap(c.id);
      if (c.extra?.homeSetId) c.extra.homeSetId = remap(c.extra.homeSetId);
    }
  }
  function toFile(book, cards, title, creator, version, acceptSpec) {
    if (!title.trim() || !creator.trim())
      throw Error("Enter a title and creator.");
    const media = Object.create(null);
    const pack = {
      ...book.pack,
      title: title.trim(),
      author: creator.trim(),
      version,
      updated: new Date().toISOString(),
    };
    const topic = { ...book.topic, title: pack.title };
    function embed(data) {
      if (!data) return;
      if (book.library && data.startsWith("qrmedia://")) return data;
      const ext = data.slice(11, data.indexOf(";")).replace("jpeg", "jpg");
      const key = "media/" + uid() + "." + ext;
      media[key] = data.split(",")[1];
      return key;
    }
    const rows = new Map();
    for (const c of cards) {
      const accept =
        c.match && c.match.a === c.a && c.match.aliases === c.aliases
          ? c.match.accept
          : acceptSpec(c);
      rows.set(c.id, {
        ...c.extra,
        explanation: c.explanation?.trim() || undefined,
        tags:
          c.originalTags && c.originalTags.join(", ") === c.tags
            ? c.originalTags
            : (c.tags || "")
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
        id: c.id,
        q: c.q,
        a: c.a,
        hint: c.hint?.trim() || undefined,
        filename: c.filename,
        accept,
        trapAnswers: c.trapAnswers?.some((x) => x.trim())
          ? c.trapAnswers.map((x) => x.trim()).filter(Boolean)
          : undefined,
        img: embed(c.src),
        imgReveal: embed(c.original),
      });
    }
    if (book.library) {
      const home = new Map();
      const sets =
        !cards.length && book.lists?.length
          ? []
          : book.sets.map(({ multi, ...s }) => {
              if (!s.cardIds.length || !s.title.trim())
                throw Error("Complete " + s.title);
              const members = new Set(s.cardIds);
              for (const k of members) {
                if (!rows.has(k)) throw Error("Missing study card");
                if (!home.has(k) || rows.get(k).homeSetId === s.id)
                  home.set(k, s.id);
              }
              const filters = s.filters?.map((f) => ({
                ...f,
                cardIds: f.cardIds?.filter((k) => members.has(k)),
              }));
              return { ...s, filters, section: s.section?.trim() || undefined };
            });
      const cardsOut = [...rows.values()].map(
        ({ q, a, filename, ...data }) => ({
          ...data,
          question: q,
          answer: a,
          homeSetId: home.get(data.id) || data.homeSetId,
        }),
      );
      return {
        library: book.library,
        lists: structuredClone(book.lists || []),
        manifest: {
          kind: "quizready-content-pack",
          formatVersion: 1,
          packId: pack.id,
          revision: version,
          title: pack.title,
        },
        drills: {
          version: book.schema,
          categories: book.categories,
          topics: book.topics,
          collections: book.collections,
          sets,
          cards: cardsOut,
        },
        added: media,
      };
    }
    const v2 = book.formatVersion === 2;
    const sets = book.sets.map(({ multi, cardIds, ...set }) => {
      if (
        !set.title.trim() ||
        !cardIds.length ||
        cardIds.some((id) => !rows.has(id))
      )
        throw Error("Check set " + set.title + " for missing cards.");
      return {
        ...set,
        section: set.section?.trim() || undefined,
        topicId: topic.id,
        ...(v2 ? { cardIds } : { cards: cardIds.map((id) => rows.get(id)) }),
      };
    });
    const used = new Set([
      topic.art,
      ...cards.flatMap((c) => [c.extra?.audio, c.extra?.audioReveal]),
    ]);
    for (const [key, data] of Object.entries(book.assets))
      if (used.has(key)) media[key] = data.split(",")[1];
    return {
      kind: "quizready-study-pack",
      formatVersion: book.formatVersion,
      pack,
      topic,
      sets,
      media,
      ...(v2 ? { cards: [...rows.values()] } : {}),
    };
  }
  return { create, round, fromFile, toFile, fork };
})();
if (typeof module !== "undefined") module.exports = StudioBook;
