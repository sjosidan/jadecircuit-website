// Offline integration check. Run after npm run build. No real profiles or dialogs.
const { app, BrowserWindow, ipcMain } = require("electron"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "studio-integration-"));
app.setPath("userData", root);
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
data.deliver = (name, ext, body) => {
  const filename =
    (name.startsWith("Layouts")
      ? "layouts"
      : name.includes("Players")
        ? "players"
        : name.includes("Teams")
          ? "teams"
          : "host") +
    "." +
    ext;
  if (!["quiz", "html", "csv", "pptx", "json", "zip"].includes(ext))
    throw Error("Unexpected output");
  fs.writeFileSync(
    file(filename),
    ["pptx", "zip"].includes(ext) ? Buffer.from(body, "base64") : body,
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
ipcMain.handle("check", async (e, name, width, height) => {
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
    assert.ok(!/Stockholm|Oslo|Helsinki/.test(xml("players")));
    assert.ok(xml("layouts").includes("D. "));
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
  const img = await win.webContents.capturePage();
  fs.writeFileSync(file(name + ".png"), img.toPNG());
  console.log(name);
});
app.whenReady().then(() => {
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
  win.webContents.on("console-message", (_, details) =>
    console.log(details.message),
  );
  win.loadFile(page);
});
setTimeout(() => app.exit(2), 75000);
