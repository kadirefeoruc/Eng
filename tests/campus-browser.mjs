// Exercise the generated Pages site with local-only fixture sessions on the Linux runner.
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve,extname,sep} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const chrome=['/usr/bin/google-chrome','/usr/bin/chromium-browser','/usr/bin/chromium'].find(f=>existsSync(f)&&(!f.endsWith('/chromium')||existsSync('/usr/lib/chromium/chromium')));
const root=resolve('_site');
function fixture(){
 window.testErrors=[];
 addEventListener('error',e=>window.testErrors.push(e.message));
 addEventListener('unhandledrejection',e=>window.testErrors.push(String(e.reason)));
 const user={id:'fixture',email:'demo@example.test',user_metadata:{first_name:'Deniz'}};
 const params=new URLSearchParams(location.search);
 if(params.has('guest'))localStorage.removeItem('eng:supabase:session');
 else localStorage.setItem('eng:supabase:session',JSON.stringify({user,access_token:'fixture',expires_at:Date.now()/1000+3600}));
 const native=window.fetch.bind(window);
 window.WebSocket=undefined;
 window.fetch=async (url,opts={})=>{
  const s=String(url);
  if(!s.includes('/fixture/'))return native(url,opts);
  if(s.endsWith('/user'))return Response.json(user);
  if(s.endsWith('platform_self_status'))return Response.json({enabled:true,configured:true,admin:params.has('manager')});
  if(s.endsWith('membership_status'))return Response.json({configured:true,active:true,plan:'trial',remaining_days:21});
  if(s.includes('lesson_progress')){
   const data=JSON.parse(localStorage.getItem('sample')||'{}');
   if(opts.method==='POST'){const row=JSON.parse(opts.body);data[row.lesson_id]=row.position.value;localStorage.setItem('sample',JSON.stringify(data));return Response.json({})}
   return Response.json(Object.entries(data).map(([lesson_id,value])=>({lesson_id,position:{value}})));
  }
  if(s.endsWith('eng-admin'))return Response.json({total:1,login_tracking_ready:true,users:[{id:'1',email:'student@example.test',first_name:'Test',active_seconds:840,completed_lessons:3,listened_texts:4}]});
  return Response.json({});
 };
}
async function check(){
 const frame=document.querySelector('iframe'),log=document.querySelector('pre');
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const assert=(v,label)=>{if(!v)throw Error(label)};
 async function visit(path,width,selector){
  frame.width=width;
  await new Promise(ok=>{frame.onload=ok;frame.src='/Eng/'+path});
  const d=frame.contentDocument;
  const win=frame.contentWindow;
  if(win.EngAccount)await win.EngAccount.ready;
  const ready=()=>d.querySelector(selector)?.offsetWidth&&(path.includes('guest')||d.getElementById('eng-rail')?.offsetWidth);
  for(let i=0;i<60&&!ready();i++)await wait(50);
  const info=[win.engPilot,!!win.Study,d.body.className,win.testErrors?.join(',')].join(' / ');
  const el=d.querySelector(selector);
  assert(el&&el.getBoundingClientRect().width>0,path+' missing '+selector+' '+info+' '+d.body.innerText.slice(0,100));
  if(!path.includes('guest')){
   const nav=d.querySelector('#eng-rail');
   assert(nav&&frame.contentWindow.getComputedStyle(nav).position==='fixed',path+' navigation '+info+' nav: '+(nav?win.getComputedStyle(nav).position:'none'));
   assert(!!nav.querySelector('.e-admin')===path.includes('manager'),path+' role');
   assert(!d.querySelector('#e-warning'),path+' warning');
  }
  const over=d.documentElement.scrollWidth-frame.contentWindow.innerWidth;
  if(over>2){
   const nodes=[...d.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>width+3).slice(0,4).map(e=>e.id||e.className||e.nodeName);
   throw Error(path+' overflow '+width+' by '+over+' ('+nodes.join(',')+')');
  }
  log.textContent+=' '+width+'/'+selector;
  return d;
 }
 try{
  const d=await visit('home/?pilot=1&manager',1440,'.c-goal');
  assert(d.querySelector('.c-durations').children.length===5,'practice links');
  const m=await visit('home/?manager',390,'.c-tiles');
  m.querySelector('#e-menu').click();
  assert(m.querySelector('.e-admin').offsetWidth,'mobile admin link');
  const q=await visit('home/?view=practice&mode=quick',390,'.c-option');
  for(let i=0;i<3;i++){
   q.querySelector('.c-option').click();
   await wait(60);
   q.querySelector('#c-next').click();
  }
  assert(q.querySelector('.c-run').innerText.includes('doğru'),'quick practice result');
  const report=await visit('home/?view=progress',390,'.c-graph');
  report.querySelector('[data-span="30"]').click();
  assert(report.querySelectorAll('.c-month div').length===30,'monthly report');
  assert(report.querySelector('.c-skills a'),'saved skill scores');
  for(const [page,selector] of [
   ['home/?view=practice','.c-modes'],['home/?view=lessons','#results article'],['home/?view=words','.e-grid'],
   ['lessons/46.html#read','#e-quiz'],['lessons/46#listen','#listen.active'],['denemeler/','#history-list'],
   ['grammar/','.lesson-sheet'],['guess/','#question'],['offline/','.intro'],['account/','#member'],
   ['account/admin.html?manager','#c-export'],['account/?guest','#login']]){
   try{await visit(page,390,selector)}catch(e){log.textContent+=' ERROR '+e.message.replaceAll('\n',' ')}
  }
  if(!log.textContent.includes(' ERROR '))log.textContent+=' PASS';
 }catch(e){log.textContent+=' ERROR '+e.message}
}
async function run(){
 const profile=mkdtempSync(join(tmpdir(),'eng-pages-'));
 const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  res.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'; worker-src 'none'");
  if(path==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><pre></pre><iframe height="850" style="border:0"></iframe><script>(${check})()</script>`);return}
  let f=resolve(root,path.slice(5));
  if(!path.startsWith('/Eng/')||!f.startsWith(root+sep)){res.writeHead(404).end();return}
  if(path.endsWith('/'))f=join(f,'index.html');
  else if(!extname(f))f+='.html';
  const ext=extname(f),mime={'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'}[ext];
  if(!mime||!existsSync(f)){res.writeHead(404).end();return}
  let content=readFileSync(f,'utf8');
  if(ext==='.html')content=content.replace('<head>',`<head><script>(${fixture})()</script>`);
  if(f.endsWith('platform/account.js'))content=content.replace(/https:\/\/[a-z0-9-]+\.supabase\.co/g,'/fixture');
  res.setHeader('Content-Type',mime+'; charset=utf-8');res.end(content);
 });
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const {stdout}=await promisify(execFile)(chrome,['--headless','--disable-background-networking','--disable-gpu','--no-first-run','--no-default-browser-check','--user-data-dir='+profile,'--virtual-time-budget=35000','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{timeout:65000});
  const log=stdout.match(/<pre>(.*?)<\/pre>/s)?.[1];
  console.log('Browser check',log?.replaceAll(' ERROR ','\nBrowser check ERROR '));
  assert(log?.endsWith(' PASS'),log||'No browser results');
 }finally{server.close();rmSync(profile,{recursive:true,force:true,maxRetries:3})}
}
if(chrome)await run();else console.log('Browser check skipped: no installed Chrome binary.');
