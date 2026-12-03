import { readdir, readFile, access } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const publicDir = path.join(root, "public");
const failures = [];
async function walk(dir){
  const entries = await readdir(dir,{withFileTypes:true});
  const files=[];
  for(const entry of entries){
    const full=path.join(dir,entry.name);
    if(entry.isDirectory())files.push(...await walk(full));
    else files.push(full);
  }
  return files;
}
const allFiles=await walk(publicDir);
const htmlFiles=allFiles.filter(file=>file.endsWith(".html"));
const memberRoute=path.join(publicDir,"member.html");
try{await access(memberRoute);}catch{failures.push("Missing dynamic member detail route: public/member.html");}
const membersPage=await readFile(path.join(publicDir,"members.html"),"utf8").catch(()=> "");
if(membersPage.includes("member.html?id=")&&!allFiles.includes(memberRoute))failures.push("Members directory links to member.html?id= but the route is missing.");
if(membersPage.includes("r.licenses.map("))failures.push("Members directory maps licenses without a demo-safe fallback.");
const runtimePath=path.join(publicDir,"js","igpls-runtime-27stable.js");
const runtime=await readFile(runtimePath,"utf8").catch(()=> "");
try{new vm.Script(runtime,{filename:"public/js/igpls-runtime-27stable.js"});}catch(error){failures.push("Particle/runtime JS syntax: "+error.message);}
function testParticleLifecycle(){
  const start=runtime.indexOf("/* IGPLS particle engine v2:");
  const end=runtime.indexOf("window.IGPLS_MODULES['auth-core']=(()=>{",start);
  if(start<0||end<start)throw new Error("Particle engine block boundaries missing.");
  const source=runtime.slice(start,end);
  const events=new Map(),frames=new Map(),storage=new Map([["igpls.theme","winter"]]);
  let frameId=0;
  const canvasContext=new Proxy({}, {get:()=>()=>{}});
  const body={children:[],appendChild(node){node.parentElement=this;this.children.push(node)}};
  const document={
    body,hidden:false,readyState:"complete",
    documentElement:{dataset:{theme:"winter"}},
    createElement(tag){return {tagName:tag.toUpperCase(),className:"",style:{},parentElement:null,width:0,height:0,attributes:{},setAttribute(k,v){this.attributes[k]=v},getContext(){return canvasContext}}},
    addEventListener(name,fn){events.set(name,fn)}
  };
  const window={addEventListener(){},matchMedia(){return {matches:false,addEventListener(){}}}};
  class MutationObserver{constructor(fn){this.fn=fn}observe(){}}
  const sandbox={
    window,document,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))},
    MutationObserver,matchMedia:()=>({matches:false,addEventListener(){}}),
    innerWidth:1280,innerHeight:720,devicePixelRatio:1.5,
    requestAnimationFrame(fn){const id=++frameId;frames.set(id,fn);return id},
    cancelAnimationFrame(id){frames.delete(id)},
    console:{warn(){}}
  };
  const runFrame=()=>{const entry=frames.entries().next().value;if(entry){frames.delete(entry[0]);entry[1](frameId*16)}};
  vm.runInNewContext(source,sandbox,{timeout:1500});
  const api=window.IGPLS_THEME;
  if(!api||api.getTheme()!=="winter")throw new Error("Theme API did not initialize.");
  const canvas=body.children.find(x=>x.className==="igpls-particle-layer");
  if(!canvas||canvas.width!==1920||canvas.height!==1080)throw new Error("Canvas was not attached and sized correctly.");
  for(const theme of ["winter","ume","catacomb"]){
    api.setTheme(theme);
    if(api.getTheme()!==theme||storage.get("igpls.theme")!==theme)throw new Error("Theme transition failed: "+theme);
    runFrame();
  }
  document.hidden=true;events.get("visibilitychange")();
  if(frames.size)throw new Error("Animation frame continued while the document was hidden.");
  document.hidden=false;events.get("visibilitychange")();
  if(!frames.size)throw new Error("Animation did not resume when the document became visible.");
}
try{testParticleLifecycle();}catch(error){failures.push("Particle lifecycle test: "+error.message);}
const glassCss=await readFile(path.join(publicDir,"css","glass-surfaces.css"),"utf8").catch(()=> "");
const styleCss=await readFile(path.join(publicDir,"css","style.css"),"utf8").catch(()=> "");
if(!glassCss.includes("body>canvas.igpls-particle-layer")||!glassCss.includes("z-index:1!important")||!glassCss.includes("z-index:2!important")||!glassCss.includes("isolation:isolate"))failures.push("Particle engine layer contract missing: backdrop < canvas < app/login shell.");
if(!glassCss.includes("body::before")||!glassCss.includes("z-index:-1!important")||!glassCss.includes(".login-shell"))failures.push("Theme backdrop or login-shell stacking rule is missing.");
if(/igpls-ume-petals|igpls-winter-snow/.test(styleCss+glassCss+runtime))failures.push("Legacy separate petal/snow layers must not coexist with the unified canvas.");
if(!runtime.includes("igplsParticleConfig")||!runtime.includes("igplsParticleDraw")||!runtime.includes("requestAnimationFrame")||!["ume","winter","catacomb"].every(theme=>runtime.includes("'"+theme+"'")))failures.push("Unified particle engine is missing a theme renderer or animation lifecycle.");
if(!glassCss.includes("--glass-card")||!glassCss.includes("backdrop-filter"))failures.push("Theme glass surfaces are missing translucent backdrop styling.");
for(const part of runtime.split("nav('").slice(1)){
  const page=part.split("'")[0];
  if(!page.endsWith(".html"))continue;
  const target=path.join(publicDir,page);
  try{await access(target);}catch{failures.push("Missing runtime-generated navigation page: "+page);}
}
for(const file of htmlFiles){
  const html=await readFile(file,"utf8");
  const relative=path.relative(publicDir,file).split(path.sep).join("/");
  if(relative!=="404.html"&&!html.includes("igpls-runtime-27stable.js"))failures.push("Particle runtime is not loaded by "+relative);
  let scriptIndex=0;
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(/\bsrc\s*=/.test(match[1]))continue;
    const source=match[2].trim();
    if(!source)continue;
    scriptIndex++;
    try{new vm.Script(source,{filename:relative+"#inline-"+scriptIndex});}
    catch(error){failures.push("JS syntax "+relative+" inline script "+scriptIndex+": "+error.message);}
  }
  for(const match of html.matchAll(/(?:href|src)\s*=\s*["']([^"'<>]+)["']/gi)){
    const ref=match[1].trim();
    if(!ref||ref.startsWith("#")||ref.startsWith("//")||/^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(ref)||ref.includes("\${"))continue;
    let pathname;
    try{pathname=new URL(ref,"https://audit.invalid/"+relative).pathname;}
    catch{failures.push("Invalid URL reference in "+relative+": "+ref);continue;}
    const decoded=decodeURIComponent(pathname.replace(/^\/+/,""));
    const target=path.join(publicDir,decoded);
    const candidates=[target];
    if(pathname.endsWith("/"))candidates.push(path.join(target,"index.html"));
    else if(!path.extname(pathname))candidates.push(target+".html",path.join(target,"index.html"));
    let found=false;
    for(const candidate of candidates){try{await access(candidate);found=true;break;}catch{}}
    if(!found)failures.push("Missing local asset/page in "+relative+": "+ref);
  }
}
const worker=await readFile(path.join(root,"src/index.js"),"utf8");
if(!worker.includes("particles-engine-v8"))failures.push("Worker cache-bust version must be updated for the particle runtime.");
for(const header of ["X-Content-Type-Options","Referrer-Policy","X-Frame-Options","Permissions-Policy","Content-Security-Policy","Strict-Transport-Security"])if(!worker.includes(header))failures.push("Worker missing security header: "+header);
const check=spawnSync(process.execPath,["--input-type=module","--check"],{input:worker,encoding:"utf8"});
if(check.status!==0)failures.push("Worker syntax: "+(check.stderr||check.stdout).trim());
if(failures.length){
  console.error("Site audit failed:");
  for(const failure of failures)console.error(" - "+failure);
  process.exitCode=1;
}else{
  console.log("Site audit passed: "+htmlFiles.length+" HTML pages, local links/assets, inline scripts, and Worker syntax.");
}