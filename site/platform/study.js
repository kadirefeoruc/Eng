(()=>{
'use strict';
if(!window.engPilot)return;
const stages=[1,3,7,14,30], DAY=86400000;
const levels={easy:'Kolay',medium:'Orta',hard:'Zor'};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const unique=arr=>[...new Set(arr.filter(Boolean))];
const addReview=(old,correct,now)=>{
 const current=old?.step||0;
 const step=correct?Math.min(stages.length,current+Number(!old||now>=old.due)):0;
 return {step,due:correct?(old&&now<old.due?old.due:now+DAY*stages[step-1]):now+600000,at:now,correct};
};
// Per-answer records give concurrent sessions independent keys. Rebuild in time order.
function cards(db,now=Date.now()){
 const events={},words=new Map();
 for(const [k,v] of Object.entries(db)){
  if(k.startsWith('recall:')&&v?.term&&Number.isFinite(v.at))(events['#'+v.term]??=[]).push(v);
  if(k.startsWith('word:')&&v?.lemma&&v.meaning)words.set(v.lemma,v);
 }
 return [...words].map(([term,w])=>{
  let state;
  for(const e of (events['#'+term]||[]).sort((a,b)=>a.at-b.at||Number(b.correct)-Number(a.correct)))state=addReview(state,e.correct,e.at);
  return {...w,...state,due:state?.due??now};
 }).sort((a,b)=>a.due-b.due||a.lemma.localeCompare(b.lemma));
}
function group(category){
 const s=category.toLocaleLowerCase('tr');
 if(/bağlaç/.test(s))return 'Bağlaç';
 if(/edat/.test(s))return 'Edat';
 if(/dil bilgisi|cloze/.test(s))return 'Dil bilgisi';
 if(/kelime/.test(s))return 'Kelime';
 if(/çeviri/.test(s))return 'Çeviri';
 if(/okuma|paragraf|bütünlüğ/.test(s))return 'Okuma';
 return 'Cümlede anlam';
}
function result(bank,a){
 const types={};let correct=0,blank=0;
 const review=bank.questions.map((q,i)=>{
  const kind=group(q.category||q.type||'');
  const t=types[kind]??={n:0,right:0};t.n++;
  const mark=a.answers[i]===q.answerIndex?'Doğru':Number.isInteger(a.answers[i])?'Yanlış':'Boş';
  if(mark==='Doğru'){t.right++;correct++}if(mark==='Boş')blank++;
  return {kind,mark};
 });
 return {correct,blank,wrong:review.length-blank-correct,types,review};
}
function plan(minutes,due,weak,target){
 const total=[10,20,30].includes(+minutes)?+minutes:20;
 const work=[];let left=total;
 function add(label,url,min){if(left>=min){work.push({label,url,min});left-=min}}
 if(due)add('Kelime tekrarı','/coach/',5);
 if(weak)add(weak+' çalışması',practice(weak),5);
 add('Dersine devam et','read',Math.min(10,left));
 if(left>=10)add(target+' deneme pratiği','/denemeler/?track='+(target==='YDS'?'yds':'yokdil'),10);
 if(left)add('Dinleme çalışması','listen',left);
 return work.filter(x=>x.min>0);
}
function practice(kind){
 const topics={'Bağlaç':'cefr-a2-26','Edat':'cefr-a1-13','Dil bilgisi':'cefr-b2-45','Cümlede anlam':'cefr-b2-44'};
 if(['Kelime','Okuma','Çeviri','Cümlede anlam','Dil bilgisi','Edat','Bağlaç'].includes(kind))return '/home/?view=practice&mode=focus&kind='+encodeURIComponent(kind);
 return topics[kind]?'/grammar/#'+topics[kind]:kind==='Kelime'?'/coach/':'/home/?view=lessons';
}
const patterns={
 drill:'M14 2 4 14h7l-1 8 10-12h-7z',more:'M4 6h16M4 12h16M4 18h16',
 fire:'M13 2c2 6-4 6-2 11 2 0 4-2 5-5 9 11-3 18-10 11-5-6 1-11 1-11l1 4c1-5 2-6 5-10Z',
 target:'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4m0 4 9-9M17 3v4h4',
 award:'M19 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0M8 15l-1 7 5-3 5 3-1-7',
 type:'M4 7V4h16v3M12 4v16M8 20h8',
 swap:'M3 8h17l-4-4M21 16H4l4 4',
 puzzle:'M3 4h8v5H3zM14 4h7v5h-7zM3 14h5v5H3zM11 14h10v5H11z',
 home:'M3 10 12 3l9 7v10h-6v-7H9v7H3z',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 cards:'M6 6h15v15H6z M3 16V3h13 M10 12h7m-7 4h4',
 test:'M8 5H4v16h16V5h-4 M8 3h8v4H8z M8 13l3 3 5-5',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2a8 6 0 0 1 16 0v2',
 admin:'M12 2 4 5v6c0 5 3 8 8 11 5-3 8-6 8-11V5z M8.5 11.5l2.4 2.4 4.8-5',
 chart:'M3 20h18M6 16v-5m6 5V5m6 11V8',
 arrow:'M4 12h16m-6-6 6 6-6 6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 listen:'M3 16v-5a9 9 0 1 1 18 0v5M3 13h5v7H5q-2 0-2-2zM21 13h-5v7h3q2 0 2-2z',
 check:'M4 12l5 5L20 6',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7'
};
const icon=n=>`<svg class="e-icon" width="21" height="21" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${patterns[n]}"/></svg>`;
const params=new URLSearchParams(location.search),path=location.pathname;
const state=window.EngAccount.ready;
async function records(){
 const current=await state;
 if(!current?.user||current.error||current.membership?.active===false)throw Error('Oturumunu kontrol et.');
 const res=await fetch('/api/records');if(!res.ok)throw Error('Kayıtlar alınamadı.');
 return Object.fromEntries((await res.json()).items.map(x=>[x.key,x.key.startsWith('progress:')&&x.updatedAt?{...x.value,updatedAt:x.updatedAt}:x.value]));
}
async function save(key,value){
 const res=await fetch('/api/records',{method:'PUT',body:JSON.stringify({key,value})});
 if(!res.ok)throw Error('Kayıt yapılamadı. Cihazda boş alan ve bağlantı olup olmadığını kontrol et.');
}
function warn(e){
 let h=document.getElementById('e-warning');
 if(!h){h=document.createElement('p');h.id='e-warning';h.setAttribute('role','alert');document.body.prepend(h)}
 h.textContent=e.message||'İşlem yapılamadı. Bağlantını kontrol et.';
}
const u=(id,tab='read',level='')=>'/lessons/'+id+'.html'+(level?'?level='+level:'')+'#'+tab;
const history=db=>Object.entries(db).filter(([k,a])=>k.startsWith('history:')&&a?.finished).map(([,a])=>a).sort((a,b)=>Date.parse(b.finishedAt)-Date.parse(a.finishedAt));
function recent(db){
 const entries=Object.entries(db);
 const visit=entries.filter(([k,v])=>/^visit:\d+:(easy|medium|hard)$/.test(k)&&v?.at).sort((a,b)=>b[1].at-a[1].at)[0];
 if(visit)return visit[0].split(':').slice(1);
 // Older records have no visit events. Use only this account's saved progress.
 const prior=entries.filter(([k,v])=>/^progress:\d+$/.test(k)&&v).sort((a,b)=>(Date.parse(b[1].updatedAt)||0)-(Date.parse(a[1].updatedAt)||0))[0];
 if(prior)return [prior[0].split(':')[1],prior[1].level||'easy'];
}
const lessonId=path.match(/\/lessons\/(\d+)(?:\.html)?\/?$/)?.[1];
let canManage=false;
function nav(){
 const view=params.get('view'),tab=location.hash;
 const current=/\/account\/admin(?:\.html)?\/?$/.test(path)?'admin':view==='practice'?'drill':view==='progress'?'chart':path.includes('/account/')||path.includes('/offline/')?'user':
 path.includes('/coach/')||path.includes('/guess/')||tab==='#words'||view==='words'?'cards':
 path.includes('/denemeler/')||tab==='#exams'?'test':
 lessonId||path.includes('/grammar/')||view==='lessons'?'book':'home';
 const items=[['home','Ana Sayfa','/home/'],['drill','Pratik','/home/?view=practice'],['book','Dersler','/home/?view=lessons'],['cards','Kelimeler','/home/?view=words'],['test','Sınav','/denemeler/'],['chart','Gelişimim','/home/?view=progress'],['user','Profil','/account/']];
 const adminLink=canManage?`<a class="e-nav e-admin" ${current==='admin'?'aria-current="page"':''} aria-label="Yönetici Paneli" href="/account/admin.html">${icon('admin')}<span>Yönetici Paneli</span><span aria-hidden="true">Yönetim</span></a>`:'';
 const menu=document.getElementById('eng-rail')||document.createElement('nav');menu.id='eng-rail';menu.setAttribute('aria-label','Bölümler');
 menu.innerHTML=`<a class="e-brand" href="/home/"><span>${icon('book')}</span>İngilizce Eğitim</a><small>ÇALIŞMA ALANI</small>`+
 items.map(([id,title,href],i)=>`<a class="e-nav${i>=4?' e-extra':''}" ${current===id?'aria-current="page"':''} href="${href}">${icon(id)}${title}</a>`).join('')+
 adminLink+`<button type="button" id="e-menu" aria-expanded="false">${icon('more')}Menü</button>`+
 `<div class="e-railFoot"><a href="/grammar/">${icon('book')} Gramer</a><a href="/offline/">Çevrimdışı kullanım</a><a href="/home/?pilot=0">Klasik görünüme dön</a></div>`;
 const toggle=menu.querySelector?.('#e-menu');
 if(toggle){
  const close=()=>{menu.classList.remove('is-open');toggle.setAttribute('aria-expanded','false')};
  close();
  toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(menu.classList.toggle('is-open')));
  menu.onkeydown=e=>{if(e.key==='Escape'){close();toggle.focus()}};
  if(!menu.isConnected)document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.querySelector('#e-menu')?.getAttribute('aria-expanded')==='true'&&menu.querySelector('#e-menu').click()});
 }
 if(!menu.isConnected)document.body.prepend(menu);
}
window.Study={nav,levels,escape,unique,addReview,cards,group,result,practice,plan,icon,params,path,state,records,save,warn,u,history,recent,lessonId};
if(!document.body)return;
state.then(info=>{
 if(info.error||!info.user||info.membership?.active===false)return;
 canManage=info.membership?.plan==='admin'&&info.membership.active===true;
 document.body.classList.add('eng26');
 nav();addEventListener('hashchange',nav);
 if(path.includes('/account/')){
  const membership=document.getElementById('membership');
  if(membership){
   const row=document.createElement('div');row.className='e-links';
   row.innerHTML='<a href="/home/?view=progress">Gelişimim</a><a href="/offline/">Çevrimdışı dersler</a><a href="/home/?pilot=0">Klasik görünüme dön</a>';
   membership.prepend(row);
   const count=document.querySelector('.active-members');if(count)row.append(count);
  }
 }
}).catch(warn);
})();