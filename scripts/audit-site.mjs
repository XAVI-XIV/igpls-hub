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
  const start=runtime.indexOf("/* IGPLS global theme particle layer v4:");
  const end=runtime.indexOf("window.IGPLS_MODULES['auth-core']=(()=>{",start);
  if(start<0||end<start)throw new Error("Current DOM particle engine block boundaries missing.");
  const source=runtime.slice(start,end);
  const events=new Map(),storage=new Map([["igpls.theme","winter"]]);
  const body={
    children:[],
    querySelector(selector){return this.children.find(node=>selector===":scope > .igpls-theme-particles"&&node.className==="igpls-theme-particles")||null},
    prepend(node){node.parentElement=this;this.children.unshift(node)}
  };
  const document={
    body,hidden:false,readyState:"complete",
    documentElement:{dataset:{theme:"winter"}},
    createElement(tag){return {tagName:tag.toUpperCase(),className:"",style:{},parentElement:null,attributes:{},innerHTML:"",setAttribute(k,v){this.attributes[k]=v}}},
    addEventListener(name,fn){events.set(name,fn)}
  };
  const window={addEventListener(){}};
  const sandbox={
    window,document,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))},
    console:{warn(){}}
  };
  vm.runInNewContext(source,sandbox,{timeout:1500});
  const api=window.IGPLS_THEME;
  if(!api||api.getTheme()!=="winter")throw new Error("Theme API did not initialize with the saved theme.");
  const layer=body.querySelector(":scope > .igpls-theme-particles");
  if(!layer||layer.tagName!=="DIV"||layer.attributes["aria-hidden"]!=="true")throw new Error("Decorative particle layer was not attached correctly.");
  if(!layer.innerHTML.includes("igpls-particle-drift--a")||!layer.innerHTML.includes("igpls-particle-drift--b"))throw new Error("Particle drift planes are missing.");
  for(const theme of ["ume","winter","catacomb"]){
    api.setTheme(theme);
    if(api.getTheme()!==theme||document.documentElement.dataset.theme!==theme||storage.get("igpls.theme")!==theme)throw new Error("Theme transition failed: "+theme);
    if(body.children.length!==1)throw new Error("Particle layer was duplicated during theme switching.");
  }
  api.setTheme("invalid-theme");
  if(api.getTheme()!=="ume")throw new Error("Invalid theme fallback failed.");
}
try{testParticleLifecycle();}catch(error){failures.push("Particle lifecycle test: "+error.message);}
const glassCss=await readFile(path.join(publicDir,"css","glass-surfaces.css"),"utf8").catch(()=> "");
const styleCss=await readFile(path.join(publicDir,"css","style.css"),"utf8").catch(()=> "");
if(!glassCss.includes("body>canvas.igpls-particle-layer")||!glassCss.includes("z-index:1!important")||!glassCss.includes("z-index:2!important")||!glassCss.includes("isolation:isolate"))failures.push("Particle engine layer contract missing: backdrop < canvas < app/login shell.");
if(!glassCss.includes("body::before")||!glassCss.includes("z-index:-1!important")||!glassCss.includes(".login-shell"))failures.push("Theme backdrop or login-shell stacking rule is missing.");
if(/igpls-ume-petals|igpls-winter-snow/.test(styleCss+glassCss+runtime))failures.push("Legacy separate petal/snow layers must not coexist with the unified canvas.");
if(!runtime.includes("igplsParticleEnsureLayer")||!runtime.includes("igplsParticleSetTheme")||!runtime.includes("IGPLS_THEME={setTheme:igplsSetTheme,getTheme:igplsParticleThemeNow")||!["ume","winter","catacomb"].every(theme=>runtime.includes("'"+theme+"'"))||!["ume","winter","catacomb"].every(theme=>styleCss.includes('html[data-theme="'+theme+'"] .igpls-theme-particles')&&styleCss.includes("igpls-"+(theme==="catacomb"?"ash":theme==="winter"?"winter":"ume")+"-drift-a")))failures.push("DOM particle layer or one of its theme-specific CSS renderers is missing.");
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
const navBlock=runtime.slice(runtime.indexOf("function renderShell"),runtime.indexOf("async function applyBlackout"));
if(!navBlock.includes("sidebar.insertBefore(sidebarScroll,sidebarBottom)"))failures.push("Navigation mode regression: sidebar nav must be restored before sidebar bottom controls.");
if(!navBlock.includes("topNavLinks.append(sidebarScroll)"))failures.push("Navigation mode regression: sidebar nav must be reattached whenever top-bar mode is selected.");
if(!navBlock.includes("sidebar.insertBefore(sidebarScroll,sidebarBottom)")||!navBlock.includes("topNavLinks.append(sidebarScroll)"))failures.push("Navigation mode regression: both layouts must explicitly reparent the navigation element.");
if(!navBlock.includes("function updateTopbarLayout()")||!navBlock.includes("new ResizeObserver(scheduleTopbarLayout)")||!navBlock.includes("document.body.classList.remove('nav-topbar-compact')"))failures.push("Navigation regression: top-bar must stay horizontal and recalculate after viewport changes.");
if(navBlock.includes("document.body.classList.toggle('nav-topbar-compact',compact)")||navBlock.includes("const navWidth=sidebarScroll.scrollWidth"))failures.push("Navigation regression: viewport changes must not turn the top-bar into a dropdown/sidebar.");
if(!navBlock.includes("topNavLinks.addEventListener('transitionend'")||!navBlock.includes("topNavLinks.scrollBy({left:rect.right-rail.right+edge,behavior:'smooth'})"))failures.push("Navigation regression: expanding labels must scroll into view instead of clipping.");
if(!navBlock.includes("[topNavigation,topNavBrand,topNavControls,sidebarScroll].forEach(element=>topNavResizeObserver.observe(element))"))failures.push("Navigation regression: ResizeObserver must not observe elements reflowed by the breakpoint.");
if(!styleCss.includes("body.nav-topbar .top-nav-brand:hover span")||!styleCss.includes("body.nav-topbar .top-nav-links .nav a:hover .nav-label")||!styleCss.includes("max-width:190px!important")||!styleCss.includes("flex-basis .28s cubic-bezier"))failures.push("Navigation regression: icon labels must animate open to the right and push neighboring items.");
if(styleCss.lastIndexOf("body.nav-topbar.nav-topbar-compact .top-nav-links{display:flex!important")<styleCss.lastIndexOf("body.nav-topbar.nav-topbar-compact .top-nav-links{display:none!important;position:absolute"))failures.push("Navigation regression: legacy compact dropdown rules must be overridden by the horizontal label layout.");
if(!styleCss.includes("body.nav-topbar .top-nav-controls>.settings-popover.hidden{display:none!important}"))failures.push("Navigation regression: settings popover must remain a separate overlay, not a navbar item.");
if(!styleCss.includes(".hero h1{font-size:28px;line-height:1.12")||!styleCss.includes(".stat{padding:16px}")||!styleCss.includes(".card{padding:16px}")||!styleCss.includes(".table th,.table td{padding:10px 9px;font-size:12px}"))failures.push("Compact content design system rules are missing.");
if(!styleCss.includes("IGPOLS MODERN PAGE SYSTEM v1")||!styleCss.includes(".content:not(.home-dashboard) .admin-action-grid{grid-template-columns:repeat(4")||!styleCss.includes(".content:not(.home-dashboard) .form-type-grid{grid-template-columns:repeat(3")||!styleCss.includes(".content:not(.home-dashboard) .table tbody tr:hover"))failures.push("Modern page redesign layer is missing required shared page styles.");
if(!styleCss.includes("body.nav-topbar .top-nav-links>.sidebar-scroll{display:flex!important")||!styleCss.includes("body:not(.nav-topbar) .sidebar .sidebar-scroll{display:flex;flex-direction:column"))failures.push("Navigation mode regression: navigation must have explicit horizontal top-bar and vertical sidebar layout rules.");
if(navBlock.includes("topNavLinks.querySelectorAll('[id]').forEach"))failures.push("Navigation mode regression: removing nav IDs breaks admin dropdown controls.");
if(!navBlock.includes("sidebarBottom.append(settingsToggle,logoutButton)"))failures.push("Navigation mode regression: settings/logout controls must be restored without invalid insertBefore anchors.");
if(!navBlock.includes("document.querySelectorAll('.nav a').forEach(a=>a.addEventListener('click',closeSidebar))"))failures.push("Navigation mode regression: links moved to top bar must retain navigation click handlers.");
const worker=await readFile(path.join(root,"src/index.js"),"utf8");
if(!worker.includes("style.css?v=nav-hover-expand-v1"))failures.push("Worker must cache-bust the shared compact content stylesheet.");
const homeHtml=await readFile(path.join(publicDir,"home.html"),"utf8").catch(()=> "");
for(const cls of ["home-dashboard","home-hero","home-metrics","home-license-row","home-news-row","home-quick-grid","data-home-siat"])if(!homeHtml.includes(cls))failures.push("Home dashboard redesign missing required markup: "+cls);
if(homeHtml.includes("\\${"))failures.push("Home dashboard contains escaped template interpolation that would render JavaScript expressions as raw text.");
for(const rule of [".home-dashboard .home-metrics{display:grid;grid-template-columns:repeat(6", ".home-dashboard .home-columns{display:grid", ".home-dashboard .home-quick-grid{display:grid", ".home-dashboard .home-hero{position:relative"])if(!styleCss.includes(rule))failures.push("Home dashboard design rule missing: "+rule);

if(!worker.includes("particles-engine-v9"))failures.push("Worker cache-bust version must be updated for the particle runtime.");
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