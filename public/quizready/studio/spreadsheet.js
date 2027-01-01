const byId = (id) => document.getElementById(id);
function updatePrompt() {
  const images = byId("aiImages").checked;
  const four = byId("aiFour").checked;
  const topic = byId("topic").value.trim() || "[your topic]";
  const count = Math.min(
    100,
    Math.max(1, Math.floor(Number(byId("quantity").value) || 10)),
  );
  byId("promptText").value = [
    "Build a QuizReady study set about " +
      topic +
      " with exactly " +
      count +
      " flashcards. Return only UTF-8 CSV, no commentary or Markdown. If possible, also provide the same CSV as a downloadable file.",
    "Use this exact header:",
    (four
      ? "Question,Answer,Wrong1,Wrong2,Wrong3,Hint,Accept,Explanation,Tags"
      : "Question,Answer,Hint,Accept,Explanation,Tags") +
      (images ? ",ImageURL" : ""),
    "In Accept, list other valid answers or spellings separated by |. Leave empty if none. Avoid plus signs and never use an accepted answer as a wrong option.",
    ...(images
      ? [
          "For ImageURL, verify a working direct HTTPS JPG, PNG or WebP link with browser cross-origin access. Never invent links. Leave the field empty if you cannot verify the link.",
        ]
      : []),
    "Put a short recall prompt or term in Question, the answer or definition in Answer, a one-sentence memory aid in Explanation and comma-separated topic keywords in Tags. One card per row. Use commas between fields. Enclose each value in double quotes and double any internal quotation marks. No line breaks inside fields. No numbering or option letters.",
    "Use clear, accurate, varied questions with one unambiguous correct answer. Verify facts and avoid subjective or disputed questions. Include a short hint that does not give away the answer.",
    four
      ? "Put the correct answer in Answer and three plausible but definitely incorrect alternatives of the same type in Wrong1, Wrong2 and Wrong3. All four must be distinct, with no synonyms, alternate spellings or overlapping answers."
      : "Keep answers short. Use the same kind of answer throughout the set.",
    "Example format only, do not include this row:",
    (four
      ? '"Which city is the capital of Sweden?","Stockholm","Oslo","Helsinki","Copenhagen","It spans fourteen islands."'
      : '"Which city is the capital of Sweden?","Stockholm","It spans fourteen islands."') +
      ',"","Stockholm is on Sweden’s east coast.","Europe,capitals"' +
      (images ? ',""' : ""),
  ].join("\n");
  byId("copyState").textContent =
    "Paste the prompt into your AI, then paste its CSV below. Review the answers before sharing.";
}
for (const id of ["topic", "quantity", "aiFour", "aiImages"])
  byId(id).oninput = updatePrompt;
updatePrompt();
byId("copyPrompt").onclick = async () => {
  try {
    await navigator.clipboard.writeText(byId("promptText").value);
    byId("copyState").textContent =
      "Copied. Paste into your AI, then bring the CSV back here.";
  } catch {
    byId("promptText").select();
    byId("copyState").textContent =
      "Prompt selected. Use your device’s Copy command.";
  }
};
function escapeCSV(value) {
  return '"' + value.replaceAll('"', '""') + '"';
}
async function excelRows(file) {
  if (file.size > 15 * 1024 * 1024)
    throw Error("Choose a workbook under 15 MB.");
  let total = 0;
  const data = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (e) => {
      if (
        !/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(
          e.name,
        )
      )
        return false;
      total += e.originalSize;
      if (total > 32 * 1024 * 1024)
        throw Error("Workbook is too large. Paste selected rows instead.");
      return true;
    },
  });
  function xml(name) {
    if (!data[name])
      throw Error("Cannot read the first worksheet. Paste its cells instead.");
    const source = fflate.strFromU8(data[name]);
    if (/<!DOCTYPE/i.test(source))
      throw Error("Only standard Excel workbooks are supported.");
    const doc = new DOMParser().parseFromString(source, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Invalid Excel data.");
    return doc;
  }
  const sheet = xml("xl/workbook.xml").getElementsByTagNameNS("*", "sheet")[0];
  const rel = [
    ...xml("xl/_rels/workbook.xml.rels").getElementsByTagNameNS(
      "*",
      "Relationship",
    ),
  ].find((r) => r.getAttribute("Id") === sheet?.getAttribute("r:id"));
  const target = rel?.getAttribute("Target") || "";
  const doc = xml(target.startsWith("/") ? target.slice(1) : "xl/" + target);
  const text = (n) =>
    [...n.getElementsByTagNameNS("*", "t")].map((t) => t.textContent).join("");
  const strings = data["xl/sharedStrings.xml"]
    ? [...xml("xl/sharedStrings.xml").getElementsByTagNameNS("*", "si")].map(
        text,
      )
    : [];
  return [...doc.getElementsByTagNameNS("*", "row")]
    .map((row) => {
      const fields = [];
      for (const c of row.getElementsByTagNameNS("*", "c")) {
        const ref = c.getAttribute("r"),
          type = c.getAttribute("t"),
          value = c.getElementsByTagNameNS("*", "v")[0]?.textContent ?? "";
        const v =
          type === "s"
            ? strings[Number(value)]
            : type === "inlineStr"
              ? text(c)
              : value;
        if (!v) continue;
        if (!/^[A-M]\d+$/.test(ref))
          throw Error("Use columns A–M only, or paste your selected range.");
        fields[ref.charCodeAt(0) - 65] = escapeCSV(v);
      }
      return fields.join(",");
    })
    .join("\n");
}
const wrongFields = ["w1", "w2", "w3"];
let picked = null,
  order = [];
function normalized(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/(^|\s)[−-](?=\d)/g, " minus ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(a|an|the) /, "");
}
const shortAnswer = (c) =>
  c.a
    .trim()
    .split(/\n| — /)[0]
    .trim();
function aliases(c) {
  return (c.aliases || "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);
}
function validAliases(c) {
  const extra = aliases(c);
  return (
    !extra.length ||
    ![c.a, ...extra].some(
      (x) => /\+|^(ordered|any\s+\d+)\s*:/i.test(x.trim()) || x.includes("|"),
    )
  );
}
function acceptSpec(c) {
  const extra = aliases(c);
  return extra.length
    ? [...new Set([c.a.trim(), ...extra])].join(" | ")
    : undefined;
}
function fourReady(c) {
  const values = [shortAnswer(c), ...(c.trapAnswers || [])].map(normalized);
  return (
    values.length === 4 &&
    values.every(Boolean) &&
    new Set(values).size === 4 &&
    !aliases(c).some((x) => values.slice(1).includes(normalized(x)))
  );
}
function fillChoices() {
  const pool = [
    ...new Map(
      cards.map((c) => [normalized(shortAnswer(c)), shortAnswer(c)]),
    ).entries(),
  ].filter(([k]) => k);
  for (const [j, c] of cards.entries()) {
    const options = (c.trapAnswers ??= ["", "", ""]);
    const used = new Set(
      [shortAnswer(c), ...aliases(c), ...options].map(normalized),
    );
    let cursor = 0;
    for (let k = 0; k < 3; k++) {
      if (options[k]?.trim()) continue;
      while (cursor < pool.length) {
        const [key, value] = pool[(cursor++ + j + 1) % pool.length];
        if (!used.has(key)) {
          options[k] = value;
          used.add(key);
          break;
        }
      }
    }
  }
  change();
  render();
}
byId("suggest").onclick = fillChoices;
byId("multi").onchange = () => {
  if (byId("multi").checked) fillChoices();
  else {
    change();
    render();
  }
};
wrongFields.forEach(
  (field, j) =>
    (byId(field).oninput = () => {
      const choices = (current().trapAnswers ??= ["", "", ""]);
      choices[j] = byId(field).value;
      change();
      picked = null;
      reveal = false;
      preview();
      check();
    }),
);
function showChoices(panel) {
  const area = panel.querySelector(".options"),
    c = current();
  area.replaceChildren();
  if (!byId("multi").checked || !fourReady(c)) return;
  const labels = [shortAnswer(c), ...c.trapAnswers];
  for (const k of order) {
    const b = document.createElement("button");
    b.textContent = labels[k];
    if (reveal) b.className = k === 0 ? "right" : k === picked ? "miss" : "";
    b.onclick = () => {
      picked = k;
      reveal = true;
      preview();
    };
    area.append(b);
  }
}
function renderChoices() {
  picked = null;
  order = [0, 1, 2, 3];
  for (let n = 3; n > 0; n--) {
    const j = Math.floor(Math.random() * (n + 1));
    [order[n], order[j]] = [order[j], order[n]];
  }
  byId("editor").hidden = !byId("multi").checked;
  wrongFields.forEach(
    (id, j) => (byId(id).value = current().trapAnswers?.[j] || ""),
  );
}
