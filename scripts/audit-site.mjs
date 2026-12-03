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
if(/member\\.html\\?id=/.test(membersPage)&&!allFiles.includes(memberRoute))failures.push("Members directory links to member.html?id= but the route is missing.");
if(/r\\.licenses\\.map\\(/.test(membersPage))failures.push("Members directory maps licenses without a demo-safe fallback.");
for(const file of htmlFiles){
  const html=await readFile(file,"utf8");
  const relative=path.relative(publicDir,file).split(path.sep).join("/");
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
const check=spawnSync(process.execPath,["--input-type=module","--check"],{input:worker,encoding:"utf8"});
if(check.status!==0)failures.push("Worker syntax: "+(check.stderr||check.stdout).trim());
if(failures.length){
  console.error("Site audit failed:");
  for(const failure of failures)console.error(" - "+failure);
  process.exitCode=1;
}else{
  console.log("Site audit passed: "+htmlFiles.length+" HTML pages, local links/assets, inline scripts, and Worker syntax.");
}