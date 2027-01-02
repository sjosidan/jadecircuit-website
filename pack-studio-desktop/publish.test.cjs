const {test}=require("node:test"), assert=require("node:assert/strict");
const fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const {wifi,publish,harmonyFile}=require("./publish.cjs");
function fixture(t) {
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"studio-test-"));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const file={path:path.join(folder,"study.quizpack"),meta:{id:"studio-one",version:2,title:"Mine"},size:5,sha256:"a".repeat(64)};
  fs.writeFileSync(file.path,"hello");
  return file;
}
test("transfer serves only a capability URL until stopped",async t=>{
 const file=fixture(t), host=await wifi(file,"127.0.0.1");
 t.after(host.stop);
 assert.match(host.qr,/^data:image/);
 assert.equal((await fetch(new URL("/",host.url))).status,404);
 assert.equal((await fetch(host.url,{method:"POST"})).status,404);
 assert.equal(await (await fetch(host.url)).text(),"hello");
 host.stop();
 await assert.rejects(fetch(host.url));
});
test("only verified owner may publish and a new catalogue retains previous packs",async t=>{
 const file=fixture(t), writes=[];
 const repo={full_name:"me/packs",visibility:"public",owner:{id:9,type:"User"},permissions:{push:true},default_branch:"main",size:1};
 const cli=async (...args)=>{
  if(args[0]!=="api"){writes.push(args);return ""}
  if(args[1]==="user")return '{"id":1,"login":"me"}';
  if(args[1].includes("/assets/"))return JSON.stringify({kind:"quizready-pack-catalog",formatVersion:1,packs:[{id:"older",version:4},{id:"studio-one",version:1}]});
  if(args[1].includes("?"))return JSON.stringify([{id:3,tag_name:"qr-library-a",assets:[{id:44,name:"catalog.json"}]}]);
  return JSON.stringify(repo)
 };
 const go=()=>publish(file,"packs",()=>true,cli);
 await assert.rejects(publish(file,"someone/packs",()=>true,cli));
 await assert.rejects(go());
 repo.owner.id=1;
 assert.equal((await require("./publish.cjs").checkRepository("packs",cli)).slug,"me/packs");
 await assert.rejects(publish(file,"packs",()=>true,cli,"another"),/account changed/);
 await publish(file,"packs",()=>false,cli);
 file.meta.version=1; await assert.rejects(go());
 file.meta.version=2;
 assert.equal(writes.length,0);
 file.meta.archive=true;
 const image=Buffer.from("sample");
 fs.writeFileSync(file.path,require("fflate").zipSync({"media/p.png":image}));
 file.harmony=harmonyFile(file,{drills:{topics:[{id:"old"}],sets:[{id:"set",topicId:"old"}],
  cards:[{question:"Q",answer:"A",img:"media/p.png",setId:"set"}]}});
 const companion=JSON.parse(fs.readFileSync(file.harmony.path));
 assert.equal(companion.media["media/p.png"],image.toString("base64"));
 assert.equal(companion.cards[0].q,"Q");
 assert.equal(companion.sets[0].topicId,companion.topic.id);
 const result=await go();
 assert.ok(writes[0].includes(file.harmony.path));
 assert.equal(result.url,"https://github.com/me/packs/releases/latest/download/catalog.json");
 assert.deepEqual(writes.map(a=>a[1]),["create","edit"]);
 const cat=JSON.parse(fs.readFileSync(path.join(path.dirname(file.path),"catalog.json")));
 assert.equal(cat.packs[0].harmony.sha256,file.harmony.sha256);
 assert.deepEqual(cat.packs.map(p=>p.version),[2,4]);
 file.meta.id="quizready-general"; await assert.rejects(go());
});
