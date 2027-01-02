const Night = (() => {
  const uid = () => crypto.randomUUID();
  const themes = {
    pub: {
      name: "Last orders",
      bg: "0B302B",
      fg: "FFF8E8",
      accent: "FFC85C",
      font: "Georgia",
    },
    violet: {
      name: "Midnight",
      bg: "1E163D",
      fg: "FFFFFF",
      accent: "75F7DB",
      font: "Arial",
    },
    day: {
      name: "Daylight",
      bg: "FCF6E9",
      fg: "162849",
      accent: "A53518",
      font: "Georgia",
    },
    black: {
      name: "High contrast",
      bg: "000000",
      fg: "FFFFFF",
      accent: "FFE636",
      font: "Arial",
    },
  };
  const round = (name, info = "") => ({ name, info, questions: [] });
  function create(title = "Pub quiz", preset = "blank") {
    const rounds =
      preset === "classic"
        ? [
            round("General knowledge", "One point per correct answer."),
            round("Picture round", "Write the name of each person or place."),
            round("Music"),
            round("Connections", "What links the answers?"),
          ]
        : preset === "quick"
          ? [round("Warm-up"), round("Pictures"), round("Final round")]
          : [round("Round 1")];
    if (preset === "classic") rounds[1].pause = true;
    return {
      id: uid(),
      title,
      created: Date.now(),
      revision: 0,
      theme: "pub",
      answers: "round",
      rounds,
    };
  }
  const total = (n) => n.rounds.reduce((sum, r) => sum + r.questions.length, 0);
  const clean = (s) => typeof s === "string" && s.trim().length > 0;
  function validAccept(spec) {
    return spec.split("|").every((v) => {
      const s = v.trim(),
        prefix = /^(ordered|any\s+(\d+))\s*:\s*/i.exec(s);
      const body = s.slice(prefix?.[0].length || 0),
        target = prefix?.[2] ?? "1";
      const parts = /\s\+\s/.test(body)
        ? body.split(/\s\+\s/)
        : body.split(/\+(?!$)/);
      return (
        !target.startsWith("0") &&
        Number(target) <= parts.length &&
        parts.every((x, i) => x.trim() && (!i || !x.trim().startsWith("+")))
      );
    });
  }
  function validate(n) {
    if (!clean(n.title) || !n.rounds.length)
      throw Error("Name the night and add a round.");
    const names = new Set();
    for (const [i, r] of n.rounds.entries()) {
      if (!clean(r.name)) throw Error("Name round " + (i + 1) + ".");
      const name = r.name.trim().toLowerCase();
      if (names.has(name))
        throw Error("Give each round a different name. Check " + r.name + ".");
      names.add(name);
      if (!r.questions.length)
        throw Error(
          "Add questions to " + r.name + " or remove the empty round.",
        );
      for (const [j, c] of r.questions.entries()) {
        if (!clean(c.q) || !clean(c.a))
          throw Error("Complete question " + (j + 1) + " in " + r.name + ".");
        if (r.layout === "choices" && !choices(c).length)
          throw Error(
            "Add three distinct wrong answers to question " +
              (j + 1) +
              " in " +
              r.name +
              ".",
          );
        if (c.accept && !validAccept(c.accept))
          throw Error(
            "Check accepted answers for question " +
              (j + 1) +
              " in " +
              r.name +
              ".",
          );
      }
    }
  }
  function points(r) {
    return r.questions.length * (r.points || 1);
  }
  function choices(c) {
    const options = [c.a, ...(c.trapAnswers || [])];
    if (
      options.length !== 4 ||
      !options.every(clean) ||
      new Set(options.map((x) => x.trim().toLowerCase())).size !== 4
    )
      return [];
    // Match the co-host's answer key even after importing as a fresh project.
    const seed = [...(c.q.trim() + "\n" + c.a.trim())].reduce(
      (s, x) => (Math.imul(s, 31) + x.codePointAt(0)) >>> 0,
      0,
    );
    options.splice(seed % 4, 0, options.shift());
    return options.map((v, i) => "ABCD"[i] + ". " + v);
  }
  function answerLabel(r, c) {
    if (r.layout !== "choices") return c.a;
    const option = choices(c).find((v) => v.slice(3) === c.a);
    if (!option)
      throw Error("Add three distinct wrong answers in " + r.name + ".");
    return option;
  }
  function preset(n) {
    return {
      kind: "quizready-night-template",
      version: 1,
      title: n.title,
      theme: n.theme,
      paper: n.paper,
      stock: n.stock,
      subtitle: n.subtitle,
      closing: n.closing,
      answers: n.answers,
      background: n.background,
      rounds: n.rounds.map(
        ({
          name,
          info,
          pause,
          breakText,
          background,
          points,
          layout,
          recipe,
          questions,
        }) => ({
          recipe: recipe || { count: questions.length || 10 },
          name,
          info,
          pause,
          breakText,
          background,
          points,
          layout,
        }),
      ),
    };
  }
  function fromPreset(doc) {
    if (
      doc?.kind !== "quizready-night-template" ||
      doc.version !== 1 ||
      !Array.isArray(doc.rounds) ||
      !doc.rounds.length
    )
      throw Error("Choose a QuizReady night template.");
    const text = (v) => (typeof v === "string" ? v : "");
    const image = (v) =>
      /^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/=]+$/.test(v)
        ? v
        : undefined;
    const n = create(text(doc.title) || "Pub quiz");
    n.paper = doc.paper === "round" ? "round" : "compact";
    n.stock = doc.stock === "Letter" ? "Letter" : "A4";
    n.theme = Object.hasOwn(themes, doc.theme) ? doc.theme : "pub";
    n.background = image(doc.background);
    n.subtitle = text(doc.subtitle);
    n.closing = text(doc.closing);
    if (["none", "round", "end"].includes(doc.answers)) n.answers = doc.answers;
    n.rounds = doc.rounds.map((r, i) => ({
      ...round(text(r.name) || "Round " + (i + 1), text(r.info)),
      recipe: {
        count: Number.isInteger(r.recipe?.count) ? r.recipe.count : 10,
        pack: text(r.recipe?.pack),
        term: text(r.recipe?.term),
        sets: Array.isArray(r.recipe?.sets) ? r.recipe.sets.filter(clean) : [],
        kind: text(r.recipe?.kind),
      },
      pause: !!r.pause,
      breakText: text(r.breakText),
      background: image(r.background),
      points: [1, 2, 3, 4, 5].includes(r.points) ? r.points : 1,
      layout: ["grid", "choices"].includes(r.layout) ? r.layout : "single",
    }));
    return n;
  }
  function slides(n) {
    const out = [
      {
        type: "title",
        title: n.title,
        label: "Quiz night",
        sub: n.subtitle || "",
        bg: n.background,
      },
    ];
    const later = [];
    for (const [i, r] of n.rounds.entries()) {
      const label = "Round " + (i + 1),
        bg = r.background || n.background,
        context = { bg, round: r.name, number: i + 1 };
      out.push({
        ...context,
        type: "intro",
        label,
        title: r.name,
        sub: [
          r.questions.length +
            (r.questions.length === 1 ? " question" : " questions"),
          r.points > 1 ? r.points + " points each" : "",
          r.info,
        ]
          .filter(Boolean)
          .join("   ·   "),
      });
      const answers = [
        {
          ...context,
          type: "mark",
          label: label + "   /   Answers",
          title: r.name,
          sub: "",
        },
      ];
      for (const [j, c] of r.questions.entries()) {
        const base = {
          ...context,
          label: label === r.name ? label : label + "   /   " + r.name,
          ordinal: j + 1 + " / " + r.questions.length,
        };
        const prompt = {
          ...base,
          type: "question",
          title: c.q,
          picture: c.src,
          sub: c.listPrompt !== c.q ? c.listPrompt : "",
        };
        if (r.layout === "grid") {
          if (j % 4 === 0) {
            const group = r.questions.slice(j, j + 4);
            if (group.some((x) => !x.src))
              throw Error(
                "Add a picture to each question in " +
                  r.name +
                  " or choose individual slides.",
              );
            out.push({
              ...base,
              type: "grid",
              start: j + 1,
              ordinal: j + 1 + "–" + (j + group.length),
              photos: group.map((x) => x.src),
              title: r.name,
            });
          }
        } else {
          const options = r.layout === "choices" ? choices(c) : null;
          if (options && !options.length)
            throw Error(
              "Add three distinct wrong answers to question " +
                (j + 1) +
                " in " +
                r.name +
                ".",
            );
          if (options) prompt.sub = options.join("\n");
          out.push(prompt);
        }
        // Replay each card individually, even when the live round used a grid.
        answers.push(prompt, {
          ...base,
          type: "answer",
          title: answerLabel(r, c),
          sub: c.q,
          picture: c.original || c.src,
        });
      }
      if (n.answers === "round") out.push(...answers);
      if (n.answers === "end") later.push(...answers);
      if (r.pause)
        out.push({
          ...context,
          type: "break",
          label: "After " + label.toLowerCase(),
          title: "Time for a break",
          sub: r.breakText || "Hand in your answers.",
        });
    }
    if (later.length) out.push(...later);
    out.push({
      type: "end",
      label: n.title,
      title: n.closing || "Thanks for playing!",
      sub: "",
      bg: n.background,
    });
    return out;
  }
  function cell(x) {
    let v = String(x ?? "");
    if (/^\s*[=+\-@\t\r]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  }
  function csv(rows) {
    return (
      "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n"
    );
  }
  function questionCSV(n) {
    return csv([
      [
        "Round",
        "Question",
        "Answer",
        "Accept",
        "Hint",
        "Explanation",
        "Tags",
        "Wrong1",
        "Wrong2",
        "Wrong3",
      ],
      ...n.rounds.flatMap((r) =>
        r.questions.map((c) => [
          r.name,
          c.q,
          c.a,
          c.accept,
          c.hint,
          c.explanation,
          c.tags?.join(", "),
          ...[0, 1, 2].map((j) => c.trapAnswers?.[j]),
        ]),
      ),
    ]);
  }
  function fromTable(rows) {
    const [head, ...body] = rows,
      keys = head.map((k) => k.toLowerCase().trim()),
      rounds = new Map();
    for (const row of body) {
      const value = (...names) =>
        row[keys.findIndex((k) => names.includes(k))]?.trim() || "";
      const name = value("round") || "Round 1";
      if (!rounds.has(name)) rounds.set(name, round(name));
      const q = value("question", "front", "q"),
        a = value("answer", "back", "a");
      if (!q || !a)
        throw Error(
          "Use a header row with Question and Answer, then complete every row.",
        );
      rounds.get(name).questions.push({
        id: uid(),
        q,
        a,
        hint: value("hint"),
        explanation: value("explanation"),
        accept: value("accept"),
        tags: value("tags")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        trapAnswers: [1, 2, 3].map((i) => value("wrong" + i)).filter(Boolean),
      });
    }
    if (!rounds.size) throw Error("The table has no questions.");
    return [...rounds.values()];
  }
  const esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  function paper(n, key) {
    if (!key)
      return (
        typeof module === "undefined" ? TeamPaper : require("./paper.js")
      ).html(n);
    const title = esc(n.title) + " · Host key";
    const sections = n.rounds
      .map(
        (r, i) =>
          "<section><h2>" +
          (i + 1) +
          ". " +
          esc(r.name) +
          "</h2><p>" +
          esc(r.info) +
          "</p><ol>" +
          r.questions
            .map(
              (c) =>
                "<li>" +
                esc(c.q) +
                "<strong>" +
                esc(answerLabel(r, c)) +
                "</strong>" +
                (c.accept && c.accept !== c.a
                  ? "<small>" + esc(c.accept) + "</small>"
                  : "") +
                "</li>",
            )
            .join("") +
          "</ol><p>Score __________ / " +
          points(r) +
          "</p></section>",
      )
      .join("");
    return (
      '<!doctype html><html lang="en"><meta charset="utf-8"><title>' +
      title +
      '</title><style>body{font:16px/1.5 Arial;color:#183733;max-width:760px;margin:32px auto;padding:0 16px}li{padding:.6em;border-bottom:1px solid #9aa;break-inside:avoid}h2{margin-bottom:0}h2,p{break-after:avoid}strong,small{display:block}button{float:right;padding:10px}section{break-inside:avoid}@media print{button{display:none}body{margin:0;font-size:11pt}}</style><button onclick="print()">Print / Save PDF</button><h1>' +
      title +
      "</h1>" +
      sections +
      "</html>"
    );
  }
  async function playable(n, read) {
    validate(n);
    if (total(n) > 200)
      throw Error(
        "QuizReady accepts up to 200 questions. Split this night or export PowerPoint.",
      );
    const media = {},
      seen = new Map(),
      questions = [];
    async function image(src) {
      if (!src) return;
      if (seen.has(src)) return seen.get(src);
      const url = await read(src),
        match = /^data:image\/(jpeg|png|webp|gif);base64,([a-z0-9+/=]+)$/i.exec(
          url,
        );
      if (!match || match[2].length > 13981016)
        throw Error("Use a JPEG, PNG, WebP or GIF up to 10 MB.");
      const path = "media/" + uid() + "." + match[1].replace("jpeg", "jpg");
      seen.set(src, path);
      media[path] = match[2];
      return path;
    }
    for (const r of n.rounds)
      for (const c of r.questions) {
        const {
          id,
          q,
          a,
          hint,
          accept,
          explanation,
          packId,
          cid,
          listPrompt,
          tags,
          trapAnswers,
        } = c;
        questions.push({
          qid: id,
          q: q.trim(),
          a: a.trim(),
          hint,
          accept: accept?.trim() || undefined,
          explanation,
          packId,
          cid,
          listPrompt,
          tags,
          trapAnswers: trapAnswers?.map((s) => s.trim()).filter(Boolean),
          round: r.name.trim(),
          img: await image(c.src),
          imgReveal: await image(c.original),
        });
      }
    return {
      kind: "quizready-playable-quiz",
      version: 1,
      document: {
        id: n.id,
        created: n.created,
        updated: Date.now(),
        title: n.title.trim(),
        revision: n.revision + 1,
        roundNames: n.rounds.map((r) => r.name.trim()),
        timerSec: n.timerSec || 0,
        imported: false,
        questions,
      },
      media,
    };
  }
  async function project(n, read) {
    const doc = preset(n);
    if (!n.rounds.length) throw Error("Add at least one round.");
    doc.kind = "quizready-night-project";
    for (const [i, r] of n.rounds.entries()) {
      const rows = [];
      for (const c of r.questions) {
        const {
          q,
          a,
          explanation,
          accept,
          hint,
          tags,
          trapAnswers,
          listPrompt,
        } = c;
        rows.push({
          q,
          a,
          explanation,
          accept,
          hint,
          tags,
          trapAnswers,
          listPrompt,
          src: c.src ? await read(c.src) : undefined,
          original: c.original ? await read(c.original) : undefined,
        });
      }
      doc.rounds[i].questions = rows;
    }
    return doc;
  }
  function importProject(file) {
    if (file.kind === "quizready-night-template") return fromPreset(file);
    if (file.kind !== "quizready-night-project")
      throw Error("Choose a Studio night project or template.");
    const n = fromPreset({ ...file, kind: "quizready-night-template" });
    for (const [i, r] of file.rounds.entries()) {
      n.rounds[i].questions = r.questions.map((c) => {
        const q = { id: uid() };
        for (const k of [
          "q",
          "a",
          "explanation",
          "accept",
          "hint",
          "listPrompt",
        ])
          q[k] = typeof c[k] === "string" ? c[k] : "";
        for (const k of ["tags", "trapAnswers"])
          if (Array.isArray(c[k]))
            q[k] = c[k].filter((x) => typeof x === "string");
        for (const k of ["src", "original"])
          if (c[k]) {
            if (
              !/^data:image\/(jpeg|gif|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(
                c[k],
              )
            )
              throw Error("Choose a project with embedded pictures.");
            q[k] = c[k];
          }
        return q;
      });
    }
    return n;
  }
  function fromQuiz(file) {
    if (
      file.kind !== "quizready-playable-quiz" ||
      file.version !== 1 ||
      !Array.isArray(file.document?.questions)
    )
      throw Error("Choose a QuizReady .quiz file.");
    const d = file.document,
      n = create(d.title),
      groups = new Map();
    n.timerSec =
      Number.isSafeInteger(d.timerSec) && d.timerSec > 0 ? d.timerSec : 0;
    function image(key) {
      if (!key) return;
      const b = file.media?.[key],
        ext = key.split(".").pop().toLowerCase().replace(/^jpg$/, "jpeg");
      if (
        !["jpeg", "png", "gif", "webp"].includes(ext) ||
        typeof b !== "string" ||
        !/^[a-z0-9+/=]+$/i.test(b)
      )
        throw Error("Missing or unsupported quiz picture.");
      return "data:image/" + ext + ";base64," + b;
    }
    for (const name of d.roundNames || []) groups.set(name, round(name));
    for (const c of d.questions) {
      const name = c.round || "Round 1";
      if (
        !clean(name) ||
        !clean(c.q || c.question) ||
        !clean(c.a || c.answer) ||
        ["tags", "trapAnswers"].some(
          (k) =>
            c[k] &&
            (!Array.isArray(c[k]) || c[k].some((v) => typeof v !== "string")),
        ) ||
        ["hint", "explanation", "listPrompt", "accept"].some(
          (k) => c[k] != null && typeof c[k] !== "string",
        )
      )
        throw Error("Malformed quiz question.");
      if (!groups.has(name)) groups.set(name, round(name));
      const {
        hint,
        explanation,
        accept,
        tags,
        trapAnswers,
        listPrompt,
        cid,
        packId,
      } = c;
      groups.get(name).questions.push({
        id: uid(),
        q: c.q || c.question,
        a: c.a || c.answer,
        hint,
        explanation,
        accept,
        tags,
        trapAnswers,
        listPrompt,
        cid,
        packId,
        src: image(c.img),
        original: image(c.imgReveal),
      });
    }
    n.rounds = [...groups.values()].filter((r) => r.questions.length);
    validate(n);
    return n;
  }
  return {
    round,
    create,
    total,
    points,
    preset,
    fromPreset,
    choices,
    themes,
    slides,
    validate,
    csv,
    questionCSV,
    fromTable,
    paper,
    playable,
    fromQuiz,
    project,
    importProject,
  };
})();
if (typeof module !== "undefined") module.exports = Night;
