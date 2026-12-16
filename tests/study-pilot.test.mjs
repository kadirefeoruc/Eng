import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
const source=process.env.PAGES?'_site':'site';
const file=p=>read(source+'/'+p);
const ctx={window:null,engPilot:true,EngAccount:{ready:Promise.resolve({user:{id:'sample'}})},location:{pathname:'/Eng/home/',search:''},document:{body:null},URLSearchParams};
ctx.window=ctx;
vm.createContext(ctx);
for(const script of ['study','questions'])vm.runInContext(file('platform/'+script+'.js'),ctx);
const S=ctx.Study;
const quizText=file('lessons/1.html').split('const data={').at(-1).split('const root=')[0].trim().replace(/;$/,'');
const existing=vm.runInNewContext('({'+quizText+')');
let total=0;
for(const l of ['easy','medium','hard']){
 assert.equal(existing[l].length,5);total+=5;
 for(const id of [2,6]){
  const qs=S.questions[id][l];assert.equal(qs.length,5);
  const src=file('lessons/'+id+'.html');
  const passages=JSON.parse(src.match(/const passageCatalog=([^\n]+?});/)[1]);
  let text=passages[l].paragraphs.join(' ');
  if(id===6&&!process.env.PAGES)text+=' '+read('scripts/content/reading-extensions.tsv').split('\n').find(s=>s.startsWith('6\t'+l+'\t')).split('\t')[2];
  for(const q of qs){assert.equal(q.length,8);assert.equal(new Set(q.slice(1,6)).size,5);assert(text.includes(q[7]),q[7]);assert(q[6]);total++}
 }
}
assert.equal(total,45);
let s,now=1000;
for(const days of [1,3,7,14,30,30]){
 s=S.addReview(s,true,now);assert.equal(s.due-now,days*86400000);
 const early=S.addReview(s,true,now+1);assert.equal(s.step,early.step);assert.equal(s.due,early.due);now=s.due;
}
assert.equal(S.addReview(s,false,now).due-now,600000);
const entries={'word:a':{lemma:'a',meaning:'one'},'word:b':{lemma:'b',meaning:'two'},'recall:r2':{term:'a',at:3000,correct:false},'recall:r1':{term:'a',at:500,correct:true}};
assert.equal(S.cards(entries,6000)[0].lemma,'b');assert.equal(S.cards(entries,6000)[1].due,603000);
assert.equal(S.cards(entries,700000)[0].lemma,'a');
assert.equal(S.recent({'visit:1:easy':{at:12},'visit:6:hard':{at:20}})[0],'6');
for(const minutes of [10,20,30])for(const due of [0,4])for(const weak of ['Bağlaç',null])for(const target of ['YDS','YÖKDİL']){
 const p=S.plan(minutes,due,weak,target);assert.equal(p.reduce((n,i)=>n+i.min,0),minutes);assert(p.every(x=>x.min>0&&x.url))
}
const banks={};
for(const b of ['yds-1','yds-2','yokdil-1','yokdil-2']){
 const bank=banks[b]=JSON.parse(file('denemeler/'+b+'.json'));assert.equal(bank.id,b);
 assert.equal(bank.questions.length,20);
 const answers={};bank.questions.forEach((q,i)=>{assert(q.category&&q.explanation&&q.options[q.answerIndex]);if(i<14)answers[i]=q.answerIndex;else if(i<18)answers[i]=(q.answerIndex+1)%5});
 const summary=S.result(bank,{answers});assert.deepEqual([summary.correct,summary.wrong,summary.blank],[14,4,2]);assert.equal(Object.values(summary.types).reduce((a,v)=>a+v.n,0),20);
}
const saved={};Object.assign(S,{save:async(k,v)=>saved[k]=structuredClone(v)});
const sandbox={URLSearchParams,location:ctx.location,window:{engPilot:true,addEventListener(){}},Study:S,document:{getElementById:id=>id==='history-list'?null:{},addEventListener(){}}};
vm.createContext(sandbox);
vm.runInContext(file('denemeler/app.js')+'\nglobalThis.persist=archive;globalThis.reopen=async(id,record)=>{attempts[id]=record;renderQuestion=()=>{};show=()=>{};await openTest(id);return attempt};',sandbox);
sandbox.fetch=async()=>Response.json(banks['yds-1']);
const incomplete={index:8,answers:{0:1,3:2},version:banks['yds-1'].version,finished:false,startedAt:'2026-12-01T08:00:00Z'};
const resumed=await sandbox.reopen('yds-1',structuredClone(incomplete));
assert.equal(resumed.index,8);assert.deepEqual(resumed.answers,incomplete.answers);assert.equal(resumed.startedAt,incomplete.startedAt);
for(const bank of Object.values(banks))for(let i=0;i<2;i++){
 const data={startedAt:new Date(i*60000).toISOString(),finishedAt:new Date(i*60000+30000).toISOString(),finished:true,answers:{0:i}};
 await sandbox.persist(bank,data);await sandbox.persist(bank,data);
}
assert.equal(Object.keys(saved).length,8);
assert.equal(S.history(saved).length,8);
console.log('PASS: 45 questions, 30 source quotations, 24 daily plans, recall order, 80 exam labels, 8 separate results.');
// Two independent device caches and users, no network credentials.
const cloud=new Map();
async function device(uid,opts={}){
 const storage=opts.storage||new Map(),user={id:uid},session={access_token:'fixture',verified_at:Date.now(),expires_at:Date.now()/1000+3600,user};
 if(!opts.storage)storage.set('eng:supabase:session',JSON.stringify(session));
 const route=[],stub={engPilot:true,Response,URL,crypto,Date,location:{pathname:'/Eng/home/',href:'https://example.test/Eng/home/',origin:'https://example.test',replace:v=>route.push(v),assign:v=>route.push(v)},navigator:{onLine:!opts.offline},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{documentElement:{append(){}},createElement:()=>({remove(){}}),addEventListener(){}},addEventListener(){}};
 stub.window=stub;
 stub.fetch=async(url,req={})=>{
  if(url.endsWith('/user'))return Response.json(user);
  if(url.endsWith('platform_self_status'))return Response.json({admin:!!opts.admin,configured:true,enabled:!opts.disabled});
  if(url.endsWith('membership_status'))return Response.json({active:!opts.expired,plan:'trial',configured:true,trial_ends_at:new Date(Date.now()+86400000).toISOString()});
  if(url.includes('lesson_progress')){
   if(!cloud.has(uid))cloud.set(uid,new Map());
   const rows=cloud.get(uid);
   if(req.method==='POST'){const v=JSON.parse(req.body);assert.equal(v.user_id,uid);rows.set(v.lesson_id,v);return Response.json({})}
   return Response.json([...rows.values()]);
  }
  throw Error('unexpected request');
 };
 vm.runInNewContext(file('platform/account.js'),stub);const state=await stub.EngAccount.ready;
 const path=(process.env.PAGES?'/Eng':'')+'/api/records';
 return {state,route,storage,net:stub.navigator,put:(key,value)=>stub.fetch(path,{method:'PUT',body:JSON.stringify({key,value})}),get:async()=>Object.fromEntries((await (await stub.fetch(path)).json()).items.map(v=>[v.key,v.value]))};
}
const d1=await device('one'),d2=await device('one'),other=await device('two');
assert.equal((await device('off',{disabled:true})).route.length,1);
assert.equal((await device('end',{expired:true})).route.length,1);
assert.equal((await device('admin',{admin:true})).state.membership.plan,'admin');
assert.equal(d1.route.length,0);
assert.equal((await device('one',{storage:d1.storage,offline:true})).state.user.id,'one');
assert.equal((await device('unverified',{offline:true})).route.length,1);
const adminSession=await device('onlyOnline',{admin:true});
assert.equal((await device('onlyOnline',{offline:true,storage:adminSession.storage})).route.length,1);
const baseline={'word:learn':{lemma:'learn',meaning:'öğrenmek'},'completion:2':{completed:true},'mock:yds-1':{answers:{0:1},finished:true}};
for(const d of [d1,other]){
 await Promise.all(Object.entries(baseline).map(([k,v])=>d.put(k,v)));assert.deepEqual(await d.get(),baseline);
}
d1.net.onLine=false;
await d1.put('recall:offline',{term:'learn',correct:false,at:20});
await d2.put('recall:online',{term:'learn',correct:true,at:40});
await d2.get();d1.net.onLine=true;
assert.equal(Object.keys(await d1.get()).length,5);
assert.equal(Object.keys(await d2.get()).length,5);
assert.equal(S.cards(await d2.get(),50).length,1);
assert.deepEqual(await other.get(),baseline);
const backup=structuredClone(cloud.get('one'));
cloud.set('one',new Map());assert.deepEqual(await d1.get(),{});
cloud.set('one',backup);assert.deepEqual(await d1.get(),await d2.get());
console.log('PASS: member roles, local cache, two fixture accounts, offline and online changes, recovery rehearsal.');

// Exercise the actual dashboard with fixture DOM nodes. No browser or live session is needed.
const prefix=process.env.PAGES?'/Eng':'';
async function dashboard(view,db={},page='home'){
 const nodes=new Map(),pending=new Set(['eng-pending']);
 const node=id=>{
  if(!nodes.has(id))nodes.set(id,{value:id==='level'?'easy':'',innerHTML:'',textContent:'',hidden:true,focus(){},setAttribute(){},classList:{add(){},remove(name){pending.delete(name)}},prepend(){},append(){}});
  return nodes.get(id);
 };
 const doc={body:node('body'),getElementById:node,querySelector:node,querySelectorAll:()=>[],createElement:node};
 const context={engPilot:true,document:doc,location:{pathname:prefix+'/'+page+'/',search:'?view='+view,hash:''},URLSearchParams,crypto,addEventListener(){},
  EngAccount:{ready:Promise.resolve({user:{id:'test',user_metadata:{first_name:'Deniz'}}})},fetch:async (url,opts={})=>{
   if(url===prefix+'/home/lessons.json')return Response.json(JSON.parse(file('home/lessons.json')));
   assert.equal(url,prefix+'/api/records');
   if(opts.method==='PUT'){const {key,value}=JSON.parse(opts.body);db[key]=value;return Response.json({})}
   return Response.json({items:Object.entries(db).map(([key,value])=>({key,value}))});
  }
 };
 context.window=context;
 vm.createContext(context);
 for(const name of ['study','dashboard'])vm.runInContext(file('platform/'+name+'.js'),context);
 assert(pending.has('eng-pending'),'Do not show the initial placeholder link');
 await new Promise(resolve=>setImmediate(resolve));
 assert(!pending.has('eng-pending'),'Show the dashboard after the records resolve');
 assert(!node('main').innerHTML.includes('Tekrar dene'),node('e-warning').textContent);
 assert.equal((node('eng-rail').innerHTML.match(/class="e-nav(?: e-extra)?"/g)||[]).length,7);
 return node;
}
const legacy=await dashboard('home',{'progress:1':{level:'medium',updatedAt:'2026-12-01T10:15:00Z'},'progress:46':{level:'easy',updatedAt:'2026-12-15T10:15:00Z'}});
assert(legacy('main').innerHTML.includes(prefix+'/lessons/46.html?level=easy#read'));
// The pilot uses the authenticated server role, including after a lesson tab changes.
async function sidebar(account){
 const menu={isConnected:true,innerHTML:'',setAttribute(){}},body={classList:{add(){}}};
 const page={engPilot:true,document:{body,getElementById:()=>menu},EngAccount:{ready:Promise.resolve(account)},URLSearchParams,
  location:{pathname:prefix+'/lessons/46.html',search:'',hash:'#read'},addEventListener(){}};
 page.window=page;
 vm.runInNewContext(file('platform/study.js'),page);
 await new Promise(resolve=>setImmediate(resolve));
 const before=menu.innerHTML;
 if(before){page.location.hash='#listen';page.Study.nav()}
 return [before,menu.innerHTML];
}
const activeAdmin=await device('manager',{admin:true});
for(const markup of await sidebar(activeAdmin.state)){
 assert.equal(markup.split('href="'+prefix+'/account/admin.html"').length-1,1);
 assert(markup.includes('aria-label="Yönetici Paneli"')&&markup.includes('>Yönetim<'));
}
for(const state of [d1.state,{...d1.state,user:{...d1.state.user,user_metadata:{admin:true}}},{user:null},{...activeAdmin.state,membership:{plan:'admin',active:false}},{...activeAdmin.state,error:'session expired'}]){
 for(const markup of await sidebar(state))assert(!markup.includes('admin.html'));
}
if(process.env.PAGES)assert(file('account/admin.html').includes('Üye Yönetimi'));
console.log('PASS: admin-only pilot menu link, desktop and mobile labels, lesson tabs and role changes.');
const fresh=await dashboard('home');
assert(fresh('main').innerHTML.includes('İlk derse başla'));
assert(fresh('main').innerHTML.includes(prefix+'/lessons/1.html?level=easy#read'));
const fixture={'visit:46:hard':{firstAt:Date.now()-9*864e5,at:Date.now(),done:false},'completion:2':{completed:true},'word:map':{lemma:'map',meaning:'harita',addedAt:new Date().toISOString()}};
const existingHome=await dashboard('home',fixture);
assert(existingHome('main').innerHTML.includes(prefix+'/lessons/46.html?level=hard#read'));
for(const n of [10,20,30]){
 existingHome('minutes').value=String(n);existingHome('target').value='YDS';existingHome('choice').value='grammar';
 await existingHome('prefs').onsubmit({preventDefault(){}});
 assert.equal(fixture['study:preferences'].minutes,n);
 assert(existingHome('agenda').innerHTML.includes('Gramer çalışması'));
 assert.equal([...existingHome('agenda').innerHTML.matchAll(/(\d+) dk/g)].reduce((s,v)=>s+Number(v[1]),0),n);
}
const catalogView=await dashboard('lessons',fixture);
assert.equal(catalogView('count').textContent,'50 tema');
catalogView('field').value='Teknoloji';catalogView('status').value='done';catalogView('level').value='hard';
catalogView('.e-filters').oninput();
assert.equal(catalogView('count').textContent,'1 tema');
assert(catalogView('results').innerHTML.includes(prefix+'/lessons/2.html?level=hard#read'));
assert(catalogView('results').innerHTML.includes(prefix+'/lessons/2.html#listen'));
const historyView=await dashboard('progress',fixture);
assert(historyView('main').innerHTML.includes('İlk kez açılan metin</td><td>—</td><td>1'));
assert(historyView('main').innerHTML.includes('Eklenen kelime</td><td>1</td><td>—'));
assert(!(await dashboard('progress'))('main').innerHTML.includes('0%'));
const practice=await dashboard('',fixture,'coach');
assert(practice('e-flash').innerHTML.includes('id="response" hidden'));
practice('reveal').onclick();assert.equal(practice('response').hidden,false);
await practice('got').onclick();
assert.equal(S.cards(fixture).filter(c=>c.due<=Date.now()).length,0);
assert(practice('e-flash').innerHTML.includes('Tekrar tamamlandı'));
if(process.env.PAGES){
 const boot=file('home/index.html').match(/<script>([^<]*eng:pilot[^<]*)<\/script>/)[1];
 const flags=new Map();
 function tab(search){
  const obj={window:{},location:{search},URLSearchParams,sessionStorage:{setItem:(k,v)=>flags.set(k,v),getItem:k=>flags.get(k)}};
  vm.runInNewContext(boot,obj);return obj.window.engPilot;
 }
 assert.equal(tab(''),false);assert.equal(tab('?pilot=1'),true);assert.equal(tab(''),true);assert.equal(tab('?pilot=0'),false);assert.equal(tab(''),false);
 for(const folder of ['home','coach']){
  assert(file(folder+'/app.js').startsWith('if(!window.engPilot)'));
  const html=file(folder+'/index.html');assert(html.includes('platform/dashboard.js'));
  assert(html.indexOf('eng:pilot')<html.indexOf('platform/account.js'));
  const init=html.match(/<body><script>([^<]+)<\/script>/)[1];
  assert(html.includes('body.eng-pending main,body.eng-pending header{display:none!important}'));
  for(const engPilot of [false,true]){
   const classes=new Set();
   vm.runInNewContext(init,{window:{engPilot},document:{body:{classList:classes}}});
   assert.equal(classes.has('eng-pending'),engPilot);
  }
 }
 for(const name of fs.readdirSync('_site/lessons').filter(n=>/^\d+\.html$/.test(n))){
  const html=file('lessons/'+name);
  for(const id of ['read','reading-text','reading-controls','read-audio','read-start','read-rate','translation-open','dock-close','show-word-exams','tab-read'])assert(html.includes('id="'+id+'"'),name+' '+id);
  assert(html.includes('/Eng/platform/reader.js'),name);
 }
}
console.log('PASS: new member, resume at lesson 46, filters across 50 topics, weekly comparisons, personalised daily plan, flashcard and pilot navigation.');

// Verify the complete reading library, including source citations and choice integrity.
let generated=0;
for(let id=3;id<=50;id++){
 if(id===6)continue;
 const src=file('lessons/'+id+'.html');
 const catalog=JSON.parse(src.match(/const passageCatalog=([^\n]+?});/)[1]);
 const quizzes=S.textExercises(catalog,id);
 for(const level of Object.keys(S.levels)){
  const passage=catalog[level].paragraphs.join(' '),questions=quizzes[level];
  assert.equal(questions.length,5);
  assert.equal(new Set(questions.map(q=>q[0])).size,5,'Unique prompts '+id+' '+level);
  for(const q of questions){
   assert.equal(q.length,8);assert(q.every(x=>typeof x==='string'&&x.trim()));
   assert.equal(new Set(q.slice(1,6)).size,5,'Distinct answers for '+id+' '+level);
   assert(passage.includes(q[7]),'Quote '+id+' '+level);
   generated++;
  }
 }
}
assert.equal(generated,705);
console.log('PASS: 750 questions across 150 readings, including 705 source-based exercises.');

// Rehearse analytics with only the current member's sample records.
ctx.document.documentElement={dataset:{area:'home'}};
for(const id of ['tracking','insights'])vm.runInContext(file('platform/'+id+'.js'),ctx);
const today=Date.now(),sample={
 'visit:1:easy':{at:today,done:true},'visit:2:easy':{at:today,done:false},
 'read-done:1:easy':{at:today},'time:x':{day:S.day(),seconds:150},
 'drill:y':{at:today,items:[{correct:true,kind:'Kelime'},{correct:false,kind:'Kelime'}]},
 'reading-quiz:2:hard':{at:today,answers:[1,3,2,1,1]},
 'history:x':{finished:true,finishedAt:new Date().toISOString(),types:{Edat:{n:3,right:1}}}
};
const stats=S.analyze(sample);
assert.equal(stats.count,1);assert.equal(stats.streak,1);assert.equal(stats.all.n,10);assert.equal(stats.all.right,5);
assert.equal(stats.byPeriod(7).total.seconds,150);assert.equal(stats.byPeriod(7,-7).total.seconds,0);
assert.equal(stats.weak.kind,'Edat');assert.equal(stats.latest.n,3);assert.equal(S.analyze({}).all.n,0);
if(process.env.PAGES){
 const boot=file('home/index.html').match(/<script>([^<]*eng:pilot[^<]*)<\/script>/)[1];
 const shared=new Map(),storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)});
 function openNewTab(search){
  const stub={window:{},URLSearchParams,location:{search},localStorage:storage(shared),sessionStorage:storage(new Map())};
  vm.runInNewContext(boot,stub);return stub.window.engPilot;
 }
 assert(openNewTab('?pilot=1'));assert(openNewTab(''));assert(!openNewTab('?pilot=0'));assert(!openNewTab(''));
 for(const name of ['account/admin.html','account/index.html','lessons/46.html','home/index.html','offline/index.html','guess/index.html','denemeler/index.html','grammar/index.html','coach/index.html']){
  const html=file(name);assert(html.includes('/Eng/platform/campus.css'),name);assert(html.includes('/Eng/platform/study.js'),name);
 }
 assert(file('lessons/1.html').includes('recordFirstQuiz'));
}
console.log('PASS: reading completion, study time, period filters, exam accuracy, skill recommendation and navigation persistence.');
