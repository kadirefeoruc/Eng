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
vm.runInContext(file('denemeler/app.js')+'\nglobalThis.persist=archive;',sandbox);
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
 const storage=new Map(),user={id:uid},session={access_token:'fixture',verified_at:Date.now(),expires_at:Date.now()/1000+3600,user};
 storage.set('eng:supabase:session',JSON.stringify(session));
 const route=[],stub={Response,URL,crypto,Date,location:{pathname:'/Eng/home/',href:'https://example.test/Eng/home/',origin:'https://example.test',replace:v=>route.push(v),assign:v=>route.push(v)},navigator:{onLine:true},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{documentElement:{append(){}},createElement:()=>({remove(){}}),addEventListener(){}},addEventListener(){}};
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
