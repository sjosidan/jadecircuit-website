const fs = require("node:fs"), path = require("node:path"), os = require("node:os");
const crypto = require("node:crypto"), http = require("node:http");
const run = require("node:util").promisify(require("node:child_process").execFile);
const qr = require("qrcode-generator");
function code(url) {
  const q = qr(0, "M");
  q.addData(url);
  q.make();
  return q.createDataURL(5, 20);
}
function addresses() {
  return Object.entries(os.networkInterfaces()).flatMap(([name, entries]) =>
    entries.filter(e => !e.internal && e.family === "IPv4" &&
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(e.address))
      .map(e => ({ name, address: e.address })))
    .sort((a,b) => Number(/wi-?fi|wlan/i.test(b.name)) - Number(/wi-?fi|wlan/i.test(a.name)));
}
async function wifi(file, address, ttl = 15 * 60 * 1000) {
  const token = "/" + crypto.randomBytes(24).toString("hex") + "/study.quizpack";
  const server = http.createServer((req, res) => {
    if (req.url !== token || !["GET","HEAD"].includes(req.method)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": 'attachment; filename="study.quizpack"',
      "Content-Length": file.size,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    const stream = fs.createReadStream(file.path);
    res.on("close", () => stream.destroy());
    stream.on("error", () => res.destroy()).pipe(res);
  });
  await new Promise((ok, fail) => server.once("error", fail).listen(0, address, ok));
  const url = "http://" + address + ":" + server.address().port + token;
  const stop = () => {
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
  };
  const timer = setTimeout(stop, ttl);
  return { stop, url, qr: code(url), expires: Date.now() + ttl };
}
async function gh(...args) {
  const env = { ...process.env, GH_HOST: "github.com", GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1" };
  for (const k of ["GH_TOKEN","GITHUB_TOKEN","GH_REPO","GH_ENTERPRISE_TOKEN","GITHUB_ENTERPRISE_TOKEN"]) delete env[k];
  try {
    const binary = process.platform === "darwin" ?
      ["/opt/homebrew/bin/gh","/usr/local/bin/gh"].find(p => fs.existsSync(p)) : null;
    const { stdout } = await run(binary || "gh", args, { windowsHide: true, env,
      timeout: 600000, maxBuffer: 3 * 1024 * 1024 });
    return stdout;
  } catch (e) {
    if (e.code === "ENOENT") throw Error("Install GitHub CLI and run gh auth login first.");
    throw Error("GitHub could not complete " + args.slice(0,2).join(" ") +
      ". Check gh auth status, repository access and connectivity. Check Releases for a pending draft before retrying.");
  }
}
// Pack Studio emits a ZIP. Harmony's user-pack importer reads a v2 drills document.
function harmonyFile(file, doc) {
  if (!file.meta.archive || !doc.drills.cards.length || file.size > 70 * 1024 * 1024) return;
  const { cards, sets, topics } = doc.drills;
  const topic = { ...topics[0], id:file.meta.id + "-topic", title:file.meta.title };
  delete topic.art;
  const needed = new Set(cards.flatMap(c => [c.img,c.imgReveal,c.audio,c.audioReveal]).filter(Boolean));
  const assets = require("fflate").unzipSync(fs.readFileSync(file.path), {
    filter: e => needed.has(e.name),
  });
  const media = {};
  for (const key of needed) {
    if (!assets[key]) return;
    media[key] = Buffer.from(assets[key]).toString("base64");
  }
  const bytes = Buffer.from(JSON.stringify({
    kind:"quizready-study-pack",formatVersion:2,pack:file.meta,topic,
    sets:sets.map(s => ({...s,topicId:topic.id})),
    cards:cards.map(({question,answer,...c}) => ({...c,q:question,a:answer})),media,
  }));
  if (bytes.length > 95 * 1024 * 1024) return;
  const dest = path.join(path.dirname(file.path),"harmony.quizpack");
  fs.writeFileSync(dest,bytes);
  return {path:dest,size:bytes.length,sha256:crypto.createHash("sha256").update(bytes).digest("hex")};
}
async function checkRepository(repo, cli = gh, owner) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(repo))
    throw Error("Enter only the repository name in your own account.");

  const api = async endpoint => JSON.parse(await cli("api", endpoint));
  const me = await api("user");
  if (owner && owner !== me.login) throw Error("GitHub account changed. Connect the repository again.");
  const slug = me.login + "/" + repo;
  const base = "repos/" + slug;
  const info = await api(base);
  if (!me.id || info.owner.id !== me.id || info.owner.type !== "User" ||
      info.full_name.toLowerCase() !== slug.toLowerCase() || !info.permissions?.push ||
      info.visibility !== "public" || info.fork || info.archived || !info.default_branch)
    throw Error("Choose a public, non-fork repository owned by the signed-in user.");
  const latest = async () => (await api(base + "/releases?per_page=100"))
    .find(r => !r.draft && !r.prerelease);
  const last = await latest();
  let packs = [];
  if (last) {
    const asset = last.assets.find(a => a.name === "catalog.json");
    if (!asset || !last.tag_name.startsWith("qr-library-") || asset.size > 2097152)
      throw Error("Use a dedicated repository with no unrelated releases.");
    const catalog = JSON.parse(await cli("api", base + "/releases/assets/" + asset.id,
      "-H", "Accept: application/octet-stream"));
    if (catalog.kind !== "quizready-pack-catalog" || catalog.formatVersion !== 1 || !Array.isArray(catalog.packs))
      throw Error("Invalid existing catalogue. Nothing was published.");
    packs = catalog.packs;
  }
  return {slug, latest, last, packs};
}
async function publish(file, repo, confirm, cli = gh, owner) {
  if (/^quizready-/i.test(file.meta.id)) throw Error("Create a separate personal pack ID before publishing.");
  const {slug, latest, last, packs} = await checkRepository(repo,cli,owner);
  if (packs.some(p => p.id === file.meta.id && p.version >= file.meta.version))
      throw Error("Release a higher version of this pack.");
  if (!await confirm(slug)) return null;
  const stamp = new Date().toISOString();
  const tag = "qr-library-" + stamp.replace(/\D/g,"") + "-" + crypto.randomBytes(4).toString("hex");
  const home = "https://github.com/" + slug + "/releases/";
  const entry = { ...file.meta, size: file.size, sha256: file.sha256,
    url: home + "download/" + tag + "/study.quizpack" };
  if (file.harmony) entry.harmony = { ...entry, archive:false, size:file.harmony.size,
    sha256:file.harmony.sha256, url:home + "download/" + tag + "/harmony.quizpack" };
  const catalog = {kind:"quizready-pack-catalog", formatVersion:1, updated:stamp,
    packs:[entry, ...packs.filter(p => p.id !== entry.id)]};
  const out = path.join(path.dirname(file.path), "catalog.json");
  const json = JSON.stringify(catalog);
  if (Buffer.byteLength(json) > 2097152) throw Error("Catalogue exceeds 2 MB.");
  fs.writeFileSync(out, json);
  await cli("release","create",tag,"--repo",slug,"--draft","--title",
    entry.title + " v" + entry.version,"--notes",file.note || "QuizReady study library",file.path,out,...(file.harmony ? [file.harmony.path] : []));
  if ((await latest())?.id !== last?.id) throw Error("Another release appeared. Review the new draft on GitHub.");
  await cli("release","edit",tag,"--repo",slug,"--draft=false","--latest");
  const url = home + "latest/download/catalog.json";
  return { url, qr: code(url), slug };
}
function publisher(app, ipcMain, dialog, window, home) {
  const root = fs.mkdtempSync(path.join(app.getPath("temp"),"studio-release-"));
  let file, share, busy = false, stagingFailed = false;
  function stop() { share?.stop(); share = null; }
  app.on("before-quit", () => { stop(); fs.rmSync(root,{recursive:true,force:true}); });
  ipcMain.handle("pack-distribution", async (e, action, value) => {
    if (!window() || window().isDestroyed() || e.sender !== window().webContents || e.senderFrame?.url !== home)
      throw Error("Invalid Studio window.");
    if(action==="installCLI"||action==="newRepo"){
      await require("electron").shell.openExternal(action==="installCLI"?"https://cli.github.com/":"https://github.com/new");
      return;
    }
    if(action==="account")return JSON.parse(await gh("api","user")).login;
    if(action==="verify"){
      const {slug}=await checkRepository(value);
      await gh("api","repos/"+slug+"/commits?per_page=1","--jq",".[0].sha");
      return slug;
    }
    if (!file)
      throw Error(stagingFailed ? "File saved. Cannot prepare sharing. Check temporary disk space." : "Release a study pack first.");
    if (action === "stop") return stop();
    if (busy) throw Error("A transfer is already starting.");
    busy = true;
    try {
      if (action === "addresses") return {rows:addresses(), archive:file.meta.archive, harmony:!!file.harmony};
      if (action === "wifi" || action === "harmony") {
        if (!addresses().some(x => x.address === value)) throw Error("Select a connected private network.");
        stop();
        if (action === "harmony" && !file.harmony) throw Error("No drill edition available.");
        share = await wifi(action === "harmony" ? file.harmony : file,value);
        const {url,qr,expires} = share;
        return {url,qr,expires};
      }
      if (action === "github") {
        const parts=String(value).split("/");
        if(parts.length!==2||!parts[0])throw Error("Connect a GitHub repository first.");
        return await publish(file,parts[1], async slug =>
        (await dialog.showMessageBox(window(), {
          type:"warning", buttons:["Cancel","Publish publicly"], defaultId:0,cancelId:0,
          message:"Publish " + file.meta.title + " v" + file.meta.version + " to " + slug + "?",
          detail:"Anyone can download the questions, answers, included pictures and release note. Only publish material you can share publicly.",
        })).response === 1,gh,parts[0]);
      }
      throw Error("Unknown destination.");
    } finally { busy = false; }
  });
  function prepare(dest, doc, note) {
    stop();
    file = null;
    const pack = typeof doc === "string" ? JSON.parse(doc) : doc.manifest;
    const m = pack.pack || pack;
    const meta = { id:m.id || m.packId, title:m.title, version:m.version || m.revision,
      author:m.author || "Pack Studio",description:m.description || "",language:m.language || "en",
      license:m.license || "Personal use",tags:m.tags || [],minAppVersion:m.minAppVersion || 1,
      updated:m.updated || new Date().toISOString(),
      cardCount:pack.cards?.length ?? doc.drills?.cards?.length ?? pack.sets?.reduce((n,s)=>n+s.cards.length,0) ?? 0,
      archive:typeof doc !== "string" };
    const target = path.join(root,"study.quizpack");
    fs.copyFileSync(dest,target);
    const hash = crypto.createHash("sha256");
    const fd = fs.openSync(target,"r"), buf = Buffer.alloc(1024*1024);
    try {
      let n;
      while ((n=fs.readSync(fd,buf,0,buf.length,null))) hash.update(buf.subarray(0,n));
    } finally { fs.closeSync(fd); }
    file = { path:target, meta, note, size:fs.statSync(target).size, sha256:hash.digest("hex") };
    file.harmony = harmonyFile(file,doc);
  }
  return (dest, doc, note) => {
    if (busy) throw Error("Wait for publishing to finish.");
    stagingFailed = false;
    try { prepare(dest, doc, note); }
    catch { file = null; stagingFailed = true; }
  };
}
module.exports = { checkRepository, publisher, publish, wifi, harmonyFile };
