const { contextBridge, ipcRenderer } = require("electron");
const drafts = {};
for (const method of ["save", "load", "list", "put"])
  drafts[method] = (...args) => {
    const result = ipcRenderer.sendSync("draft", method, ...args);
    if (result.error) throw Error(result.error);
    return result.value;
  };
drafts.commands = (callback) =>
  ipcRenderer.on("command", (_, key) => callback(key));
contextBridge.exposeInMainWorld("packDesktop", drafts);
