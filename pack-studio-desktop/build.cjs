const fs = require("node:fs"),
  path = require("node:path"),
  icons = require("png2icons");
const meta = require("./package.json");
const target = path.join(__dirname, "build", "app");
const studio = path.join(target, "studio");
const platform = process.platform;
const arch = process.argv[2] || process.arch;
async function build() {
  const { packager } = await import("@electron/packager");
  fs.mkdirSync(target, { recursive: true });
  fs.cpSync("../public/quizready/studio", studio, { recursive: true });
  fs.writeFileSync(
    path.join(studio, "demo.js"),
    'const example=[{q:"What is the capital of Japan?",a:"Tokyo",explanation:"The city was formerly called Edo.",tags:"Asia, capitals"},{q:"What is the capital of Sweden?",a:"Stockholm",tags:"Europe, capitals"}];',
  );
  for (const dep of ["fflate", "yauzl", "pend", "qrcode-generator"])
    fs.cpSync(
      path.join("node_modules", dep),
      path.join(target, "node_modules", dep),
      { recursive: true },
    );
  for (const f of [
    "library.cjs",
    "main.cjs",
    "publish.cjs",
    "preload.cjs",
    "storage.cjs",
    "desktop.js",
    "lists.js",
    "catalog.cjs",
    "host.js",
    "print.cjs",
    "weekly.cjs",
    "power-template.js",
    "weekly-ui.js",
    "paper.js",
    "night.js",
    "projector.js",
    "finder.js",
    "workspace.css",
    "grid-editor.js",
    "explorer.js",
    "side.js",
    "side.css",
    "explorer.css",
    "desktop.css",
    "book.js",
    "categories.js",
  ])
    fs.copyFileSync(f, path.join(target, f));
  fs.copyFileSync(
    "../public/quizready/launch/icon.png",
    path.join(target, "icon.png"),
  );
  const icon = fs.readFileSync(path.join(target, "icon.png"));
  const iconPath = path.resolve(
    "build",
    platform === "darwin" ? "icon.icns" : "icon.ico",
  );
  fs.writeFileSync(
    iconPath,
    platform === "darwin"
      ? icons.createICNS(icon, icons.BICUBIC, 0)
      : icons.createICO(icon, icons.BICUBIC, 0, true, true),
  );
  fs.copyFileSync(
    "node_modules/pptxgenjs/dist/pptxgen.bundle.js",
    path.join(target, "pptxgen.bundle.js"),
  );
  fs.copyFileSync(
    "node_modules/pptxgenjs/LICENSE",
    path.join(target, "PptxGenJS-LICENSE"),
  );
  const html = path.join(studio, "index.html");
  fs.writeFileSync(
    html,
    fs
      .readFileSync(html, "utf8")
      .replace("City skylines", "World capitals")
      .replace(
        "</html>",
        '<link rel="stylesheet" href="../desktop.css"><script src="../categories.js"></script><script src="../book.js"></script><script src="../lists.js"></script><link rel="stylesheet" href="../workspace.css"><script src="../pptxgen.bundle.js"></script><script src="../paper.js"></script><script src="../weekly-ui.js"></script><script src="../night.js"></script><script src="../power-template.js"></script><script src="../projector.js"></script><script src="../finder.js"></script><link rel="stylesheet" href="../side.css"><script src="../side.js"></script><script src="../host.js"></script><script src="../grid-editor.js"></script><link rel="stylesheet" href="../explorer.css"><script src="../explorer.js"></script><script src="../desktop.js"></script></html>',
      ),
  );
  const { name, productName, version, main } = meta;
  fs.writeFileSync(
    path.join(target, "package.json"),
    JSON.stringify({ name, productName, version, main }),
  );
  console.log(
    await packager({
      dir: target,
      out: "dist",
      platform,
      arch,
      name: productName,
      icon: iconPath,
      appBundleId: "com.jadecircuit.quizready.studio",
      electronVersion: meta.devDependencies.electron,
      overwrite: true,
      asar: true,
      prune: false,
    }),
  );
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
