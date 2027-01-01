// A cover and one divider per round. Each divider carries its own draw settings in its notes.
const PowerTemplate = (() => {
  const encoder = new TextEncoder(),
    decoder = new TextDecoder();
  const marker = "QuizReady-v1-";
  function encode(data) {
    const bytes = encoder.encode(JSON.stringify(data));
    let s = "";
    for (let i = 0; i < bytes.length; i += 8192)
      s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return marker + btoa(s) + "-End";
  }
  async function write(n) {
    const deck = new PptxGenJS();
    deck.layout = "LAYOUT_WIDE";
    deck.title = n.title;
    deck.author = "QuizReady Pack Studio";
    const { rounds, background, ...cover } = Night.preset(n);
    for (const [i, meta] of [cover, ...rounds].entries()) {
      const slide = deck.addSlide(),
        theme = Night.themes[n.theme],
        bg = i ? meta.background : background;
      const { background: omit, ...settings } = meta;
      slide.addNotes(encode(settings));
      slide.background = { color: theme.bg };
      if (bg) {
        slide.background = { data: bg };
        slide.addShape("rect", {
          x: 0,
          y: 0,
          w: 13.333,
          h: 7.5,
          fill: { color: "08141B", transparency: 24 },
          line: { transparency: 100 },
        });
      }
      const text = (key, value, y, h, size, color, font = "Arial") =>
        slide.addText(value || " ", {
          objectName: key,
          x: 0.85,
          y,
          w: 11.6,
          h,
          fontSize: size,
          fontFace: font,
          margin: 0,
          fit: "shrink",
          align: "center",
          bold: key !== "QRInfo",
          color,
        });
      text(
        "QRLabel",
        i ? "Round " + i : "Quiz night",
        0.85,
        0.8,
        23,
        bg ? "FFDE88" : theme.accent,
      );
      text(
        "QRTitle",
        i ? meta.name : n.title,
        2.1,
        2.7,
        62,
        bg ? "FFFFFF" : theme.fg,
        theme.font,
      );
      text(
        "QRInfo",
        i ? meta.info : n.subtitle,
        5.1,
        1.5,
        25,
        bg ? "FFDE88" : theme.accent,
      );
    }
    return deck.write({ outputType: "base64", compression: true });
  }
  const all = (node, name) =>
    Array.from(node?.getElementsByTagNameNS("*", name) || []);
  const attr = (el, k) =>
    Array.from(el?.attributes || []).find((a) => a.localName === k)?.value;
  function read(bytes) {
    let size = 0;
    const files = fflate.unzipSync(bytes, {
      filter: (e) => {
        if (
          !/^ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/(_rels\/)?slide\d+\.xml(\.rels)?|notesSlides\/notesSlide\d+\.xml|media\/[^/]+\.(jpe?g|png|webp))$/i.test(
            e.name,
          )
        )
          return false;
        size += e.originalSize;
        if (size > 120 * 1024 * 1024)
          throw Error("Use a smaller PowerPoint template.");
        return true;
      },
    });
    function xml(name) {
      if (!files[name]) return null;
      const doc = new DOMParser().parseFromString(
        decoder.decode(files[name]),
        "application/xml",
      );
      if (doc.doctype || all(doc, "parsererror").length)
        throw Error("Invalid slide XML.");
      return doc;
    }
    function rels(file) {
      const pos = file.lastIndexOf("/") + 1,
        dir = file.slice(0, pos),
        map = new Map();
      for (const el of all(
        xml(dir + "_rels/" + file.slice(pos) + ".rels"),
        "Relationship",
      )) {
        if (attr(el, "TargetMode") === "External") continue;
        const path = new URL(
          attr(el, "Target"),
          "https://local.invalid/" + dir,
        );
        if (path.origin === "https://local.invalid")
          map.set(attr(el, "Id"), path.pathname.slice(1));
      }
      return map;
    }
    const pres = "ppt/presentation.xml",
      links = rels(pres),
      ids = all(xml(pres), "sldId").map((e) =>
        links.get(
          e.getAttributeNS(
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
            "id",
          ),
        ),
      );
    if (ids.length < 2 || ids.length > 60)
      throw Error(
        "Choose a cover slide followed by one divider per round (up to 59 rounds).",
      );
    const slides = ids.map((file) => {
      if (!file) throw Error("Missing round divider.");
      const doc = xml(file),
        map = rels(file),
        content = {},
        boxes = [];
      for (const sp of all(doc, "sp")) {
        const value = all(sp, "p")
          .map((p) =>
            all(p, "t")
              .map((t) => t.textContent)
              .join(""),
          )
          .join(" ")
          .trim();
        const name = attr(all(sp, "cNvPr")[0], "name");
        if (name === "QRTitle" || name === "QRInfo") content[name] = value;
        if (value) boxes.push(value);
      }
      const note = [...map.values()].find((p) =>
        p.startsWith("ppt/notesSlides/"),
      );
      const encoded = all(xml(note), "t")
        .map((t) => t.textContent)
        .join("")
        .match(/QuizReady-v1-([a-zA-Z0-9+/=]+)-End/);
      const meta = encoded
        ? JSON.parse(
            decoder.decode(
              Uint8Array.from(atob(encoded[1]), (c) => c.charCodeAt(0)),
            ),
          )
        : {};
      const blip = all(all(doc, "bg")[0], "blip")[0];
      const pic = map.get(attr(blip, "embed"));
      let background;
      if (pic && files[pic]) {
        const data = files[pic];
        let raw = "";
        for (let j = 0; j < data.length; j += 8192)
          raw += String.fromCharCode(...data.subarray(j, j + 8192));
        background =
          "data:image/" +
          pic.split(".").pop().toLowerCase().replace(/^jpg$/, "jpeg") +
          ";base64," +
          btoa(raw);
      }
      return {
        meta,
        background,
        title: content.QRTitle ?? boxes[0],
        info: content.QRInfo ?? boxes[1],
      };
    });
    const [first, ...rounds] = slides;
    if (
      !first.meta.kind &&
      !confirm(
        "Import the first slide as the cover and every other slide as a round? Use a divider-only deck. Studio reads the first two text boxes and slide background images. Masters and animations stay in PowerPoint.",
      )
    )
      return;
    return Night.fromPreset({
      ...first.meta,
      kind: "quizready-night-template",
      version: 1,
      title: first.title,
      subtitle: first.info,
      background: first.background,
      rounds: rounds.map((s) => ({
        ...s.meta,
        background: s.background,
        name: s.title,
        info: s.info,
      })),
    });
  }
  return { read, write };
})();
