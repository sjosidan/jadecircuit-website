// One 1280 × 720 stage drives the preview and editable wide PowerPoint slides.
const Projector = (() => {
  const allowed =
    /^(data:image\/(jpeg|gif|webp|png);base64,|qrmedia:\/\/[a-f0-9-]+\/[a-f0-9]+\.(jpg|png|gif|webp)$)/i;
  async function photo(src, background = false) {
    if (!allowed.test(src))
      throw Error("Choose a local JPEG, PNG or WebP picture.");
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = src;
    try {
      await image.decode();
    } catch {
      throw Error("A picture could not be loaded. Replace it and try again.");
    }
    const w = image.naturalWidth,
      h = image.naturalHeight,
      k = background
        ? Math.max(1600 / w, 900 / h)
        : Math.min(1, 1600 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = background ? 1600 : Math.max(1, Math.round(w * k));
    canvas.height = background ? 900 : Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      image,
      (canvas.width - w * k) / 2,
      (canvas.height - h * k) / 2,
      w * k,
      h * k,
    );
    if (background) {
      ctx.fillStyle = "rgba(5,14,23,.74)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    return { data: canvas.toDataURL("image/jpeg", 0.88), ratio: w / h };
  }
  function layout(spec, theme, ratio, measure) {
    const t = spec.bg ? { ...theme, fg: "FFFFFF", accent: "FFDE88" } : theme;
    const elements = [];
    function text(
      value,
      x,
      y,
      w,
      h,
      max,
      color,
      font = "Arial",
      align = "left",
      bold = true,
    ) {
      if (!value) return;
      let size = max,
        lines;
      for (; size >= 18; size -= 2) {
        lines = [];
        let oversized = false;
        for (const para of String(value).split(/\r?\n/)) {
          let line = "";
          for (const word of para.trim().split(/\s+/)) {
            if (measure(word, size, font, bold) > w * 0.96) oversized = true;
            const next = line ? line + " " + word : word;
            if (line && measure(next, size, font, bold) > w * 0.96) {
              lines.push(line);
              line = word;
            } else line = next;
          }
          lines.push(line);
        }
        if (!oversized && lines.length * size * 1.24 <= h) break;
      }
      if (size < 18)
        throw Error(
          "Shorten this slide text before exporting. " +
            String(value).slice(0, 55) +
            "…",
        );
      elements.push({
        text: lines.join("\n"),
        x,
        y,
        w,
        h,
        size,
        font,
        color,
        align,
        bold,
      });
    }
    if (spec.type === "grid") {
      text(spec.label, 60, 12, 1150, 62, 28, t.accent);
      ratio.forEach((aspect, i) => {
        const left = 48 + (i % 2) * 610,
          top = 84 + Math.floor(i / 2) * 308;
        const w = Math.min(495, 278 * aspect),
          h = w / aspect;
        text(
          String(spec.start + i),
          left,
          top,
          65,
          80,
          42,
          t.accent,
          "Arial",
          "center",
        );
        elements.push({
          image: true,
          idx: i,
          x: left + 75 + (495 - w) / 2,
          y: top + (278 - h) / 2,
          w,
          h,
        });
      });
      return elements;
    }
    const answer = spec.type === "answer";
    if (spec.ordinal) {
      text(spec.label, 62, 32, 920, 66, 30, t.accent);
      text(
        (answer ? "ANSWER  " : "QUESTION  ") + spec.ordinal,
        973,
        34,
        245,
        60,
        23,
        t.accent,
        "Arial",
        "right",
      );
      const width = spec.picture ? 525 : 1138;
      const h = spec.sub ? 310 : 505;
      text(
        spec.title,
        70,
        112,
        width,
        h,
        spec.picture ? 54 : 68,
        t.fg,
        t.font,
        spec.picture ? "left" : "center",
      );
      text(
        spec.sub,
        70,
        435,
        width,
        215,
        34,
        t.accent,
        "Arial",
        spec.picture ? "left" : "center",
        false,
      );
      if (spec.picture) {
        const w = Math.min(579, 536 * ratio),
          height = w / ratio;
        elements.push({
          image: true,
          x: 927 - w / 2,
          y: 385 - height / 2,
          w,
          h: height,
        });
      }
    } else {
      text(spec.label, 78, 92, 1124, 80, 32, t.accent, "Arial", "center");
      text(spec.title, 72, 185, 1136, 310, 96, t.fg, t.font, "center");
      text(
        spec.sub,
        80,
        510,
        1120,
        140,
        35,
        t.accent,
        "Arial",
        "center",
        false,
      );
    }
    return elements;
  }
  async function scene(spec, theme, cache) {
    async function get(src, bg = false) {
      if (!src) return;
      const k = bg ? "bg" + src : src;
      if (!cache.has(k)) cache.set(k, await photo(src, bg));
      return cache.get(k);
    }
    const bg = await get(spec.bg, true),
      pic = spec.photos
        ? await Promise.all(spec.photos.map((v) => get(v)))
        : await get(spec.picture);
    const ctx = document.createElement("canvas").getContext("2d");
    const measure = (text, size, font, bold) => {
      ctx.font = (bold ? "bold " : "") + size + "px " + font;
      return ctx.measureText(text).width;
    };
    return {
      bg,
      pic,
      elements: layout(
        spec,
        theme,
        spec.photos ? pic.map((x) => x.ratio) : pic?.ratio,
        measure,
      ),
    };
  }
  async function preview(spec, theme) {
    const { bg, pic, elements } = await scene(spec, theme, new Map());
    const stage = document.createElement("div");
    stage.className = "slideCanvas";
    stage.style.background = bg
      ? 'url("' + bg.data + '") center/cover'
      : "#" + theme.bg;
    for (const e of elements) {
      const node = document.createElement(e.image ? "img" : "div");
      Object.assign(node.style, {
        left: e.x / 12.8 + "%",
        top: e.y / 7.2 + "%",
        width: e.w / 12.8 + "%",
        height: e.h / 7.2 + "%",
      });
      if (e.image) node.src = (e.idx === undefined ? pic : pic[e.idx]).data;
      else {
        node.textContent = e.text;
        Object.assign(node.style, {
          fontFamily: e.font,
          fontSize: e.size / 12.8 + "cqw",
          fontWeight: e.bold ? 700 : 400,
          color: "#" + e.color,
          textAlign: e.align,
          justifyContent:
            e.align === "right"
              ? "flex-end"
              : e.align === "center"
                ? "center"
                : "flex-start",
        });
      }
      stage.append(node);
    }
    return stage;
  }
  async function ppt(n, report = () => {}) {
    Night.validate(n);
    const deck = new PptxGenJS();
    deck.layout = "LAYOUT_WIDE";
    deck.title = n.title;
    deck.author = "QuizReady Pack Studio";
    const specs = Night.slides(n),
      theme = Night.themes[n.theme],
      cache = new Map();
    for (const [i, s] of specs.entries()) {
      report(i + 1, specs.length);
      if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
      const { bg, pic, elements } = await scene(s, theme, cache);
      const slide = deck.addSlide();
      slide.background = bg ? { data: bg.data } : { color: theme.bg };
      for (const e of elements) {
        const box = { x: e.x / 96, y: e.y / 96, w: e.w / 96, h: e.h / 96 };
        if (e.image)
          slide.addImage({
            ...box,
            data: (e.idx === undefined ? pic : pic[e.idx]).data,
            altText: "Quiz picture",
          });
        else
          slide.addText(e.text, {
            ...box,
            align: e.align,
            valign: "middle",
            fontFace: e.font,
            fontSize: e.size * 0.75,
            bold: e.bold,
            color: e.color,
            margin: 0,
            paraSpaceBefore: 0,
            paraSpaceAfter: 0,
            fit: "shrink",
            wrap: true,
          });
      }
    }
    return deck.write({ outputType: "base64", compression: true });
  }
  return { layout, preview, ppt, photo };
})();
if (typeof module !== "undefined") module.exports = Projector;
