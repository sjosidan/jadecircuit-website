// Generate an offline, single-file walkthrough using only the built-in test scenario.
const fs = require("node:fs"),
  path = require("node:path");
const [source, destination] = process.argv.slice(2);
if (!source || !destination)
  throw Error(
    "Supply the desktop test directory and the destination HTML filename.",
  );
const steps = [
  [
    "library",
    "Study packs",
    "Keep the source together",
    "Create a study pack, choose a subject and add a topic. Use sets to separate the material you want to study together. Save a snapshot before a large edit.",
  ],
  [
    "table",
    "Table",
    "Fix a set in one pass",
    "Read prompts next to answers, check possible duplicates and add a shared tag. Selecting a result set can include rows on later pages.",
  ],
  [
    "lists",
    "Lists",
    "Turn rows into study prompts",
    "Paste a table from a spreadsheet. Choose the answer column, add accepted spellings and decide how many entries count. A list can also be the whole pack.",
  ],
  [
    "release",
    "Releases",
    "Send a version to a friend",
    "Check the version number and write a short note. Save the .quizpack and attach it to a message. For a separate library, use Search → Select for a new pack first.",
  ],
  [
    "finder",
    "Search",
    "Pick a round from the library",
    "Open Quiz nights → Add from library. Narrow the results by subject or type, then pick individual cards or sample a number of them. Review the selection before adding it.",
  ],
  [
    "night",
    "Quiz nights",
    "Set the running order",
    "Write the opening instructions, assign points and add a break. Change the background for one round or the entire night. Editing a question here leaves the original card alone.",
  ],
  [
    "slides",
    "Preview",
    "Check the room’s view",
    "Step through the show in order. Check the back row can read each clue and decide when to show the answers. Questions only removes the answer slides from PowerPoint.",
  ],
  [
    "layout3",
    "Picture grid",
    "Number the pictures",
    "This PowerPoint test repeats the Studio logo to check four positions. Use four different pictures in a real round. Studio numbers them continuously across slides.",
  ],
  [
    "layout12",
    "Four choices",
    "Keep the host key separate",
    "Give each clue three distinct wrong answers. Export a host kit for yourself and give teams the blank sheet. Next week choose Reuse format to keep the design and empty the rounds.",
  ],
];
const images = steps.map(
  ([src]) =>
    "data:image/png;base64," +
    fs.readFileSync(path.join(source, src + ".png")).toString("base64"),
);
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pack Studio · A guided tour</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f4f6f2;color:#153532;font:16px/1.5 system-ui,sans-serif}header,footer{display:flex;align-items:center;gap:14px;justify-content:space-between}header{padding:18px 4vw;background:#103b33;color:white}header strong{color:#aef780}main{max-width:1680px;margin:auto;padding:3vw;display:grid;grid-template-columns:minmax(260px,24%) 1fr;gap:3vw}nav{display:grid;gap:3px}button{font:inherit;text-align:left;padding:9px 14px;border:0;border-radius:9px;color:inherit;background:transparent;cursor:pointer}button:hover{background:#d9e7df}button[aria-current],#next{background:#096854;color:white}button:disabled{opacity:.35}h1{font-size:clamp(24px,2vw,35px);line-height:1.15;margin:.8em 0 .5em}p{margin:0 0 1em}img{width:100%;height:auto;max-height:72vh;object-fit:contain;cursor:zoom-in}article{min-width:0}footer{margin-top:14px}dialog{width:98vw;padding:0;border:0;background:white}dialog img{max-height:none;cursor:zoom-out;display:block}dialog::backdrop{background:#052a28df}small{color:#49635c}@media(max-width:850px){main{display:block}nav{display:flex;overflow:auto}nav button{white-space:nowrap}}</style>
<header><b>QuizReady &nbsp; / &nbsp; Pack Studio</b><strong>Tour · 1.3.1</strong></header>
<main><aside><nav aria-label="Tour sections"></nav><section aria-live="polite"><h1></h1><p></p></section></aside><article><img id="screen" tabindex="0" role="button" aria-label="Enlarge screenshot"><footer><button id="prev">← Back</button><small>Use ← and → or click an image to enlarge</small><button id="next">Next →</button></footer></article></main><dialog><img id="zoom" alt="Enlarged example"></dialog>
<script>
const steps=${JSON.stringify(steps)},images=${JSON.stringify(images)},get=s=>document.querySelector(s),nav=get('nav'),dialog=get('dialog');
let index=0;
steps.forEach((row,i)=>{const b=document.createElement('button');b.textContent=(i+1)+'   '+row[1];b.onclick=()=>show(i);nav.append(b)});
function show(i){
index=Math.max(0,Math.min(i,steps.length-1));
Array.from(nav.children).forEach((btn,j)=>{if(index===j)btn.setAttribute('aria-current','step');else btn.removeAttribute('aria-current')});
const row=steps[index];get('h1').textContent=row[2];get('p').textContent=row[3];get('#screen').src=images[index];get('#screen').alt=row[1];get('#zoom').src=images[index];get('#prev').disabled=!index;get('#next').textContent=index===steps.length-1?'Start again':'Next →';
}
get('#prev').onclick=()=>show(index-1);get('#next').onclick=()=>show((index+1)%steps.length);get('#screen').onclick=()=>dialog.showModal();dialog.onclick=()=>dialog.close();
document.onkeydown=e=>{if(e.key==='ArrowRight')show(index+1);if(e.key==='ArrowLeft')show(index-1);if(e.key==='Enter'&&e.target===get('#screen'))dialog.showModal()};show(0);
</script></html>`;
fs.writeFileSync(destination, html);
