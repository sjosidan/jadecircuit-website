const {
  app,
  BrowserWindow,
  Menu,
  ipcMain,
  dialog,
  shell,
} = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const store = require("./storage.cjs");
const name = "QuizReady Pack Studio";
app.setName(name);
if (process.platform === "win32")
  app.setAppUserModelId("com.jadecircuit.quizready.studio");
const home = pathToFileURL(path.join(__dirname, "studio/index.html")).href;
let win, drafts;
const folder = path.join(app.getPath("userData"), "Drafts");
function open() {
  win = new BrowserWindow({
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
            action("Open drafts…", "CmdOrCtrl+O", "drafts"),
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
