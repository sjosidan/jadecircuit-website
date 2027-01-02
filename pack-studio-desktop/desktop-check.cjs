// Offline integration check. Run after npm run build. No real profiles or dialogs.
const { app, BrowserWindow, ipcMain, protocol } = require("electron"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "studio-integration-"));
app.setPath("userData", root);
const fixture = process.env.STUDIO_FIXTURE;
const archive = require("./library.cjs")(path.join(root, "drafts"));
protocol.registerSchemesAsPrivileged([
  {
    scheme: "qrmedia",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);
const data = require("./storage.cjs")(path.join(root, "drafts"));
const file = (s) => path.join(root, s);
console.log(root);
const work = path.resolve("build/app");
fs.cpSync(path.join(work, "studio"), file("studio"), { recursive: true });
for (const name of fs.readdirSync(work))
  if (/\.(js|css|png)$/.test(name))
    fs.copyFileSync(path.join(work, name), file(name));
fs.writeFileSync(
  file("preload.cjs"),
  fs.readFileSync(path.join(work, "preload.cjs"), "utf8") +
    '\ncontextBridge.exposeInMainWorld("checkApp", (...args)=>ipcRenderer.invoke("check",...args));',
);
const page = file("studio/index.html");
fs.writeFileSync(
  page,
  fs
    .readFileSync(page, "utf8")
    .replace("</html>", '<script src="../scenario.js"></script></html>'),
);
fs.copyFileSync("scenario.js", file("scenario.js"));
ipcMain.handle("read-library",()=>archive.ingest(fixture));
ipcMain.handle("sheet-pdf", (_, model) => require("./print.cjs")(model));
data.deliver = (name, ext, body) => {
  const filename =
    (name.endsWith("Weekly template")
      ? "weekly-template"
      : ["A4", "Letter", "Weekly starter"].includes(name)
        ? name
        : name === "General regression"
          ? "general"
          : name.startsWith("Layouts")
            ? "layouts"
            : name.includes("Players")
              ? "players"
              : name.includes("Teams")
                ? "teams"
                : "host") +
    "." +
    ext;
  if (!["pdf", "quiz", "html", "csv", "pptx", "json", "zip"].includes(ext))
    throw Error("Unexpected output");
  fs.writeFileSync(
    file(filename),
    ["pdf", "pptx", "zip"].includes(ext) ? Buffer.from(body, "base64") : body,
  );
  return filename;
};
ipcMain.on("draft", (e, method, ...args) => {
  try {
    e.returnValue = { value: data[method](...args) };
  } catch (err) {
    e.returnValue = { error: err.message };
  }
});
let win;
const stage = require("./publish.cjs").publisher(app, ipcMain, null, () => win, require("node:url").pathToFileURL(page).href);
data.writePack = (name, text, note) => {
  if (typeof text === "string") fs.writeFileSync(file("sample.quizpack"), text);
  else archive.exportFile(file("sample.quizpack"),text);
  stage(file("sample.quizpack"), text, note);
  return "sample.quizpack";
};
ipcMain.handle("check", async (e, name, width, height) => {
  if (name === "transfer") {
    const url = await win.webContents.executeJavaScript('document.getElementById("shareUrl").value');
    const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
    if (!bytes.equals(fs.readFileSync(file("sample.quizpack")))) throw Error("Transfer mismatch");
    if (process.env.STUDIO_TRANSFER_CHECK) {
      fs.writeFileSync(file("transfer-link.txt"),url);
      await new Promise(resolve => setTimeout(resolve,10000));
    }
    return;
  }
  if (name === "office")
    return process.env.STUDIO_OFFICE
      ? fs.readFileSync(process.env.STUDIO_OFFICE)
      : null;
  if (name === "fixture") {
    if (!fixture) return null;
    const doc = await archive.ingest(fixture),
      catalog = require("./catalog.cjs"),
      N = require("./night.js");
    const n = N.fromPreset(
      JSON.parse(
        fs
          .readFileSync("examples/weekly-pub.json", "utf8")
          .replace(/^\uFEFF/, ""),
      ),
    );
    const picked = new Set();
    let seed = 123456;
    for (const [j, r] of n.rounds.entries()) {
      for (let tries = 0; r.questions.length < 10 && tries < 150000; tries++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const k = seed % doc.cards.length,
          c = doc.cards[k];
        if (
          picked.has(k) ||
          !!c.src !== (j === 1 || j === 4) ||
          c.extra?.audio ||
          c.extra?.audioReveal
        )
          continue;
        const q = catalog.questions(doc, "c" + k)[0];
        if (j === 2 && !N.choices(q).length) continue;
        q.id = require("node:crypto").randomUUID();
        r.questions.push(q);
        picked.add(k);
      }
      if (r.questions.length !== 10)
        throw Error("Use the complete General v70 fixture.");
    }
    return n;
  }
  if (name === "finish") {
    const assert = require("node:assert/strict"),
      unzip = require("fflate").unzipSync;
    const read = (name) => fs.readFileSync(file(name));
    const kit = unzip(read("host.zip"));
    assert.deepEqual(Object.keys(kit).sort(), [
      "Editable night.json",
      "Host key.html",
      "Questions.csv",
      "Slides.pptx",
      "Team sheet.html",
      "Team sheet.pdf",
      "Template.json",
    ]);
    const decode = (name) => Buffer.from(kit[name]).toString();
    assert.doesNotMatch(
      decode("Team sheet.html") + decode("Template.json"),
      /Stockholm|Helsinki/,
    );
    assert.match(decode("Host key.html"), /Stockholm/);
    assert.equal(JSON.parse(decode("Editable night.json")).rounds.length, 2);
    assert.equal(JSON.parse(read("host.quiz")).document.questions.length, 4);
    const xml = (name) =>
      Object.entries(unzip(read(name + ".pptx")))
        .filter(([k]) => k.endsWith(".xml"))
        .map(([, b]) => Buffer.from(b).toString())
        .join("");
    assert.ok(xml("host").includes("Stockholm"));
    assert.ok(!/SECRET QUESTION|PRIVATE KEY/.test(xml("Weekly starter")));
    assert.ok(
      Buffer.from(kit["Team sheet.pdf"]).subarray(0, 5).toString() === "%PDF-",
    );
    assert.ok(!/Stockholm|Oslo|Helsinki/.test(xml("weekly-template")));
    assert.ok(!/Stockholm|Oslo|Helsinki/.test(xml("players")));
    assert.ok(xml("layouts").includes("D. "));
    if (fixture) {
      const quiz = JSON.parse(read("general.quiz"));
      assert.equal(quiz.document.questions.length, 50);
      assert.equal(quiz.document.roundNames.length, 5);
      assert.ok(Object.keys(quiz.media).length >= 20);
      const slides = Object.keys(unzip(read("general.pptx"))).filter((k) =>
        /^ppt\/slides\/slide\d+\.xml$/.test(k),
      );
      assert.equal(slides.length, 163);
      // Only the test's own asset cache, never the source pack.
      fs.rmSync(path.join(root, "drafts", "libraries"), {
        recursive: true,
        force: true,
      });
      console.log("General v70 · 50 questions · 163 slides");
    }
    app.exit(0);
    return;
  }
  if (name === "fail") {
    console.error(width);
    app.exit(1);
    return;
  }
  if (!/^[a-z-]+$/.test(name)) throw Error(name);
  if (width) win.setContentSize(width, height);
  await new Promise((r) => setTimeout(r, 320));
  const img = await win.webContents.capturePage(undefined, {
    stayHidden: true,
  });
  fs.writeFileSync(file(name + ".png"), img.toPNG());
  console.log(name);
});
app.whenReady().then(() => {
  protocol.handle("qrmedia", (req) => {
    const { data, type } = archive.picture(req.url);
    return new Response(data, {
      headers: { "content-type": type, "Access-Control-Allow-Origin": "*" },
    });
  });
  win = new BrowserWindow({
    width: 1320,
    height: 870,
    useContentSize: true,
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      backgroundThrottling: false,
      preload: file("preload.cjs"),
    },
  });
  win.removeMenu();
  win.loadFile(page);
});
setTimeout(() => app.exit(2), 75000);
