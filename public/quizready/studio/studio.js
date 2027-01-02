"use strict";
const $ = (id) => document.getElementById(id),
  blank = () => ({ q: "", a: "" });
let cards = structuredClone(example),
  i = 0,
  demo = true,
  dirty = false,
  reveal = false,
  replacing = false,
  masking = false;
const current = () => cards[i],
  valid = (c) =>
    c.q.trim() &&
    c.a.trim() &&
    (validAliases(c) ||
      (c.match && c.match.a === c.a && c.match.aliases === c.aliases)) &&
    (!$("multi").checked || fourReady(c)),
  pad = (n) => String(n).padStart(2, "0");
function change() {
  dirty = true;
  $("mode").textContent = "LOCAL DRAFT · EXPORT TO KEEP";
  window.dispatchEvent(new Event("draftchange"));
}
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
function reset(data, title) {
  if (
    !window.dispatchEvent(new Event("beforedraftreset", { cancelable: true }))
  )
    return false;
  if (dirty && !confirm("Discard unsaved edits and open another pack?"))
    return false;
  window.dispatchEvent(new Event("draftreset"));
  cards = data;
  $("multi").checked = cards.some((c) => c.trapAnswers?.length);
  i = 0;
  demo = false;
  $("title").value = title;
  change();
  render();
  return true;
}
function preview() {
  const c = current();
  $("prompt").textContent = c.q || "Add a prompt";
  $("answer").textContent = reveal
    ? [c.a, c.explanation, c.extra?.notes].filter(Boolean).join("\n\n")
    : c.hint
      ? "Hint · " + c.hint
      : "";
  $("flip").textContent = reveal ? "Hide answer" : "Reveal answer";
  $("count").textContent = i + 1 + " / " + cards.length;
  const picture = reveal && c.original ? c.original : c.src;
  $("thumb").hidden = !picture;
  if (picture) $("thumb").src = picture;
  window.dispatchEvent(new Event("studyPreview"));
  showChoices($("thumb").parentElement);
  if ($("player").open) {
    const clone = $("thumb").parentElement.cloneNode(true);
    clone.querySelector("#flip").onclick = flip;
    showChoices(clone);
    clone.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
    $("stage").replaceChildren(clone);
    $("advance").textContent = i === cards.length - 1 ? "Finish" : "Next →";
  }
}
function flip() {
  picked = null;
  reveal = !reveal;
  preview();
}
function check() {
  let n = cards.filter(valid).length;
  $("number").textContent = cards.length;
  $("ready").textContent = n + " / " + cards.length;
  $("bar").value = n / cards.length;
  $("status").textContent = !$("title").value.trim()
    ? "Add a pack title."
    : n === cards.length
      ? cards.some((c) => c.photoMissing)
        ? "Missing pictures marked ⚠. Add them or export those cards as text."
        : "All cards in this set are ready."
      : "Complete card " +
        (cards.findIndex((c) => !valid(c)) + 1) +
        (!validAliases(cards.find((c) => !valid(c)))
          ? " without + or reserved matching directives in alternate answers."
          : $("multi").checked
            ? " with four distinct choices. Add missing options or switch off four choices."
            : " before exporting.");
}
function render() {
  renderChoices();
  reveal = false;
  setMask(false);
  const c = current();
  for (const k of ["q", "a", "hint", "aliases", "explanation", "tags"])
    $(k).value = c[k] || "";
  $("image").crossOrigin = "anonymous";
  $("image").hidden = !c.src;
  if (c.src) $("image").src = c.src;
  $("replace").textContent = c.src ? "Replace photo" : "Choose photo";
  $("remove").hidden = $("mask").hidden = !c.src;
  $("undo").hidden = !c.original;
  $("index").textContent = "CARD " + pad(i + 1);
  $("prev").disabled = i === 0;
  $("next").disabled = i === cards.length - 1;
  $("continue").textContent =
    i === cards.length - 1 ? "Study set →" : "Next card →";
  if (!window.packDesktop) renderList();
  preview();
  check();
  window.dispatchEvent(new Event("editorrender"));
}
function renderList() {
  const existing = $("list").children;
  const reuse =
    existing.length === cards.length &&
    cards.every(
      (card, j) =>
        existing[j].cardRef === card && existing[j].photoRef === card.src,
    );
  if (reuse) {
    $("list").querySelector(".selected")?.classList.remove("selected");
    existing[i].classList.add("selected");
    cards.forEach((card, j) => {
      const value = (card.photoMissing ? "⚠ " : "") + (card.a || "Add answer");
      if (existing[j].lastChild.textContent !== value)
        existing[j].lastChild.textContent = value;
    });
  } else
    $("list").replaceChildren(
      ...cards.map((x, j) => {
        const el = document.createElement("button");
        el.cardRef = x;
        el.photoRef = x.src;
        el.innerHTML = "<small></small><span></span>";
        el.firstChild.textContent = pad(j + 1);
        el.lastChild.textContent =
          (x.photoMissing ? "⚠ " : "") + (x.a || "Add answer");
        if (x.src) {
          const img = new Image();
          img.loading = "lazy";
          img.decoding = "async";
          img.src = x.src;
          el.lastChild.before(img);
        }
        if (i === j) el.className = "selected";
        el.onclick = () => {
          i = j;
          render();
        };
        return el;
      }),
    );
  const node = $("list").children[i];
  $("list").scrollTop = node.offsetTop - $("list").children[0].offsetTop - 150;
  $("list").scrollLeft =
    node.offsetLeft - $("list").children[0].offsetLeft - 40;
}
for (const k of ["q", "a", "hint", "aliases", "explanation", "tags"])
  $(k).oninput = () => {
    current()[k] = $(k).value;
    reveal = false;
    picked = null;
    change();
    if (!window.packDesktop)
      $("list").children[i].lastChild.textContent =
        (current().photoMissing ? "⚠ " : "") + (current().a || "Add answer");
    preview();
    check();
  };
$("title").oninput = () => {
  change();
  check();
};
$("fresh").onclick = () => {
  if (reset([blank()], "Untitled pack")) $("title").select();
};
$("prev").onclick = () => {
  i--;
  render();
};
$("next").onclick = () => {
  i++;
  render();
};
$("add").onclick = () => {
  cards.push(blank());
  i = cards.length - 1;
  change();
  render();
  $("q").select();
};
$("delete").onclick = () => {
  if (confirm("Remove this card from this set?")) {
    cards.splice(i, 1);
    if (!cards.length) cards.push(blank());
    i = Math.min(i, cards.length - 1);
    change();
    render();
  }
};
$("remove").onclick = () => {
  for (const k of ["src", "original", "filename"]) delete current()[k];
  change();
  render();
};
$("continue").onclick = () =>
  i === cards.length - 1 ? $("play").click() : $("next").click();
$("flip").onclick = flip;
$("play").onclick = () => {
  i = 0;
  $("player").showModal();
  render();
};
$("advance").onclick = () =>
  i === cards.length - 1 ? $("player").close() : $("next").click();
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("open").onclick = () => {
  $("fetchPhotos").checked = false;
  $("importer").showModal();
};
function append(items) {
  if (!items.length) throw Error("No cards found.");
  if (
    window.packDesktop &&
    !demo &&
    cards.length === 1 &&
    !current().a &&
    !current().src && !current().original &&
    (!current().q || current().q === blank().q)
  ) {
    cards = items;
    i = 0;
    if (items.some((c) => c.trapAnswers)) $("multi").checked = true;
    change();
    render();
    return;
  }
  if (
    (demo && !dirty) ||
    (!window.packDesktop &&
      cards.length === 1 &&
      !current().a &&
      !current().src)
  ) {
    const multi = !demo && $("multi").checked;
    const title =
      !demo && $("title").value !== "Untitled pack"
        ? $("title").value
        : items.some((c) => c.src)
          ? "My picture set"
          : "My study pack";
    if (reset(items, title) && multi && !$("multi").checked) {
      $("multi").checked = true;
      fillChoices();
    }
  } else {
    i = cards.length;
    cards.push(...items);
    if (items.some((c) => c.trapAnswers)) $("multi").checked = true;
    change();
    render();
  }
}
const img = $("image"),
  box = document.createElement("i");
$("frame").append(box);
let start;
function setMask(on) {
  masking = on;
  start = null;
  box.hidden = true;
  $("frame").classList.toggle("masking", on);
  $("help").hidden = !on;
  $("mask").textContent = on ? "Cancel mask" : "▧ Hide part of photo";
}
$("mask").onclick = () => setMask(!masking);
$("undo").onclick = () => {
  current().src = current().original;
  delete current().original;
  change();
  render();
};
function point(e) {
  const r = img.getBoundingClientRect();
  return [
    Math.max(0, Math.min(r.width, e.clientX - r.left)),
    Math.max(0, Math.min(r.height, e.clientY - r.top)),
  ];
}
img.onpointerdown = (e) => {
  if (masking) {
    e.preventDefault();
    img.setPointerCapture(e.pointerId);
    start = point(e);
  }
};
img.onpointermove = (e) => {
  if (!start) return;
  const [x, y] = point(e);
  box.hidden = false;
  Object.assign(box.style, {
    left: img.offsetLeft + Math.min(x, start[0]) + "px",
    top: img.offsetTop + Math.min(y, start[1]) + "px",
    width: Math.abs(x - start[0]) + "px",
    height: Math.abs(y - start[1]) + "px",
  });
};
img.onpointercancel = () => setMask(false);
img.onpointerup = (e) => {
  if (!start) return;
  img.onpointermove(e);
  if (box.offsetWidth < 4 || box.offsetHeight < 4) {
    setMask(false);
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0);
  ctx.scale(canvas.width / img.width, canvas.height / img.height);
  ctx.fillStyle = "#172932";
  ctx.fillRect(
    box.offsetLeft - img.offsetLeft,
    box.offsetTop - img.offsetTop,
    box.offsetWidth,
    box.offsetHeight,
  );
  current().original ??= current().src;
  current().src = canvas.toDataURL("image/jpeg", 0.9);
  change();
  render();
};
function readTable(text, separator) {
  text = text
    .trim()
    .replace(/^\x60{3}(?:csv|tsv|text)?\s*\n/i, "")
    .replace(/\n\x60{3}\s*$/, "");
  const sep = separator || (text.split(/\r?\n/)[0].includes("\t") ? "\t" : ",");
  const rows = [];
  let row = [],
    s = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let j = 0; j < text.length; j++) {
    const ch = text[j];
    if (ch === '"') {
      if (quoted && text[j + 1] === '"') {
        s += '"';
        j++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === sep || ch === "\n")) {
      row.push(s.trim());
      s = "";
      if (ch === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else s += ch;
  }
  if (quoted) throw Error("Check for unmatched quotes.");
  return rows;
}
async function parse(text) {
  const rows = readTable(text);
  if (!rows.length || rows.some((x) => x.length < 2 || !x[0] || !x[1]))
    throw Error(
      "Check each row has at least two columns and no unmatched quotes.",
    );
  const headers = rows[0].map((x) => x.toLowerCase().replace(/[ _-]/g, ""));
  const header =
    ["question", "q", "front", "filename"].includes(headers[0]) &&
    ["answer", "a", "back", "correctanswer"].includes(headers[1]);
  const first = header ? headers[0] : "";
  if (header) rows.shift();
  if (!rows.length) throw Error("Add at least one row below the header.");
  if (
    window.importGroupedStudyRows &&
    headers.join(",") ===
      "question,answer,accept,hint,explanation,tags,wrong1,wrong2,wrong3,category,topic,section,set"
  ) {
    if (!window.importGroupedStudyRows(rows)) return;
  } else if (first === "filename") {
    const copy = structuredClone(cards);
    for (const [file, a, q, hint] of rows) {
      const matches = copy.filter((c) => c.filename === file);
      if (matches.length !== 1)
        throw Error("Expected one matching photo for " + file);
      Object.assign(matches[0], { a, q: q || matches[0].q, hint });
    }
    cards = copy;
    change();
    render();
  } else {
    const columns = header
      ? headers
      : rows[0].length >= 5
        ? ["question", "answer", "wrong1", "wrong2", "wrong3", "hint"]
        : ["question", "answer", "hint"];
    const extras = columns.slice(2);
    if (
      new Set(extras).size !== extras.length ||
      extras.some(
        (x) =>
          ![
            "hint",
            "wrong1",
            "wrong2",
            "wrong3",
            "accept",
            "imageurl",
            "credit",
            "explanation",
            "tags",
          ].includes(x),
      ) ||
      rows.some((r) => r.length > columns.length)
    )
      throw Error(
        "Use Question, Answer, Wrong1, Wrong2, Wrong3, Hint, Accept, ImageURL, Explanation, Tags. Quote any commas inside a CSV field.",
      );
    const withOptions = extras.some((x) => x.startsWith("wrong"));
    const items = rows.map((r) => ({
      aliases: r[columns.indexOf("accept")],
      explanation: r[columns.indexOf("explanation")],
      tags: r[columns.indexOf("tags")],
      q: r[0],
      a: r[1],
      hint: r[columns.indexOf("hint")],
      trapAnswers:
        withOptions && [1, 2, 3].some((n) => r[columns.indexOf("wrong" + n)])
          ? [1, 2, 3].map((n) => r[columns.indexOf("wrong" + n)] || "")
          : undefined,
    }));
    const urls = rows.map((r) => r[columns.indexOf("imageurl")]);
    const download = $("fetchPhotos").checked && urls.some(Boolean);
    append(items);
    if (!cards.includes(items[0])) return;
    if (download) await downloadPictures(items, urls);
  }
  $("fetchPhotos").checked = false;
  $("importer").close();
  $("paste").value = "";
}
$("apply").onclick = async () => {
  try {
    await parse($("paste").value);
  } catch (e) {
    alert(e.message);
  }
};
$("csv").onclick = () => $("sheet").click();
$("sheet").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (f)
    try {
      $("paste").value = /\.xlsx$/i.test(f.name)
        ? await excelRows(f)
        : await f.text();
    } catch (e) {
      alert(e.message);
    }
};
function pick(single) {
  replacing = single;
  $("picker").multiple = !single;
  $("picker").click();
}
$("files").onclick = $("photos").onclick = () => pick(false);
$("replace").onclick = () => pick(true);
async function pictureData(f) {
  const bitmap = await createImageBitmap(f),
    canvas = document.createElement("canvas"),
    scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.86);
}
async function linkedPhoto(raw, signal) {
  const url = new URL(raw);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) ||
    /\.(localhost|local|internal|lan|home|arpa)$/i.test(url.hostname)
  )
    throw Error("Use public HTTPS links.");
  const res = await fetch(url, {
    signal,
    mode: "cors",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  const type = res.headers.get("content-type")?.split(";")[0].toLowerCase();
  const limit = 10 * 1024 * 1024;
  if (
    !res.ok ||
    !["image/jpeg", "image/png", "image/webp"].includes(type) ||
    Number(res.headers.get("content-length")) > limit
  )
    throw Error("Invalid image");
  const reader = res.body.getReader(),
    chunks = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > limit) throw Error("Photo too large");
    chunks.push(value);
  }
  return pictureData(new Blob(chunks, { type }));
}
async function downloadPictures(items, urls) {
  const dialog = $("downloads"),
    stop = $("stopPhotos");
  let active,
    stopped = false,
    done = 0,
    missing = 0;
  const total = urls.filter(Boolean).length;
  stop.textContent = "Stop downloads";
  stop.onclick = () => {
    stopped = true;
    active?.abort();
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    stop.click();
  };
  dialog.showModal();
  for (const [j, url] of urls.entries()) {
    if (!url) continue;
    $("progress").textContent =
      "Downloading picture " + ++done + " of " + total;
    active = new AbortController();
    const timer = setTimeout(() => active.abort(), 12000);
    try {
      if (!stopped) items[j].src = await linkedPhoto(url, active.signal);
    } catch {
      /* Keep the question available for manual repair. */
    } finally {
      clearTimeout(timer);
      active.abort();
    }
    if (!items[j].src) {
      items[j].photoMissing = true;
      missing++;
    }
    window.dispatchEvent(new Event("draftchange"));
  }
  render();
  if (!missing) {
    dialog.close();
    return;
  }
  $("progress").textContent =
    total -
    missing +
    " of " +
    total +
    " pictures added. Questions marked ⚠ need a photo. Check the link, size (10 MB maximum) and host permissions, or use Choose photo.";
  stop.textContent = "Review cards";
  stop.onclick = () => dialog.close();
  dialog.oncancel = null;
}
async function load(files, single) {
  try {
    if (!files.length) return;
    if (files.length === 1 && /\.quizpack$/i.test(files[0].name)) {
      if (single) throw Error("Select an image.");
      await readPack(files[0]);
    } else {
      const items = [];
      for (const f of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(f.type))
          throw Error("Select JPG, PNG or WebP photos.");
        const src = await pictureData(f);
        const a = f.name
          .replace(/\.[^.]+$/, "")
          .replace(/^\d+[-_ ]+/, "")
          .replace(/[_-]+/g, " ")
          .trim();
        items.push({
          ...blank(),
          q: "What is shown here?",
          filename: f.name,
          src,
          a: /^(IMG|PXL|DSC|DCIM)?\s*\d+$/i.test(a) ? "" : a,
        });
      }
      if (single) {
        const old = current();
        cards[i] = {
          ...old,
          ...items[0],
          original: undefined,
          photoMissing: false,
          q: old.q || items[0].q,
          a: old.a || items[0].a,
          aliases: old.aliases,
          hint: old.hint,
          trapAnswers: old.trapAnswers,
        };
        change();
        render();
      } else append(items);
    }
    $("importer").close();
  } catch (e) {
    alert(e.message);
  }
}
$("picker").onchange = (e) => {
  load([...e.target.files], replacing);
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  if ($("downloads").open) return;
  load([...e.dataTransfer.files], false);
};

function build() {
  const title = $("title").value.trim(),
    author = $("creator").value.trim(),
    media = {},
    id = "studio-" + crypto.randomUUID();
  if (!title || !author || !cards.every(valid))
    throw Error("Complete the title, creator, prompts and answers.");
  function embed(src, n) {
    if (!src) return;
    const file =
      "media/" +
      n +
      "." +
      src.slice(11, src.indexOf(";")).replace("jpeg", "jpg");
    media[file] = src.split(",")[1];
    return file;
  }
  const rows = cards.map((c, j) => ({
    id: id + "-q" + j,
    q: c.q,
    a: c.a,
    accept: acceptSpec(c),
    explanation: c.explanation?.trim() || undefined,
    tags: (c.tags || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
    hint: c.hint?.trim() || undefined,
    trapAnswers: $("multi").checked
      ? c.trapAnswers.map((x) => x.trim())
      : undefined,
    filename: c.filename,
    img: embed(c.src, j),
    imgReveal: embed(c.original, j + "-original"),
  }));
  return {
    kind: "quizready-study-pack",
    formatVersion: 1,
    pack: {
      id,
      title,
      author,
      description: "Personal study set",
      version: 1,
      language: "en",
      tags: [],
      license: "Personal use. No third-party rights granted.",
      updated: new Date().toISOString(),
      minAppVersion: 1,
    },
    topic: { id: id + "-topic", title, icon: "📷", color: "#106653", tags: [] },
    sets: [{ id: id + "-round", title, cards: rows, tags: [] }],
    media,
  };
}
async function readPack(file) {
  if (window.packDesktop) return window.openStudyFile(file);
  if (file.size > 500 * 1024 * 1024) throw Error("File too large.");
  const doc = JSON.parse(await file.text());
  if (
    doc.kind !== "quizready-study-pack" ||
    doc.formatVersion !== 1 ||
    doc.sets?.length !== 1 ||
    !doc.pack?.id?.startsWith("studio-") ||
    !doc.sets[0].cards?.length
  )
    throw Error(
      "Choose a single-set file exported from Pack Studio. Open other packs directly in QuizReady.",
    );
  function photo(ref) {
    if (!ref) return;
    const ext = ref.split(".").pop(),
      data = doc.media[ref];
    if (
      !["jpg", "png", "webp"].includes(ext) ||
      typeof data !== "string" ||
      data.length > 14e6 ||
      /[^a-z0-9+/=]/i.test(data)
    )
      throw Error("Invalid photo");
    return "data:image/" + (ext === "jpg" ? "jpeg" : ext) + ";base64," + data;
  }
  const list = doc.sets[0].cards.map((c) => ({
    q: c.q,
    a: c.a,
    aliases: c.accept
      ?.split("|")
      .map((x) => x.trim())
      .filter((x) => x !== c.a.trim())
      .join(" | "),
    hint: c.hint,
    explanation: c.explanation,
    tags: c.tags?.join(", "),
    trapAnswers: c.trapAnswers,
    filename: c.filename,
    src: photo(c.img),
    original: photo(c.imgReveal),
  }));
  if (
    !list.every(
      (c) => c.q?.trim() && c.a?.trim() && (!c.trapAnswers || fourReady(c)),
    )
  )
    throw Error("Incomplete cards");
  for (const src of list.flatMap((c) => [c.src, c.original]).filter(Boolean)) {
    const image = new Image();
    image.src = src;
    await image.decode();
  }
  if (reset(list, doc.pack.title)) $("creator").value = doc.pack.author;
}
$("export").onclick = () => {
  if (!cards.every(valid)) {
    i = cards.findIndex((c) => !valid(c));
    render();
    if (!current().q.trim() || !current().a.trim())
      $(current().q.trim() ? "a" : "q").focus();
    else if (!validAliases(current())) $("aliases").focus();
    else $(wrongFields.find((id) => !$(id).value.trim()) || "w1").focus();
    return;
  }
  if (!$("title").value.trim()) return $("title").focus();
  const photos = cards.filter((c) => c.src).length;
  $("summary").textContent =
    `${$("title").value} · ${cards.length} card${cards.length === 1 ? "" : "s"} · ` +
    `${photos} photo${photos === 1 ? "" : "s"}. Each export creates a new, independent pack.`;
  $("finish").showModal();
};
$("save").onclick = () => {
  try {
    const doc = build(),
      blob = new Blob([JSON.stringify(doc)], {
        type: "application/octet-stream",
      });
    if (blob.size > 500 * 1024 * 1024)
      throw Error("Split this pack into smaller sets before exporting.");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download =
      doc.pack.title.replace(/[^\p{L}\p{N} -]/gu, "_") + ".quizpack";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    $("finish").close();
    if (!window.packDesktop) {
      dirty = false;
      $("mode").textContent = "EXPORTED · LOCAL COPY";
    }
  } catch (e) {
    alert(e.message);
  }
};
render();
