const { BrowserWindow } = require("electron");
const paper = require("./paper.js");
module.exports = async function printSheet(model) {
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      javascript: false,
      nodeIntegration: false,
    },
  });
  try {
    await win.loadURL(
      "data:text/html;charset=utf-8," + encodeURIComponent(paper.render(model)),
    );
    const data = await win.webContents.printToPDF({
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: false,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    return data.toString("base64");
  } finally {
    win.destroy();
  }
};
