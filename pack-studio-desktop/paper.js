const TeamPaper = (() => {
  const escape = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  // Whitelist only score sheet fields. Never pass prompts, hints, instructions, media or answers to the print view.
  function model(n) {
    return {
      title: n.title,
      venue: n.venue,
      date: n.date,
      one: n.paper === "round",
      letter: n.stock === "Letter",
      rounds: n.rounds.map((r) => ({
        name: r.name,
        count: r.questions.length,
        points: r.points || 1,
      })),
    };
  }
  function pages(m) {
    const out = [],
      columns = m.one ? 1 : 2,
      max = 22 * columns;
    for (const [i, r] of m.rounds.entries()) {
      for (let start = 0; start < r.count; start += max) {
        const count = Math.min(max, r.count - start),
          last = out.at(-1);
        const part = { ...r, number: i + 1, start, count, total: r.count };
        if (
          !m.one &&
          last &&
          start === 0 &&
          count === r.count &&
          last.reduce((s, p) => s + Math.ceil(p.count / columns) + 2, 0) +
            Math.ceil(count / columns) <= 22
        )
          last.push(part);
        else out.push([part]);
      }
    }
    return out;
  }
  function render(m) {
    const sheets = pages(m),
      size = m.letter ? "Letter" : "A4";
    // Reserve room for the team header, footer and each round heading.
    function lineHeight(sheet) {
      const rows = sheet.reduce(
        (sum, r) => sum + Math.ceil(r.count / (m.one ? 1 : 2)), 0,
      );
      return Math.min(16, ((m.letter ? 210 : 228) - 18 * sheet.length) / rows);
    }
    const css =
      "@page{size:" +
      size +
      ";margin:0}*{box-sizing:border-box}body{margin:0;background:#ddd;font:11pt Arial,sans-serif;color:#111}article{width:" +
      (m.letter ? "215.9" : "210") +
      "mm;height:" +
      (m.letter ? "278" : "296") +
      "mm;padding:13mm 15mm;position:relative;background:white;margin:7mm auto;break-after:page}article:last-child{break-after:auto}header,h2,footer,.team{display:flex;align-items:baseline;gap:4mm}header{height:10mm;font-size:14pt;font-weight:700}span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}small,footer{font-size:9pt;font-weight:400}h2{font-size:13pt;margin:6mm 0 1mm;padding:2mm 0;border-bottom:2px solid;height:11mm}b{font-size:10pt}.team{height:13mm;font-size:14pt;font-weight:bold}.team span{height:10mm;border-bottom:1.5px solid}.rows{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;column-gap:7mm}.line{height:var(--row);display:flex;align-items:center;border-bottom:1px solid #888;font-size:10pt;color:#444}.line i{margin-left:auto;border-left:1px dotted #aaa;height:100%;width:9mm}footer{position:absolute;bottom:12mm;left:15mm;right:15mm}button{display:block;margin:14px auto;padding:10px 16px}@media print{body{background:white}button{display:none}article{margin:0 auto}}";
    return (
      '<!doctype html><html lang="en"><meta charset="utf-8"><title>' +
      escape(m.title) +
      " · Team sheet</title><style>" +
      css +
      '</style><button onclick="print()">Print / Save PDF</button>' +
      sheets
        .map(
          (sheet, i) =>
            '<article style="--row:' + lineHeight(sheet) + 'mm"><header><span>' +
            escape(m.title) +
            "</span><small>" +
            escape(m.date) +
            '</small></header><div class="team">Team name <span></span></div>' +
            sheet
              .map(
                (r) =>
                  "<section><h2><span>Round " +
                  r.number +
                  " &nbsp; " +
                  escape(r.name) +
                  (r.start ? " (continued)" : "") +
                  "</span><b>" +
                  (r.start + r.count === r.total
                    ? "Score ______ / " + r.total * r.points
                    : "") +
                  '</b></h2><div class="rows" style="grid-template-rows:repeat(' +
                  Math.ceil(r.count / (m.one ? 1 : 2)) +
                  ',auto)">' +
                  Array.from(
                    { length: r.count },
                    (_, j) =>
                      '<div class="line">' +
                      (r.start + j + 1) +
                      "<i></i></div>",
                  ).join("") +
                  "</div></section>",
              )
              .join("") +
            "<footer><span>" +
            escape(m.venue) +
            "</span>" +
            (i === sheets.length - 1 && !m.one
              ? "<b>Total ______ / " + m.rounds.reduce((sum, r) => sum + r.count * r.points, 0) + "</b>"
              : "") +
            "Page " +
            (i + 1) +
            " of " +
            sheets.length +
            "</footer></article>",
        )
        .join("") +
      "</html>"
    );
  }
  return { model, pages, render, html: (n) => render(model(n)) };
})();
if (typeof module !== "undefined") module.exports = TeamPaper;
