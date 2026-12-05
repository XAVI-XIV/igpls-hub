window.IGPLS_MODULES=Object.create(null);

/* IGPLS global theme particle layer v4: one page-background layer, not per-control overlays. */
const IGPLS_THEME_KEY='igpls.theme';
const IGPLS_SNOW_KEY='igpls.snowflakes';
function igplsSnowEnabled(){try{return localStorage.getItem(IGPLS_SNOW_KEY)==='1'}catch{return false}}
function igplsParticleRender(layer){
  if(igplsSnowEnabled()){
    layer.classList.add('igpls-particles-snow-mode');
    const flakes=Array.from({length:42},(_,i)=>{const size=(Math.random()*13+5).toFixed(1),x=(Math.random()*100).toFixed(2),y=(Math.random()*100).toFixed(2),rot=(Math.random()*360).toFixed(1),dur=(Math.random()*24+18).toFixed(1),delay=(-Math.random()*dur).toFixed(1),drift=(Math.random()*90-45).toFixed(1),opacity=(Math.random()*.42+.22).toFixed(2);return '<span class="igpls-snowflake" style="--snow-x:'+x+'%;--snow-y:'+y+'%;--snow-size:'+size+'px;--snow-rotation:'+rot+'deg;--snow-duration:'+dur+'s;--snow-delay:'+delay+'s;--snow-drift:'+drift+'px;--snow-opacity:'+opacity+'"></span>'}).join('');
    layer.innerHTML=flakes;
  }else{
    layer.classList.remove('igpls-particles-snow-mode');
    layer.innerHTML='<span class="igpls-particle-drift igpls-particle-drift--a"></span><span class="igpls-particle-drift igpls-particle-drift--b"></span>';
  }
}
function igplsSetSnow(enabled){try{localStorage.setItem(IGPLS_SNOW_KEY,enabled?'1':'0')}catch{};const layer=document.body?.querySelector(':scope > .igpls-theme-particles');if(layer)igplsParticleRender(layer);return Boolean(enabled)}
const IGPLS_THEMES=['ume','winter','catacomb','lapis-blue','lapis-crimson','obsidian-blue','obsidian-red','obsidian-magenta'];
function igplsParticleThemeNow(){const t=document.documentElement.dataset.theme;return IGPLS_THEMES.includes(t)?t:'winter'}
function igplsParticleEnsureLayer(){
  if(!document.body)return;
  const existing=document.body.querySelector(':scope > .igpls-theme-particles');
  if(existing){igplsParticleRender(existing);return;}
  const layer=document.createElement('div');
  layer.className='igpls-theme-particles';
  layer.setAttribute('aria-hidden','true');
  document.body.prepend(layer);
  igplsParticleRender(layer);
}
function igplsParticleSetTheme(theme=igplsParticleThemeNow()){
  const next=IGPLS_THEMES.includes(theme)?theme:'winter';
  document.documentElement.dataset.theme=next;
  igplsParticleEnsureLayer();
  return next;
}
function igplsSetTheme(theme){
  const next=IGPLS_THEMES.includes(theme)?theme:'ume';
  document.documentElement.dataset.theme=next;
  try{localStorage.setItem(IGPLS_THEME_KEY,next)}catch{}
  igplsParticleEnsureLayer();
  return next;
}
function igplsLoadTheme(){
  let saved='winter';
  try{const v=localStorage.getItem(IGPLS_THEME_KEY);if(IGPLS_THEMES.includes(v))saved=v}catch{}
  document.documentElement.dataset.theme=saved;
  return saved;
}
igplsLoadTheme();
window.IGPLS_THEME={setTheme:igplsSetTheme,getTheme:igplsParticleThemeNow,setSnow:igplsSetSnow,getSnow:igplsSnowEnabled};

/* Dedicated ambient layer; keep it separate from body pseudo-elements used by themes. */
function igplsAmbientEnsureLayer(){
  if(!document.body||document.body.querySelector(':scope > .igpls-ambient-light'))return;
  const layer=document.createElement('div');
  layer.className='igpls-ambient-light';
  layer.setAttribute('aria-hidden','true');
  document.body.prepend(layer);
}
function igplsInstallPageTransitions(){
  if(!document.body)return;
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const target=event.target instanceof Element?event.target:null;
    const link=target?.closest('a[href]');
    if(!link||link.hasAttribute('download')||link.target&&link.target.toLowerCase()!=='_self')return;
    let url;
    try{url=new URL(link.href,location.href)}catch{return}
    if(url.origin!==location.origin||!/^https?:$/.test(url.protocol))return;
    if(url.pathname===location.pathname&&url.search===location.search&&url.hash)return;
    event.preventDefault();
    document.body.classList.add('igpls-page-leaving');
    window.setTimeout(()=>location.assign(url.href),120);
  });
  window.addEventListener('pageshow',()=>document.body.classList.remove('igpls-page-leaving'));
}
if(document.body){igplsParticleEnsureLayer();igplsAmbientEnsureLayer();igplsInstallPageTransitions()}
else document.addEventListener('DOMContentLoaded',()=>{igplsParticleEnsureLayer();igplsAmbientEnsureLayer();igplsInstallPageTransitions()},{once:true});

window.IGPLS_MODULES['auth-core']=(()=>{

const cfg=window.IGPLS_CONFIG||{};
const url=String(cfg.supabaseUrl||'').trim();
const key=String(cfg.supabaseAnonKey||'').trim();
const supabaseLib=window.supabase;
const createClient=typeof supabaseLib?.createClient==='function'?supabaseLib.createClient:null;
const configured=Boolean(createClient)&&/^https:\/\/[^\s]+\.supabase\.co$/i.test(url)&&/^(sb_publishable_|eyJ)/.test(key);
const config=cfg;
const isConfigured=configured;
const configError=configured?'':'Supabase nu este configurat corect. Verifică supabaseUrl, supabaseAnonKey și încărcarea bibliotecii Supabase.';
const authClient=configured?createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
return {config: config, isConfigured: isConfigured, configError: configError, authClient: authClient};
})();

window.IGPLS_MODULES['supabase']=(()=>{
const {authClient, isConfigured, configError, config}=window.IGPLS_MODULES['auth-core'];
const APP_TOKEN_KEY='igpls.app_token';
const APP_EXP_KEY='igpls.app_token_exp';
const APP_META_KEY='igpls.app_meta';
const APP_USER_KEY='igpls.app_user_id';
const localHost=['localhost','127.0.0.1'].includes(location.hostname);
const localBypass=localHost&&config.devBypass===true;
const apiEnabled=!localBypass&&config.apiRequired!==false;

function token(){
  return sessionStorage.getItem(APP_TOKEN_KEY)||'';
}

function tokenExp(){
  return Number(sessionStorage.getItem(APP_EXP_KEY)||0);
}

function clearApiSession(){
  sessionStorage.removeItem(APP_TOKEN_KEY);
  sessionStorage.removeItem(APP_EXP_KEY);
  sessionStorage.removeItem(APP_META_KEY);
  sessionStorage.removeItem(APP_USER_KEY);
}

function cachedBootstrap(){
  try{return JSON.parse(sessionStorage.getItem(APP_META_KEY)||'null')}catch{return null}
}

async function readResponse(response){
  const text=await response.text();
  if(!text)return {};
  try{return JSON.parse(text)}catch{return {message:text}};
}

async function ensureApiSession(force=false){
  if(!apiEnabled)return null;
  if(!authClient)throw new Error('Supabase nu este configurat.');
  if(!config.apiBaseUrl)throw new Error('API-ul IGPLS nu este configurat.');
  const {data}=await authClient.auth.getSession();
  const session=data?.session,access=session?.access_token,userId=session?.user?.id;
  if(!access||!userId)throw new Error('Sesiunea Supabase nu există.');
  const cachedUser=sessionStorage.getItem(APP_USER_KEY)||'';
  if(cachedUser!==userId)clearApiSession();
  const cached=cachedBootstrap();
  if(!force&&cachedUser===userId&&token()&&tokenExp()>Date.now()+15000&&cached)return cached;
  const response=await fetch(`${String(config.apiBaseUrl).replace(/\/$/,'')}/v1/bootstrap`,{
    method:'POST',
    headers:{Authorization:`Bearer ${access}`,'Content-Type':'application/json'}
  });
  const body=await readResponse(response);
  if(!response.ok)throw new Error(body?.error?.message||body?.message||'API bootstrap a eșuat.');
  const payload=body?.data||body;
  if(!payload?.app_token||!payload?.expires_at)throw new Error('API bootstrap a returnat o sesiune incompletă.');
  sessionStorage.setItem(APP_TOKEN_KEY,payload.app_token);
  sessionStorage.setItem(APP_EXP_KEY,String(new Date(payload.expires_at).getTime()));
  sessionStorage.setItem(APP_META_KEY,JSON.stringify(payload));
  sessionStorage.setItem(APP_USER_KEY,userId);
  return payload;
}

async function request(path,options={},retry=true){
  if(!apiEnabled)throw new Error('API-ul nu este activ în această sesiune.');
  await ensureApiSession();
  if(!authClient)throw new Error('Supabase nu este configurat.');
  const {data}=await authClient.auth.getSession();
  const access=data?.session?.access_token;
  if(!access)throw new Error('Sesiunea Supabase a expirat.');
  const headers=new Headers(options.headers||{});
  headers.set('Authorization',`Bearer ${access}`);
  headers.set('X-IGPLS-App-Token',token());
  let init={...options,headers};
  const body=options.body;
  if(body instanceof Uint8Array||body instanceof ArrayBuffer||body instanceof Blob){
  }else if(body&&typeof body==='object'){
    headers.set('Content-Type','application/json');
    init={...options,headers,body:JSON.stringify(body)};
  }
  const response=await fetch(`${String(config.apiBaseUrl).replace(/\/$/,'')}${path}`,init);
  const parsed=await readResponse(response);
  if((response.status===401||response.status===403)&&retry){
    clearApiSession();
    await ensureApiSession(true);
    return request(path,init,false);
  }
  if(!response.ok){
    const error=parsed?.error||parsed;
    return {
      data:null,
      error:{
        message:error?.message||'API request failed',
        code:error?.code||String(response.status),
        status:response.status,
        details:error?.details||null,
        hint:error?.hint||null
      }
    };
  }
  return {data:parsed?.data??parsed,error:null};
}

class Query{
  constructor(table){
    this.table=table;
    this.method='select';
    this.payload=null;
    this.filters=[];
    this.ordering=[];
    this.limitValue=null;
    this.offsetValue=null;
    this.selectValue=null;
    this.singleMode=false;
    this.maybeSingleMode=false;
    this.onConflict=null;
  }
  select(fields='*'){this.selectValue=fields||'*';return this}
  eq(field,value){this.filters.push(['eq',field,value]);return this}
  neq(field,value){this.filters.push(['neq',field,value]);return this}
  gte(field,value){this.filters.push(['gte',field,value]);return this}
  lte(field,value){this.filters.push(['lte',field,value]);return this}
  is(field,value){this.filters.push(['is',field,value]);return this}
  in(field,value){this.filters.push(['in',field,Array.isArray(value)?value:[]]);return this}
  order(field,options={}){this.ordering.push([field,options?.ascending!==false]);return this}
  limit(value){this.limitValue=Number(value);return this}
  range(from,to){
    this.offsetValue=Number(from);
    this.limitValue=Number(to)-Number(from)+1;
    return this;
  }
  single(){this.singleMode=true;return this}
  maybeSingle(){this.maybeSingleMode=true;return this}
  insert(payload){this.method='insert';this.payload=payload;return this}
  update(payload){this.method='update';this.payload=payload;return this}
  upsert(payload,options={}){
    this.method='upsert';
    this.payload=payload;
    this.onConflict=options?.onConflict||null;
    return this;
  }
  delete(){this.method='delete';return this}
  async execute(){
    const body={
      operation:this.method,
      payload:this.payload,
      filters:this.filters,
      order:this.ordering,
      limit:this.limitValue,
      offset:this.offsetValue,
      select:this.selectValue,
      single:this.singleMode,
      maybeSingle:this.maybeSingleMode,
      onConflict:this.onConflict
    };
    return request(`/v1/data/${encodeURIComponent(this.table)}`,{method:'POST',body});
  }
  then(resolve,reject){return this.execute().then(resolve,reject)}
  catch(reject){return this.execute().catch(reject)}
  finally(fn){return this.execute().finally(fn)}
}

function storageFacade(){
  return {
    from(bucket){
      return {
        async upload(path,file,options={}){
          if(!apiEnabled)return authClient.storage.from(bucket).upload(path,file,options);
          const headers={
            'X-IGPLS-Bucket':bucket,
            'X-IGPLS-Path':path,
            'Content-Type':options.contentType||file.type||'application/octet-stream',
            'Cache-Control':String(options.cacheControl||'3600')
          };
          return request('/v1/storage/upload',{method:'POST',headers,body:file});
        },
        getPublicUrl(path){
          if(!apiEnabled)return authClient.storage.from(bucket).getPublicUrl(path);
          const url=`${String(config.supabaseUrl).replace(/\/$/,'')}/storage/v1/object/public/${encodeURIComponent(bucket)}/${String(path).split('/').map(encodeURIComponent).join('/')}`;
          return {data:{publicUrl:url},error:null};
        }
      };
    }
  };
}

function createDataFacade(){
  return {
    from(table){
      if(!apiEnabled)return authClient.from(table);
      return new Query(table);
    },
    rpc(name,args){
      if(!apiEnabled)return authClient.rpc(name,args);
      return request(`/v1/rpc/${encodeURIComponent(name)}`,{method:'POST',body:args||{}});
    },
    functions:{
      invoke(name,options={}){
        if(!apiEnabled)return authClient.functions.invoke(name,options);
        return request(`/v1/functions/${encodeURIComponent(name)}`,{method:'POST',body:options?.body||{}});
      }
    },
    storage:storageFacade()
  };
}

const supabase=authClient?Object.assign(createDataFacade(),{auth:authClient.auth}):null;
async function getAccessToken(){
  if(!authClient)return '';
  const {data}=await authClient.auth.getSession();
  return data?.session?.access_token||'';
}
return {apiEnabled: apiEnabled, clearApiSession: clearApiSession, ensureApiSession: ensureApiSession, createDataFacade: createDataFacade, supabase: supabase, directClient: authClient, getAccessToken: getAccessToken, getApiToken: token, isConfigured: isConfigured, configError: configError, config: config};
})();

window.IGPLS_MODULES['audit']=(()=>{
const {supabase}=window.IGPLS_MODULES['supabase'];
let warned=false;
async function logAction(action,entityType=null,entityId=null,details={}){
  if(!supabase)return;
  try{
    const {error}=await supabase.rpc('log_action',{p_action:action,p_entity_type:entityType,p_entity_id:entityId,p_details:details||{}});
    if(error && !warned){warned=true;console.warn('[IGPLS] Audit logging unavailable:',error.message)}
  }catch(e){if(!warned){warned=true;console.warn('[IGPLS] Audit logging unavailable:',e.message)}}
}
function auditLater(...args){void logAction(...args)}
return {logAction: logAction, auditLater: auditLater};
})();

window.IGPLS_MODULES['db']=(()=>{
const {supabase}=window.IGPLS_MODULES['supabase'];
const {apiEnabled, getAccessToken, ensureApiSession}=window.IGPLS_MODULES['supabase'];
function ensureDb(){if(!supabase)throw new Error('Supabase nu este disponibil. Verifică config.js și că ai deschis aplicația prin Live Server.')}
async function lookupMap(table,fields='id,name',order='name'){const {data,error}=await supabase.from(table).select(fields).order(order);if(error)throw error;return new Map((data||[]).map(x=>[x.id,x]))}
async function getMembers({activeOnly=false}={}){
  ensureDb();
  if(apiEnabled){
    const params=new URLSearchParams();
    if(activeOnly)params.set('activeOnly','1');
    await ensureApiSession(); const access=await getAccessToken(); const r=await fetch(`${String(window.IGPLS_CONFIG.apiBaseUrl).replace(/\/$/,'')}/v1/roster${params.toString()?`?${params}`:''}`,{headers:{Authorization:`Bearer ${access}`,'X-IGPLS-App-Token':sessionStorage.getItem('igpls.app_token')||''}});
    const body=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(body?.message||body?.error?.message||'Lista membrilor nu a putut fi încărcată.');
    return body.data||[];
  }
  let q=supabase.from('members').select('id,csg,full_name,short_name,callsign,profile_photo,rank_id,department_id,division_id,instructed_by,status').order('csg',{ascending:true});
  if(activeOnly)q=q.neq('status','Arhivat');
  const {data,error}=await q;if(error)throw error;
  const results=await Promise.all([lookupMap('ranks','id,name,job_level,salary,active','job_level'),lookupMap('departments','id,name,active'),lookupMap('divisions','id,name,department_id,active'),supabase.from('member_private').select('*'),supabase.from('faction_warnings').select('member_id,level,status').eq('status','ACTIVE'),supabase.from('fines').select('member_id,amount,status').eq('status','UNPAID'),supabase.from('member_licenses').select('member_id,license_id,status,issued_at,expires_at'),supabase.from('licenses').select('id,name,description,active').order('name')]);
  let [ranks,departments,divisions,privRes,warnRes,fineRes,licenseLinks,licenseRows]=results;
  if(privRes.error&&/leave_start_date|leave_end_date/i.test(privRes.error.message||''))privRes=await supabase.from('member_private').select('member_id,game_id,discord_handle,hire_date,last_promotion_date,notes');
  for(const x of [privRes,warnRes,fineRes,licenseLinks,licenseRows])if(x.error)throw x.error;
  const pm=new Map((privRes.data||[]).map(x=>[x.member_id,x]));const wm=new Map();for(const row of warnRes.data||[])wm.set(row.member_id,(wm.get(row.member_id)||0)+Number(row.level||0));const fm=new Map();for(const row of fineRes.data||[])fm.set(row.member_id,(fm.get(row.member_id)||0)+Number(row.amount||0));const licMap=new Map((licenseRows.data||[]).map(x=>[x.id,x]));const licByMember=new Map();for(const link of licenseLinks.data||[]){const arr=licByMember.get(link.member_id)||[],lic=licMap.get(link.license_id);if(lic)arr.push({...link,license:lic,display_status:(link.status||'VALID')!=='VALID'||(link.expires_at&&new Date(link.expires_at+'T23:59:59').getTime()<Date.now())?'Expirat':'Activ'});licByMember.set(link.member_id,arr)}
  return(data||[]).map(m=>{const pr=pm.get(m.id)||{},rank=ranks.get(m.rank_id)||null,department=departments.get(m.department_id)||null,division=divisions.get(m.division_id)||null,licenses=licByMember.get(m.id)||[];return{...m,...pr,rank,department,division,rank_name:rank?.name||'—',job_level:rank?.job_level??'—',salary:Number(rank?.salary??0),department_name:department?.name||'—',division_name:division?.name||'—',active_warnings:Number(wm.get(m.id)||0),outstanding_fines:Number(fm.get(m.id)||0),licenses,license_names:licenses.map(x=>x.license?.name).filter(Boolean).join(', ')}});
}
async function getMemberById(memberId){
  ensureDb();
  if(apiEnabled){
    await ensureApiSession(); const access=await getAccessToken(); const token=sessionStorage.getItem('igpls.app_token')||'';
    const {data,error}=await (async()=>{const r=await fetch(`${String(window.IGPLS_CONFIG.apiBaseUrl).replace(/\/$/,'')}/v1/member/${encodeURIComponent(memberId)}`,{headers:{Authorization:`Bearer ${access}`,'X-IGPLS-App-Token':token}});const b=await r.json().catch(()=>({}));return{data:b.data,error:r.ok?null:{message:b?.message||b?.error?.message||'Membrul nu a putut fi încărcat.'}}})();
    if(error)throw new Error(error.message);return data||null;
  }
  const rows=await getMembers({activeOnly:false});return rows.find(x=>x.id===memberId)||null;
}
async function getLicensesForMember(memberId){ensureDb();const {data,error}=await supabase.from('member_licenses').select('status,issued_at,expires_at,license_id').eq('member_id',memberId);if(error)throw error;const ids=(data||[]).map(x=>x.license_id);if(!ids.length)return[];const {data:licenses,error:le}=await supabase.from('licenses').select('id,name,description,active').in('id',ids);if(le)throw le;const map=new Map((licenses||[]).map(x=>[x.id,x]));return (data||[]).map(x=>({...x,license:map.get(x.license_id),display_status:(x.status||'VALID')!=='VALID'||(x.expires_at&&new Date(x.expires_at+'T23:59:59').getTime()<Date.now())?'Expirat':'Activ'}))}
async function readTable(table,select='*',filters=[]){ensureDb();let q=supabase.from(table).select(select);for(const [field,op,val] of filters){if(op==='eq')q=q.eq(field,val);else if(op==='neq')q=q.neq(field,val);else if(op==='gte')q=q.gte(field,val);else if(op==='lte')q=q.lte(field,val);else if(op==='is')q=q.is(field,val);else if(op==='in')q=q.in(field,val)}const {data,error}=await q;if(error)throw error;return data||[]}
return {getMembers: getMembers, getMemberById: getMemberById, getLicensesForMember: getLicensesForMember, readTable: readTable};
})();

window.IGPLS_MODULES['auth']=(()=>{
const {supabase, isConfigured}=window.IGPLS_MODULES['supabase'];
const {ensureApiSession, clearApiSession}=window.IGPLS_MODULES['supabase'];
const {getMemberById}=window.IGPLS_MODULES['db'];
const {auditLater}=window.IGPLS_MODULES['audit'];
async function getSession(){
  if(!supabase) return {session:null};
  const {data,error}=await supabase.auth.getSession();
  if(error) throw error;
  return data;
}

async function getCurrentUserBundle(){
  if(!supabase) return null;
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError) throw userError;
  if(!user) return null;
  const bootstrap=await ensureApiSession();
  const account={
    id:bootstrap?.user_account_id||null,
    auth_user_id:user.id,
    member_id:bootstrap?.member_id||null,
    role:bootstrap?.role||null,
    enabled:bootstrap?.enabled!==false,
    created_at:bootstrap?.created_at||null
  };
  if(!account.id||!account.member_id||!account.role){
    throw new Error('Contul de autentificare nu este asociat unui membru IGPLS. Creează legătura în user_accounts.');
  }
  if(!account.enabled){
    throw new Error('Contul tău este dezactivat. Contactează echipa administrativă.');
  }

  const member = await getMemberById(account.member_id);
  if(!member) throw new Error('Membrul asociat contului nu mai există sau nu poate fi încărcat. Contactează un HUB ADMIN.');

  const [fineRes,warnRes]=await Promise.all([
    supabase.from('fines').select('id,amount,status,reason,issued_at,paid_at').eq('member_id',account.member_id).eq('status','UNPAID').order('issued_at',{ascending:false}),
    supabase.from('faction_warnings').select('id,level,status,reason,issued_at').eq('member_id',account.member_id).eq('status','ACTIVE').order('issued_at',{ascending:false})
  ]);
  for(const r of [fineRes,warnRes]) if(r?.error) throw r.error;

  auditLater('LOGIN_SUCCESS','AUTH',null,{member_id:account.member_id,role:account.role});
  return {
    ...account,
    member,
    finance:{fines:fineRes.data||[],outstanding:(fineRes.data||[]).reduce((s,x)=>s+Number(x.amount||0),0)},
    warnings:warnRes.data||[],
    auth_user:user
  };
}

async function requireAuth(){
  if(!isConfigured){
    const target=`index.html?error=${encodeURIComponent('Supabase nu este configurat. Verifică fișierul config.js.')}`;
    if(!location.pathname.endsWith('index.html') && location.pathname !== '/') location.href=target;
    return null;
  }
  try{
    const session = await getSession();
    if(!session?.session){ location.href='index.html'; return null; }
    await ensureApiSession();
    return await getCurrentUserBundle();
  }catch(e){
    console.error(e);
    if(location.pathname.endsWith('index.html') || location.pathname === '/' ) return null;
    const target=`index.html?error=${encodeURIComponent(e.message||'Autentificare nereușită')}`;
    location.href=target; return null;
  }
}

async function signOut(){ clearApiSession(); if(supabase) await supabase.auth.signOut(); location.href='index.html'; }

function localDemoBundle(){
  return {
    role:'HUB_ADMIN',id:'demo-user',member:{id:'demo-member',csg:'DEMO-001',game_id:'DEMO',full_name:'Demo User',short_name:'Demo',rank_name:'Chestor-General',job_level:8,callsign:'DEMO',salary:0,status:'Activ',hire_date:null,last_promotion_date:null,profile_photo:'',department:'Demo',division:'Demo'},finance:{outstanding:0,fines:[]},warnings:[]
  };
}
return {getSession: getSession, getCurrentUserBundle: getCurrentUserBundle, requireAuth: requireAuth, signOut: signOut, localDemoBundle: localDemoBundle};
})();

window.IGPLS_MODULES['app']=(()=>{
const {supabase, directClient, isConfigured, configError}=window.IGPLS_MODULES['supabase'];
const {requireAuth, signOut, localDemoBundle}=window.IGPLS_MODULES['auth'];
const {auditLater, logAction}=window.IGPLS_MODULES['audit'];
const demoAllowed=['localhost','127.0.0.1'].includes(location.hostname)||location.protocol==='file:';
const cfgDemo=window.IGPLS_CONFIG?.demoMode===true;
const queryDemo=new URLSearchParams(location.search).get('demo')==='1';
const DEMO=demoAllowed&&(cfgDemo||queryDemo);
function ensureConfigured(){if(!DEMO&&!isConfigured)throw new Error(configError||'Supabase nu este configurat.')}
async function bootApp(pageTitle='IGPLS-HUB'){
  let user=null;
  try{user=DEMO?localDemoBundle():await requireAuth()}catch(e){console.error(e);renderFatal(e?.message||'A apărut o eroare la încărcarea contului.');return null}
  if(!user)return null;
  document.title=`${pageTitle} — IGPLS-HUB`;
  let siatHubUrl='';
  try{
    const {data,error}=await directClient.from('siat_hub_config').select('url').eq('id',1).maybeSingle();
    if(error)throw error;
    if(data?.url){
      const parsed=new URL(String(data.url));
      if(parsed.protocol==='https:'&&parsed.hostname&&!parsed.username&&!parsed.password)siatHubUrl=parsed.href;
    }
  }catch(err){console.error('SIAT HUB URL could not be loaded from siat_hub_config:',err)}
  // Navigation layout is browser-local, independent of the signed-in account.
  let navigationMode='sidebar';
  try{if(localStorage.getItem('igpls.navigation_mode')==='topbar')navigationMode='topbar'}catch{}
  renderShell(user,pageTitle,siatHubUrl,navigationMode);
  await applyBlackout(user);
  auditLater('PAGE_VIEW','PAGE',null,{page:pageTitle,path:location.pathname});
  return user;
}
function renderFatal(message){document.body.innerHTML=`<div style="min-height:100vh;display:grid;place-items:center;padding:30px;background:#070b10;color:#eef5fb;font-family:system-ui"><div style="max-width:700px;background:#0d131b;border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:26px"><div style="color:#49d7ff;font-weight:800;letter-spacing:.14em;font-size:12px">IGPLS-HUB</div><h1>Nu s-a putut încărca pagina</h1><p style="color:#8fa1b3">${esc(message)}</p><p style="color:#8fa1b3">Verifică asocierea contului cu un membru în <b>user_accounts</b> și permisiunile Supabase.</p></div></div>`}
const ICON_PATHS={
 house:'<path d="m3 10 9-7 9 7"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-7h6v7"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
 book:'<path d="M12 7v14"/><path d="M3 18V4a1 1 0 0 1 1-1h4a4 4 0 0 1 4 4 4 4 0 0 1 4-4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4a4 4 0 0 0-4 2 4 4 0 0 0-4-2H4a1 1 0 0 1-1-1Z"/>',
 scale:'<path d="m16 3 5 5"/><path d="M21 8 8 21"/><path d="m7 4 5 5"/><path d="M12 9 3 18"/><path d="M3 18a5 5 0 0 0 7 0"/><path d="M14 5a5 5 0 0 0 7 0"/><path d="M3 18h7M14 5h7"/>',
 file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
 money:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/><circle cx="12" cy="14" r="2"/>',
 shirt:'<path d="m16 3 5 3-3 5-3-2v12H9V9L6 11 3 6l5-3 4 3z"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
 graduation:'<path d="m2 10 10-5 10 5-10 5z"/><path d="M6 12v5c4 3 8 3 12 0v-5M22 10v6"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.6a8 8 0 0 1-1.5.9l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.5-.9l-1.8.6-1.4-2.4L8.3 15a8 8 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.8.6a8 8 0 0 1 1.5-.9l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.5.9l1.8-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 1.8Z"/>',
 dashboard:'<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
 archive:'<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v12h14V8M9 12h6"/>',
 hash:'<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
 bot:'<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M8 12h.01M16 12h.01M8 16h8"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/>',
 warning:'<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5M12 17h.01"/>',
 idcard:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><path d="M5.5 16a3 3 0 0 1 5 0M13 10h5M13 14h5"/>',
 adduser:'<path d="M15 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8" cy="7" r="4"/><path d="M19 8v6M16 11h6"/>',
 removeuser:'<circle cx="9" cy="7" r="4"/><path d="M1 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2M17 8h6"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
 chart:'<path d="M3 3v18h18"/><path d="M7 15v-4M12 15V5M17 15V9"/>',
 clipboard:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h4"/>',
 megaphone:'<path d="m3 11 18-7v16L3 13z"/><path d="M11 14v6H7l-2-7M21 12h2"/>',
 power:'<path d="M12 2v10"/><path d="M5.5 5.5a9 9 0 1 0 13 0"/>',
 logout:'<path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
 x:'<path d="m18 6-12 12M6 6l12 12"/>',
 chevron:'<path d="m6 9 6 6 6-6"/>',
 award:'<circle cx="12" cy="8" r="6"/><path d="m8.2 13-1.2 9 5-3 5 3-1.2-9"/>',
 globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>' , crown:'<path d="m2 7 5 4 5-7 5 7 5-4-2 13H4L2 7Z"/>'
};
function icon(name,size=18){const paths=ICON_PATHS[name]||ICON_PATHS.file;return `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`}
function nav(href,iconName,label){return `<a href="${esc(href)}" data-nav-label="${esc(label)}"><span class="icon">${icon(iconName,18)}</span><span class="nav-label">${label}</span></a>`}
function externalNav(href,iconName,label){return href?nav(href,iconName,label):`<a href="#siat-hub-unconfigured" class="disabled" aria-disabled="true" title="Link SIAT HUB nu a fost configurat" data-nav-label="${esc(label)}"><span class="icon">${icon(iconName,18)}</span><span class="nav-label">${label}</span></a>`}
function renderShell(user,title,siatHubUrl='',navigationMode='sidebar'){
  const staffAllowed=['SUPERVISOR','COMMAND','HUB_ADMIN'].includes(user.role);
  const adminAllowed=['COMMAND','HUB_ADMIN'].includes(user.role);
  const hubAdmin=user.role==='HUB_ADMIN';
  document.body.innerHTML=`<div class="app-shell"><button class="sidebar-backdrop" id="sidebarBackdrop" type="button" aria-label="Închide meniul"></button><aside class="sidebar" id="sidebar"><div class="brand-mini"><img class="mini-shield" src="favicon.svg" alt="IGPLS-HUB"><div><strong>IGPLS-HUB</strong><span>Internal Operations</span></div></div><div class="sidebar-scroll"><div class="nav-section">General</div><nav class="nav">${nav('home.html','house','ACASĂ')}${nav('events.html','calendar','EVENIMENTE')}${nav('members.html','users','LISTA MEMBRII')}${nav('wiki.html','book','WIKI')}${nav('rules.html','scale','REGULI')}${nav('forms.html','file','FORMS')}${nav('bonuses.html','money','BONUSURI')}${nav('vestiar.html','shirt','VESTIAR')}${nav('profile.html','user','PROFILUL MEU')}${nav('notifications.html','mail','EMAILS')}${externalNav(siatHubUrl,'globe','SIAT HUB')}</nav>${staffAllowed?`<div class="nav-section">Operațional</div><nav class="nav">${nav('training.html','graduation','TRAINING')}</nav>`:''}${adminAllowed?`<div class="nav-section">Administrație</div><div class="admin-menu" id="adminMenu"><button class="admin-menu-toggle" id="adminMenuToggle" aria-expanded="false"><span><span class="icon">${icon('settings',18)}</span><span class="nav-label">ADMINISTRARE</span></span><span class="chevron">${icon('chevron',14)}</span></button><div class="admin-menu-items" id="adminMenuItems">${nav('admin.html','dashboard','Panou administrare')}${nav('archived-members.html','archive','Membri arhivați')}${nav('csg-libere.html','hash','CSG Libere')}</div></div>${hubAdmin?`<div class="admin-standalone"><nav class="nav">${nav('veronica.html','bot','VERONICA SYSTEM')}</nav></div>`:''}`:''}</div><div class="sidebar-bottom"><div class="settings-popover hidden" id="settingsPopover" role="dialog" aria-label="Setări aspect"><div class="settings-popover-head"><div><strong>Aspect</strong><small>Alege tema interfeței</small></div><button class="settings-close" id="settingsClose" type="button" aria-label="Închide setările"> ${icon("x",16)} </button></div><div class="theme-options"><button type="button" class="theme-choice" data-theme-choice="ume"><span class="theme-swatch swatch-ume"></span><span><strong>Ume (梅)</strong><small>Plum · sakura pink · petals</small></span><span class="theme-check"></span></button><button type="button" class="theme-choice" data-theme-choice="winter"><span class="theme-swatch swatch-winter"></span><span><strong>Winter Frost</strong><small>Ice glass · snowfall · festive</small></span><span class="theme-check"></span></button><button type="button" class="theme-choice" data-theme-choice="catacomb"><span class="theme-swatch swatch-catacomb"></span><span><strong>Catacomb</strong><small>Minimal dark · charcoal · drifting ash</small></span><span class="theme-check"></span></button><button type="button" class="theme-choice" data-theme-choice="lapis-blue"><span class="theme-swatch swatch-lapis-blue"></span><span><strong>Lapis Blue</strong><small>Midnight navy · police blue · ice silver</small></span><span class="theme-check"></span></button><button type="button" class="theme-choice" data-theme-choice="lapis-crimson"><span class="theme-swatch swatch-lapis-crimson"></span><span><strong>Lapis Crimson</strong><small>Graphite · crimson · antique brass</small></span><span class="theme-check"></span></button><button type="button" class="theme-choice" data-theme-choice="obsidian-blue"><span class="theme-swatch swatch-obsidian-blue"></span><span><strong>Obsidian Blue</strong><small>Deep graphite · police blue · ice silver</small></span><span class="theme-check"></span></button><button type="button" class="theme-choice" data-theme-choice="obsidian-red"><span class="theme-swatch swatch-obsidian-red"></span><span><strong>Obsidian Red</strong><small>Black graphite · crimson · warm gold</small></span><span class="theme-check"></span></button><button type="button" class="theme-choice" data-theme-choice="obsidian-magenta"><span class="theme-swatch swatch-obsidian-magenta"></span><span><strong>Obsidian Magenta</strong><small>Minecraft magenta · violet glow · obsidian</small></span><span class="theme-check"></span></button></div><div class="particle-settings"><div class="particle-setting-copy"><strong>Snowfall</strong><small>Replace theme particles with snowflakes</small></div><button type="button" class="setting-switch" id="snowParticlesToggle" role="switch" aria-checked="false" aria-label="Snowfall"></button></div><div class="navigation-settings"><div class="settings-popover-head"><div><strong>Navigare</strong><small>Alege poziția meniului</small></div></div><div class="navigation-options"><button type="button" class="theme-choice" data-nav-mode-choice="sidebar"><span class="theme-swatch nav-swatch-sidebar">☰</span><span><strong>Sidebar</strong><small>Meniu lateral</small></span><span class="theme-check"></span></button><button type="button" class="theme-choice" data-nav-mode-choice="topbar"><span class="theme-swatch nav-swatch-topbar">↔</span><span><strong>Top bar</strong><small>Meniu orizontal sus</small></span><span class="theme-check"></span></button></div><div class="navigation-notice" id="navigationNotice" role="status"></div></div><div class="settings-popover-foot">Navigarea și tema se salvează în acest browser</div></div><div class="user-mini"><img class="avatar" src="${safe(user.member?.profile_photo)}" onerror="this.style.display='none'" alt=""><div><div class="name">${esc(user.member?.short_name||user.member?.full_name||'User')}</div><div class="rank">${esc(user.member?.rank_name||user.role||'')}</div></div></div><button class="ghost settings-toggle" id="settingsToggle" type="button" aria-expanded="false"><span class="icon">${icon("settings",18)}</span><span>Setări</span><span class="settings-shortcut">Appearance</span></button><button class="ghost logout" id="logout" type="button" aria-label="Deconectare" title="Deconectare"><span class="icon">${icon('logout',18)}</span><span class="logout-label">Deconectare</span></button></div></aside><main class="main"><header class="topbar"><div style="display:flex;align-items:center;gap:10px"><button class="ghost mobile-menu" id="mobileMenu" type="button"><span class="icon">${icon('menu',18)}</span></button><div class="page-title">${esc(title)}</div></div><div class="top-actions"><a class="ghost icon-button" href="notifications.html" data-nav-label="Notificări" aria-label="Notificări" title="Notificări">${icon('bell',18)}</a><a class="ghost" href="profile.html" data-nav-label="Profil">${esc(user.member?.short_name||'Profil')}</a></div></header><div class="top-navigation hidden" id="topNavigation" aria-label="Navigare principală"></div><div class="content" id="pageContent"></div></main></div>`;
  const active=location.pathname.split('/').pop()||'home.html';
  const sidebar=document.getElementById('sidebar'),sidebarScroll=sidebar.querySelector('.sidebar-scroll'),topbar=document.querySelector('.topbar'),topActions=document.querySelector('.top-actions'),topNavigation=document.getElementById('topNavigation');
  const sidebarBottom=sidebar.querySelector('.sidebar-bottom'),userMini=sidebar.querySelector('.user-mini');
  const sidebarCloseButton=document.createElement('button');sidebarCloseButton.type='button';sidebarCloseButton.className='sidebar-close ghost icon-button';sidebarCloseButton.setAttribute('aria-label','Închide meniul');sidebarCloseButton.title='Închide meniul';sidebarCloseButton.innerHTML=icon('x',18);sidebar.querySelector('.brand-mini').append(sidebarCloseButton);
  const topNavLinks=document.createElement('div');topNavLinks.className='top-nav-links';
  topNavLinks.append(sidebarScroll);
  // Expanding items push later links. Lock the active item during reflow.
  const topNavItemSelector='.nav a,.admin-menu-toggle';
  let expandedTopNavItem=null;
  function setExpandedTopNavItem(item){
    if(item&&!topNavLinks.contains(item))item=null;
    if(expandedTopNavItem===item)return;
    expandedTopNavItem?.classList.remove('nav-hover-expanded');
    expandedTopNavItem=item;
    expandedTopNavItem?.classList.add('nav-hover-expanded');
  }
  function measureTopNavItems(){
    topNavLinks.querySelectorAll(topNavItemSelector).forEach(item=>{
      const label=item.querySelector('.nav-label');
      if(!label)return;
      // scrollWidth preserves the intrinsic text width even while the label is collapsed.
      const width=Math.min(190,Math.ceil(label.scrollWidth));
      item.style.setProperty('--nav-label-width',width+'px');
    });
  }
  function scheduleNavLabelMeasure(){
    requestAnimationFrame(()=>measureTopNavItems());
    if(document.fonts?.ready)document.fonts.ready.then(()=>measureTopNavItems()).catch(()=>{});
  }
  scheduleNavLabelMeasure();
  topNavLinks.addEventListener('pointermove',event=>{
    const hit=document.elementFromPoint(event.clientX,event.clientY);
    setExpandedTopNavItem(hit?.closest(topNavItemSelector)||null);
  });
  topNavLinks.addEventListener('pointerleave',()=>setExpandedTopNavItem(null));
  topNavLinks.addEventListener('pointerdown',event=>setExpandedTopNavItem(event.target.closest(topNavItemSelector)));
  topNavLinks.addEventListener('focusin',event=>setExpandedTopNavItem(event.target.closest(topNavItemSelector)));
  topNavLinks.addEventListener('focusout',event=>{
    const next=event.relatedTarget?.closest(topNavItemSelector);
    if(next&&topNavLinks.contains(next))setExpandedTopNavItem(next);
    else if(!topNavLinks.contains(event.relatedTarget))setExpandedTopNavItem(null);
  });
  topNavLinks.addEventListener('transitionend',event=>{
    if(!['width','flex-basis'].includes(event.propertyName))return;
    const item=event.target.closest(topNavItemSelector);
    if(!item||item!==expandedTopNavItem)return;
    const rail=topNavLinks.getBoundingClientRect(),rect=item.getBoundingClientRect(),edge=12;
    if(rect.right>rail.right-edge)topNavLinks.scrollBy({left:rect.right-rail.right+edge,behavior:'smooth'});
    else if(rect.left<rail.left+edge)topNavLinks.scrollBy({left:rect.left-rail.left-edge,behavior:'smooth'});
  });
  window.addEventListener('resize',measureTopNavItems,{passive:true});
  topNavigation.innerHTML='';
  const topNavMenuToggle=document.createElement('button');
  topNavMenuToggle.type='button';topNavMenuToggle.className='ghost icon-button top-nav-menu-toggle';
  topNavMenuToggle.setAttribute('aria-label','Deschide navigarea');topNavMenuToggle.setAttribute('aria-expanded','false');
  topNavMenuToggle.innerHTML=icon('menu',18);
  const topNavBrand=document.createElement('a');topNavBrand.className='top-nav-brand';topNavBrand.href='home.html';topNavBrand.innerHTML='<img src="favicon.svg" alt=""><span>IGPLS HUB</span>';
  topNavigation.append(topNavBrand,topNavMenuToggle,topNavLinks);
  // Keep the original navigation nodes and IDs intact so dropdowns and handlers survive layout switches.
  const settingsToggle=document.getElementById('settingsToggle'),settingsPopover=document.getElementById('settingsPopover'),settingsClose=document.getElementById('settingsClose'),logoutButton=document.getElementById('logout');
  const originalTopActions=[...topActions.children];
  const notificationAction=originalTopActions.find(el=>el.matches('a[href="notifications.html"]'));
  if(notificationAction&&!notificationAction.querySelector('.top-control-label')){
    const notificationLabel=document.createElement('span');notificationLabel.className='top-control-label';notificationLabel.textContent='Notificări';notificationAction.append(notificationLabel);
  }
  const topNavControls=document.createElement('div');topNavControls.className='top-nav-controls';
  let activeAdminPortal=null;
  function closeAdminPortal(){
    if(!activeAdminPortal)return;
    const p=activeAdminPortal;
    p.items.classList.remove('nav-menu-portal');
    p.items.style.removeProperty('top');p.items.style.removeProperty('left');
    p.menu.append(p.items);p.menu.classList.remove('open');p.toggle.setAttribute('aria-expanded','false');
    activeAdminPortal=null;
  }
  function placeAdminPortal(){
    if(!activeAdminPortal)return;
    const r=activeAdminPortal.toggle.getBoundingClientRect(),width=250;
    const left=Math.max(10,Math.min(r.left,window.innerWidth-width-10));
    const maxTop=Math.max(10,window.innerHeight-300);
    activeAdminPortal.items.style.left=left+'px';
    activeAdminPortal.items.style.top=Math.min(r.bottom+8,maxTop)+'px';
  }
  const closeTopNavMenu=()=>{topNavigation.classList.remove('nav-menu-open');topNavMenuToggle.setAttribute('aria-expanded','false');topNavMenuToggle.setAttribute('aria-label','Deschide navigarea')};
  function updateTopbarLayout(){
    // Keep top-bar navigation horizontal at every width. Individual labels expand
    // on hover/focus; the links region scrolls instead of switching to a sidebar.
    document.body.classList.remove('nav-topbar-compact');
    closeTopNavMenu();
  }
  let topbarLayoutFrame=0;
  function scheduleTopbarLayout(){
    if(topbarLayoutFrame)return;
    topbarLayoutFrame=requestAnimationFrame(()=>{
      topbarLayoutFrame=0;
      updateTopbarLayout();
    });
  }
  topNavMenuToggle.onclick=()=>{
    const open=!topNavigation.classList.contains('nav-menu-open');
    topNavigation.classList.toggle('nav-menu-open',open);
    topNavMenuToggle.setAttribute('aria-expanded',open?'true':'false');
    topNavMenuToggle.setAttribute('aria-label',open?'Închide navigarea':'Deschide navigarea');
    auditLater('UI_CLICK','NAV',null,{control:'topbar-menu',open});
  };
  function applyNavigationMode(mode){
    if(activeAdminPortal)closeAdminPortal();
    navigationMode=mode==='topbar'?'topbar':'sidebar';
    document.body.classList.toggle('nav-topbar',navigationMode==='topbar');
    scheduleNavLabelMeasure();
    if(navigationMode!=='topbar'){document.body.classList.remove('nav-topbar-compact');closeTopNavMenu()}
    if(navigationMode==='topbar'){
      // Reattach navigation each time: sidebar mode moves this node out of topNavLinks.
      topNavLinks.append(sidebarScroll);
      topbar.style.display='none';
      originalTopActions.forEach(el=>topNavControls.append(el));
      topNavControls.append(settingsToggle,logoutButton,settingsPopover);
      topNavigation.append(topNavControls);
      topNavigation.classList.remove('hidden');
    }else{
      topbar.style.display='';
      originalTopActions.forEach(el=>topActions.append(el));
      // Restore the sidebar navigation before its fixed bottom controls.
      sidebar.insertBefore(sidebarScroll,sidebarBottom);
      if(userMini.parentNode===sidebarBottom)sidebarBottom.insertBefore(settingsPopover,userMini);
      else sidebarBottom.append(settingsPopover);
      sidebarBottom.append(settingsToggle,logoutButton);
      topNavigation.classList.add('hidden');
    }
    syncNavigationChoices();
    updateTopbarLayout();
  }
  const syncNavigationChoices=()=>{document.querySelectorAll('[data-nav-mode-choice]').forEach(button=>{const selected=button.dataset.navModeChoice===navigationMode;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',selected?'true':'false')})};
  applyNavigationMode(navigationMode);
  // Observe the stable parent only; observing the reflowing nav caused a feedback loop.
  const topNavResizeObserver=new ResizeObserver(scheduleTopbarLayout);
  if(topNavigation.parentElement)topNavResizeObserver.observe(topNavigation.parentElement);
  window.addEventListener('resize',scheduleTopbarLayout,{passive:true});
  if(document.fonts?.ready)document.fonts.ready.then(scheduleTopbarLayout);
  if(document.fonts?.addEventListener)document.fonts.addEventListener('loadingdone',scheduleTopbarLayout);
  document.querySelectorAll('.nav a').forEach(a=>{if(a.getAttribute('href')===active)a.classList.add('active')});
  logoutButton.onclick=async()=>{await logAction('LOGOUT','AUTH',null,{path:location.pathname});await signOut()};
    const syncThemeChoices=()=>{const current=window.IGPLS_THEME?.getTheme()||'ume';settingsPopover.querySelectorAll('[data-theme-choice]').forEach(button=>{const selected=button.dataset.themeChoice===current;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',selected?'true':'false')});const snow=document.getElementById('snowParticlesToggle');if(snow){const enabled=window.IGPLS_THEME?.getSnow?.()||false;snow.classList.toggle('active',enabled);snow.setAttribute('aria-checked',enabled?'true':'false')}};
  const closeSettings=()=>{settingsPopover.classList.add('hidden');settingsToggle.setAttribute('aria-expanded','false')};
  settingsToggle.onclick=()=>{const open=settingsPopover.classList.contains('hidden');settingsPopover.classList.toggle('hidden',!open);settingsToggle.setAttribute('aria-expanded',open?'true':'false');if(open)syncThemeChoices();auditLater('UI_CLICK','SETTINGS',null,{control:'theme-settings',open})};
  settingsClose.onclick=closeSettings;
  const snowParticlesToggle=document.getElementById('snowParticlesToggle');
  if(snowParticlesToggle)snowParticlesToggle.onclick=()=>{const enabled=window.IGPLS_THEME.setSnow(!window.IGPLS_THEME.getSnow());snowParticlesToggle.classList.toggle('active',enabled);snowParticlesToggle.setAttribute('aria-checked',enabled?'true':'false');auditLater('UI_CHANGE','SETTINGS',null,{setting:'snow_particles',value:enabled})};
  settingsPopover.querySelectorAll('[data-theme-choice]').forEach(button=>button.onclick=()=>{window.IGPLS_THEME.setTheme(button.dataset.themeChoice);syncThemeChoices();auditLater('UI_CHANGE','SETTINGS',null,{setting:'theme',value:button.dataset.themeChoice})});
  settingsPopover.querySelectorAll('[data-nav-mode-choice]').forEach(button=>button.onclick=()=>{
    const next=button.dataset.navModeChoice;
    if(next===navigationMode)return;
    const notice=document.getElementById('navigationNotice');
    try{
      localStorage.setItem('igpls.navigation_mode',next);
      applyNavigationMode(next);
      notice.textContent='Preferința de navigare a fost salvată în acest browser.';
      notice.classList.remove('error');
      auditLater('UI_CHANGE','SETTINGS',null,{setting:'navigation_mode',value:next,scope:'browser'});
    }catch(err){
      console.error('Navigation preference save failed:',err);
      notice.textContent='Nu am putut salva preferința în browser.';
      notice.classList.add('error');
    }
    syncNavigationChoices();
  });
  document.addEventListener('click',e=>{if(!settingsPopover.contains(e.target)&&!settingsToggle.contains(e.target))closeSettings()});
  const mobileMenu=document.getElementById('mobileMenu'),sidebarBackdrop=document.getElementById('sidebarBackdrop');
  const setSidebarOpen=open=>{
    const isOpen=Boolean(open);
    sidebar.classList.toggle('open',isOpen);
    document.body.classList.toggle('nav-open',isOpen);
    mobileMenu.setAttribute('aria-expanded',isOpen?'true':'false');
    mobileMenu.setAttribute('aria-label',isOpen?'Închide meniul':'Deschide meniul');
    sidebarCloseButton.setAttribute('aria-expanded',isOpen?'true':'false');
    sidebarBackdrop.setAttribute('aria-hidden',isOpen?'false':'true');
    if(isOpen){try{sidebarCloseButton.focus({preventScroll:true})}catch{}}
    else{try{mobileMenu.focus({preventScroll:true})}catch{}}
  };
  const closeSidebar=()=>setSidebarOpen(false);
  sidebarCloseButton.setAttribute('aria-expanded','false');
  sidebarCloseButton.setAttribute('type','button');
  sidebarCloseButton.onclick=event=>{event.preventDefault();event.stopPropagation();closeSidebar()};
  sidebarCloseButton.addEventListener('pointerup',event=>{
    if(event.pointerType==='touch'||event.pointerType==='pen'){event.preventDefault();event.stopPropagation();closeSidebar()}
  });
  mobileMenu.setAttribute('aria-label','Deschide meniul');
  mobileMenu.setAttribute('aria-expanded','false');
  mobileMenu.onclick=()=>{
    const open=!sidebar.classList.contains('open');
    setSidebarOpen(open);
    auditLater('UI_CLICK','NAV',null,{control:'mobile-menu',open});
  };
  sidebarBackdrop.setAttribute('aria-hidden','true');
  sidebarBackdrop.onclick=event=>{event.preventDefault();closeSidebar()};
  sidebarBackdrop.addEventListener('pointerup',event=>{
    if(event.pointerType==='touch'||event.pointerType==='pen')closeSidebar();
  },{passive:true});
  document.addEventListener('click',event=>{
    if(!sidebar.classList.contains('open'))return;
    if(event.target.closest?.('.sidebar-close')||event.target===sidebarBackdrop)closeSidebar();
  },true);
  document.querySelectorAll('.nav a').forEach(a=>a.addEventListener('click',closeSidebar));
  document.querySelectorAll('.nav a').forEach(a=>a.addEventListener('click',closeTopNavMenu));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSidebar()});
  document.querySelectorAll('.admin-menu-toggle').forEach(adminToggle=>{
    const adminMenu=adminToggle.closest('.admin-menu');if(!adminMenu)return;
    adminToggle.onclick=()=>{
      if(activeAdminPortal&&activeAdminPortal.menu!==adminMenu)closeAdminPortal();
      const open=adminMenu.classList.toggle('open');
      const items=adminMenu.querySelector('.admin-menu-items');
      if(open&&document.body.classList.contains('nav-topbar')&&items){
        document.body.append(items);items.classList.add('nav-menu-portal');
        activeAdminPortal={menu:adminMenu,toggle:adminToggle,items};placeAdminPortal();
      }else if(!open&&activeAdminPortal?.menu===adminMenu){closeAdminPortal()}
      adminToggle.setAttribute('aria-expanded',open?'true':'false');
      auditLater('UI_CLICK','NAV',null,{control:'ADMINISTRARE',open})
    };
    if(adminMenu.querySelector('.admin-menu-items a.active')){adminMenu.classList.add('open');adminToggle.setAttribute('aria-expanded','true')}
  });
  document.addEventListener('click',e=>{
    if(activeAdminPortal&&!activeAdminPortal.items.contains(e.target)&&!activeAdminPortal.toggle.contains(e.target))closeAdminPortal();
  });
  window.addEventListener('resize',placeAdminPortal,{passive:true});
  window.addEventListener('scroll',placeAdminPortal,{passive:true,capture:true});
document.addEventListener('submit',e=>{const form=e.target;if(!(form instanceof HTMLFormElement))return;const submitter=e.submitter?.innerText?.trim()||'Form submit';auditLater('FORM_SUBMIT','FORM',null,{page:location.pathname,control:submitter.slice(0,120)})},{capture:true});
  // renderShell replaces body contents, so restore theme-specific canvas layers after the shell is rebuilt.
  igplsParticleEnsureLayer();
  
}
async function applyBlackout(user){
  if(DEMO||!supabase)return;
  try{const {data,error}=await supabase.from('system_settings').select('blackout_enabled,blackout_message').eq('id',1).maybeSingle();if(error||!data?.blackout_enabled)return;if(['SUPERVISOR','COMMAND','HUB_ADMIN'].includes(user.role))return;const d=document.createElement('div');d.className='blackout';d.innerHTML=`<div class="box"><div class="eyebrow">IGPLS-HUB</div><h1>BLACKOUT</h1><p>${esc(data.blackout_message||'PLEASE CONTACT THE ADMINISTRATIVE TEAM.')}</p></div>`;document.body.appendChild(d)}catch(e){console.warn('Blackout check failed',e)}}
function setContent(html){const el=document.getElementById('pageContent');if(el)el.innerHTML=html}
function esc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]))}
function safe(v){return esc(v||'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22 viewBox=%220 0 40 40%22%3E%3Crect width=%2240%22 height=%2240%22 rx=%2212%22 fill=%22%2317222d%22/%3E%3C/svg%3E')}

function money(n){return new Intl.NumberFormat('ro-RO',{maximumFractionDigits:0}).format(Number(n||0))}
function fmtDate(v){if(!v)return '—';const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('ro-RO')}
function fmtDateTime(v){if(!v)return '—';const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleString('ro-RO',{dateStyle:'medium',timeStyle:'short'})}
function roleCan(user,...roles){return roles.includes(user.role)}
function statusLabel(status){const raw=String(status||'');return raw.toLowerCase()==='învoit'?'Concediu':raw}
function statusPill(status){const raw=String(status||'');const s=raw.toLowerCase();const label=statusLabel(raw);return `<span class="pill ${s==='activ'?'success':s==='suspendat'||s==='arhivat'?'danger':s==='inactiv'?'warn':'warn'}">${esc(label||'—')}</span>`}
function modal(title,body){const id=`m_${Math.random().toString(36).slice(2)}`,wrap=document.createElement('div');wrap.className='modal-backdrop';wrap.id=id;wrap.innerHTML=`<div class="modal"><div class="modal-head"><h3>${esc(title)}</h3><button class="ghost icon-button" data-close aria-label="Închide">${icon('x',16)}</button></div><div>${body}</div></div>`;document.body.appendChild(wrap);wrap.querySelector('[data-close]').onclick=()=>wrap.remove();wrap.addEventListener('click',e=>{if(e.target===wrap)wrap.remove()});return wrap}
return {DEMO: DEMO, ensureConfigured: ensureConfigured, bootApp: bootApp, applyBlackout: applyBlackout, setContent: setContent, esc: esc, safe: safe, money: money, fmtDate: fmtDate, fmtDateTime: fmtDateTime, roleCan: roleCan, statusLabel: statusLabel, statusPill: statusPill, modal: modal, icon: icon};
})();

window.IGPLS_MODULES['page-utils']=(()=>{
const {esc, fmtDateTime, fmtDate, money, modal, statusPill, DEMO}=window.IGPLS_MODULES['app'];
const {supabase}=window.IGPLS_MODULES['supabase'];
const qs=(s,r=document)=>r.querySelector(s);
const toast=(msg,kind='info')=>{const d=document.createElement('div');d.className=`alert ${kind==='error'?'error':'info'}`;d.textContent=msg;d.style.position='fixed';d.style.right='20px';d.style.bottom='20px';d.style.zIndex='1000';d.style.maxWidth='420px';document.body.appendChild(d);setTimeout(()=>d.remove(),3200)};
async function insert(table,values){if(DEMO){toast('Demo: acțiunea a fost simulată.');return null}const {data,error}=await supabase.from(table).insert(values).select().single();if(error)throw error;return data}
async function update(table,id,values){if(DEMO){toast('Demo: modificarea a fost simulată.');return null}const {data,error}=await supabase.from(table).update(values).eq('id',id).select().single();if(error)throw error;return data}
async function remove(table,id){if(DEMO){toast('Demo: ștergerea a fost simulată.');return null}const {error}=await supabase.from(table).delete().eq('id',id);if(error)throw error}
function optionize(rows,value='id',label=x=>x.name){return rows.map(x=>`<option value="${esc(x[value])}">${esc(label(x))}</option>`).join('')}
return {qs: qs, toast: toast, insert: insert, update: update, remove: remove, optionize: optionize, esc: esc, fmtDateTime: fmtDateTime, fmtDate: fmtDate, money: money, modal: modal, statusPill: statusPill};
})();

window.IGPLS_MODULES['storage']=(()=>{
const {supabase}=window.IGPLS_MODULES['supabase'];
function validProfileImage(file){if(!file)return false;const name=String(file.name||'').toLowerCase(),type=String(file.type||'').toLowerCase();return /\.(jpg|png)$/.test(name)&&(type==='image/jpeg'||type==='image/png')}
async function validImageSignature(file){const head=await file.slice(0,16).arrayBuffer(),b=new Uint8Array(head),jpeg=b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255,png=b.length>=8&&b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10;return jpeg||png}
async function uploadProfilePhoto(memberId,file){if(!supabase)throw new Error('Supabase nu este configurat.');if(!memberId)throw new Error('Membrul pentru fotografie nu a fost identificat.');if(!file)throw new Error('Selectează o imagine.');if(file.size>5242880)throw new Error('Imaginea este prea mare. Limita este 5 MB.');if(!validProfileImage(file))throw new Error('Sunt acceptate doar imaginile JPG sau PNG.');if(!(await validImageSignature(file)))throw new Error('Fișierul nu pare a fi o imagine JPG sau PNG validă.');const ext=String(file.name).toLowerCase().endsWith('.png')?'png':'jpg',path=`members/${memberId}-${crypto.randomUUID()}.${ext}`,contentType=ext==='png'?'image/png':'image/jpeg';const {error:uploadError}=await supabase.storage.from('igpls-profiles').upload(path,file,{upsert:false,contentType,cacheControl:'31536000'});if(uploadError)throw new Error(`Încărcarea fotografiei a eșuat: ${uploadError.message}`);const {data}=supabase.storage.from('igpls-profiles').getPublicUrl(path),url=data.publicUrl;const {error:updateError}=await supabase.rpc('set_profile_photo',{p_member_id:memberId,p_profile_photo:url});if(updateError)throw new Error(`Fotografia a fost încărcată, dar profilul nu a putut fi actualizat: ${updateError.message}`);return url}
return {uploadProfilePhoto: uploadProfilePhoto};
})();
