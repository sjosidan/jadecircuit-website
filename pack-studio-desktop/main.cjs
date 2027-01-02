const {
  app,
  BrowserWindow,
  protocol,
  Menu,
  ipcMain,
  dialog,
  shell,
} = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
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
const store = require("./storage.cjs");
const name = "QuizReady Pack Studio";
app.setName(name);
if (process.platform === "win32")
  app.setAppUserModelId("com.jadecircuit.quizready.studio");
const home = pathToFileURL(path.join(__dirname, "studio/index.html")).href;
let win, drafts;
const smoke = process.argv.includes("--studio-smoke-test");
if (smoke) {
  app.setPath(
    "userData",
    require("node:fs").mkdtempSync(
      path.join(app.getPath("temp"), "studio-check-"),
    ),
  );
  setTimeout(() => app.exit(1), 30000);
  ipcMain.once("studio-ready", () => app.exit(0));
}
const folder = path.join(app.getPath("userData"), "Drafts");
function open() {
  win = new BrowserWindow({
    show: !smoke,
    width: 1320,
    height: 930,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: "#f5f6f3",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (e) => e.preventDefault());
  wc.session.setPermissionRequestHandler((_, permission, cb) =>
    cb(permission === "clipboard-sanitized-write"),
  );
  wc.on("will-prevent-unload", (e) => {
    if (
      dialog.showMessageBoxSync(win, {
        type: "warning",
        message: "The last changes could not be saved.",
        buttons: ["Keep editing", "Close without saving"],
        cancelId: 0,
      }) === 1
    )
      e.preventDefault();
  });
  wc.on("render-process-gone", () => {
    if (
      !win.isDestroyed() &&
      dialog.showMessageBoxSync(win, {
        message: "Pack Studio stopped. Reopen the last saved draft?",
        buttons: ["Reopen", "Close"],
      }) === 0
    )
      win.loadURL(home);
  });
  win.loadURL(home);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (win && !win.isDestroyed()) {
      win.restore();
      win.focus();
    } else open();
  });
  app.whenReady().then(() => {
    drafts = store(folder);
    const lib = require("./library.cjs")(folder);
    protocol.handle("qrmedia", (request) => {
      try {
        const stored = /^qrmedia:\/\/draft\/([a-f0-9]{64})$/.exec(request.url);
        const { data, type } = stored
          ? store.thumbnail(folder, stored[1])
          : lib.picture(request.url);
        return new Response(data, {
          headers: {
            "content-type": type,
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "private, max-age=86400",
          },
        });
      } catch {
        return new Response(null, { status: 404 });
      }
    });
    ipcMain.handle("read-library", async (e, file) => {
      if (e.sender !== win.webContents || e.senderFrame.url !== home || !file)
        throw Error("Choose a local .quizpack file.");
      return lib.ingest(file);
    });

    ipcMain.handle("sheet-pdf", (event, model) => {
      if (event.sender !== win.webContents || event.senderFrame.url !== home)
        throw Error("Invalid print request.");
      return require("./print.cjs")(model);
    });
    let lastExport;
    drafts.embeddedPicture = (url) => {
      const {data,type}=lib.picture(url);
      return "data:"+type+";base64,"+data.toString("base64");
    };
    drafts.showExport = () => {
      if (lastExport) shell.showItemInFolder(lastExport);
    };
    drafts.deliver = (name, ext, content) => {
      const labels = {
        pdf: "Printable team sheet",
        zip: "Quiz night host kit",
        pptx: "PowerPoint",
        csv: "CSV spreadsheet",
        quiz: "QuizReady quiz",
        html: "Printable quiz",
        json: "Quiz data",
      };
      if (!Object.hasOwn(labels, ext) || typeof content !== "string")
        throw Error("Invalid output.");
      const dest = dialog.showSaveDialogSync(win, {
        title: "Save " + labels[ext],
        defaultPath: path.join(
          app.getPath("documents"),
          name.replace(/[^\p{L}\p{N} _-]/gu, "_").slice(0, 110) + "." + ext,
        ),
        filters: [{ name: labels[ext], extensions: [ext] }],
      });
      if (!dest) return false;
      if (!dest.toLowerCase().endsWith("." + ext))
        throw Error("Use a ." + ext + " file.");
      store.atomic(
        dest,
        ["pdf", "pptx", "zip"].includes(ext)
          ? Buffer.from(content, "base64")
          : content,
      );
      lastExport = dest;
      return path.basename(dest);
    };
    const stage = require("./publish.cjs").publisher(app, ipcMain, dialog, () => win, home);
    drafts.writePack = (name, text, note) => {
      if (
        typeof text === "string" &&
        Buffer.byteLength(text) > 500 * 1024 * 1024
      )
        throw Error("Pack exceeds 500 MB.");
      const dest = dialog.showSaveDialogSync(win, {
        title: "Export QuizReady pack",
        defaultPath: path.join(
          app.getPath("documents"),
          name.replace(/[^\p{L}\p{N} _-]/gu, "_") + ".quizpack",
        ),
        filters: [{ name: "QuizReady", extensions: ["quizpack"] }],
      });
      if (!dest) return false;
      if (!dest.toLowerCase().endsWith(".quizpack"))
        throw Error("Select a .quizpack file.");
      if (typeof text === "string") store.atomic(dest, text);
      else lib.exportFile(dest, text);
      stage(dest, text, note);
      lastExport = dest;
      return path.basename(dest);
    };
    ipcMain.on("draft", (event, method, ...args) => {
      try {
        if (
          event.sender !== win.webContents ||
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame.url !== home ||
          !Object.hasOwn(drafts, method)
        )
          throw Error("Draft access denied");
        event.returnValue = { value: drafts[method](...args) };
      } catch (e) {
        event.returnValue = { error: e.message };
      }
    });
    const mac = process.platform === "darwin";
    const action = (label, accelerator, key) => ({
      label,
      accelerator,
      click: () => {
        if (win && !win.isDestroyed()) win.webContents.send("command", key);
      },
    });
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        ...(mac ? [{ role: "appMenu" }] : []),
        {
          label: "File",
          submenu: [
            action("New pack", "CmdOrCtrl+N", "fresh"),
            action("Open pack file…", "CmdOrCtrl+O", "openFile"),
            action("Study library", "CmdOrCtrl+L", "drafts"),
            action("Version history", "CmdOrCtrl+Shift+H", "versions"),
            action("Side by side", "CmdOrCtrl+Shift+2", "splitView"),
            action("GitHub setup…", "CmdOrCtrl+Alt+G", "githubButton"),
            action("Find in library", "CmdOrCtrl+K", "locateCard"),
            action("Quiz nights", "CmdOrCtrl+Alt+N", "nightLaunch"),
            action("Save draft", "CmdOrCtrl+S", "saveDraft"),
            action("Import…", "CmdOrCtrl+I", "open"),
            action("Export pack…", "CmdOrCtrl+Shift+S", "export"),
            {
              label: "Show drafts folder",
              click: () => shell.openPath(folder),
            },
            { type: "separator" },
            { role: mac ? "close" : "quit" },
          ],
        },
        { role: "editMenu" },
        {
          label: "View",
          submenu: [
            { role: "resetZoom" },
            { role: "zoomIn" },
            { role: "zoomOut" },
            { role: "togglefullscreen" },
          ],
        },
        { role: "windowMenu" },
      ]),
    );
    open();
    app.on("activate", () => {
      if (!BrowserWindow.getAllWindows().length) open();
    });
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
