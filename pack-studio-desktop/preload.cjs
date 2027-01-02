const { contextBridge, ipcRenderer, webUtils } = require("electron");
let selected;
for (const event of ["drop", "change"])
  window.addEventListener(
    event,
    (e) => {
      const file = (e.dataTransfer?.files || e.target.files)?.[0];
      if (file?.name.toLowerCase().endsWith(".quizpack"))
        selected = webUtils.getPathForFile(file);
    },
    true,
  );
const drafts = {
  distribute: (action, value) => ipcRenderer.invoke("pack-distribution", action, value),
  printSheet: (model) => ipcRenderer.invoke("sheet-pdf", model),
  readLibrary: () => ipcRenderer.invoke("read-library", selected),
};
for (const method of [
  "save",
  "load",
  "list",
  "put",
  "history",
  "checkpoint",
  "archive",
  "writePack",
  "search",
  "changes",
  "selection",
  "selectQuestions",
  "venues",
  "series",
  "nextWeek",
  "releaseNight",
  "sourceSets","browseSet","readRows",
  "venueLog",
  "markHosted",
  "unhost",
  "generate",
  "repeats",
  "saveNight",
  "loadNight",
  "nights",
  "deliver",
  "showExport",
  "embeddedPicture",
  "block",
])
  drafts[method] = (...args) => {
    const result = ipcRenderer.sendSync("draft", method, ...args);
    if (result.error) throw Error(result.error);
    return result.value;
  };
drafts.commands = (callback) =>
  ipcRenderer.on("command", (_, key) => callback(key));
drafts.ready = () => ipcRenderer.send("studio-ready");
contextBridge.exposeInMainWorld("packDesktop", drafts);
