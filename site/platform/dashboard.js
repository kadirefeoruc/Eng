(()=>{
if(!window.Study)return;
const {levels,escape:esc,cards,plan,icon,params,path,records,save,warn,u,history:exams,recent,state,addReview}=Study;
const $=id=>document.getElementById(id),view=params.get('view')||'home';
const main=document.querySelector('main');
if(!main||!['/home/','/coach/'].some(s=>path.includes(s)))return;
const link=(href,label,primary=false)=>`<a class="e-btn ${primary?'e-primary':''}" href="${esc(href)}">${esc(label)} ${icon('arrow')}</a>`;
const header=(tag,name,right='')=>`<div class="e-top"><div><span class="e-eyebrow">${esc(tag)}</span><h1>${esc(name)}</h1></div>${right}</div>`;
const box=(title,text,url,cta)=>`<section class="e-paper"><h2>${title}</h2><p>${text}</p>${link(url,cta)}</section>`;
const art=`<svg viewBox="0 0 400 245" aria-hidden="true" class="e-art">
<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(33)"><path d="M0 0v6" stroke="#235971" stroke-width="2"/></pattern></defs>
<circle cx="230" cy="128" r="104" fill="#2D6479"/><circle cx="230" cy="128" r="120" fill="none" stroke="#76acb7" stroke-opacity=".4" stroke-dasharray="2 5"/>
<circle cx="245" cy="88" r="40" fill="#ffcb82"/><path d="M73 210l92-117 24 28 42-55 53 69 31-35 76 110z" fill="#83c8bc"/><path d="M165 93l-15 79 39-51m42-55-4 119 57-50m31-35-4 87 80 23" fill="#438a95"/><path d="M265 155l50-55 76 110z" fill="url(#hatch)"/>
<g transform="translate(32 3)"><path d="M17 155q86 5 164 40 85-39 159-38l-39 61q-48-4-118 18-61-21-126-20z" fill="#f7ad78"/>
<path d="M29 148q98 4 152 48 81-50 154-49l-41 61q-60-4-112 21-39-19-119-23z" fill="#c4ddd9"/>
<path d="M53 123q94 16 128 73 47-62 137-75l-34 75q-63 2-103 33-46-33-104-34z" fill="#fffae8"/><path d="M181 196q47-62 137-75l-34 75q-63 2-103 33" fill="#dfeee3"/>
<path d="M87 148q58 13 81 45m-76-30q42 9 65 32m40-3q32-32 89-45m-77 46q36-25 72-29" stroke="#88b9b2" stroke-width="2" fill="none"/><path d="M233 172l17-7-14 49-6-8-9 9z" fill="#ee8257"/></g>
<g stroke="#fff7d4" fill="none" stroke-width="2"><path d="M118 40v22m-11-11h22m208-3v16m-8-8h16M62 88v14m-7-7h14"/></g><path d="M152 81l52-41-23 44-8-15z" fill="#f9e2bd"/><path d="M173 69l31-29-26 37z" fill="#fa9b62"/></svg>`;
function progress(db){
 const now=Date.now(),week=7*86400000;
 const period=(start,end)=>{
  const inside=t=>{let x=typeof t==='number'?t:Date.parse(t);return x>start&&x<=end};
  const rows=Object.entries(db),hist=exams(db).filter(a=>inside(a.finishedAt));
  const stats={};for(const a of hist)for(const [type,v] of Object.entries(a.types||{})){
   const d=stats[type]??={n:0,right:0};d.n+=v.n;d.right+=v.right;
  }
  return {read:rows.filter(([k,v])=>k.startsWith('visit:')&&inside(v.firstAt||v.at)).length,
   words:rows.filter(([k,v])=>k.startsWith('word:')&&inside(v.addedAt)).length,
   reviews:rows.filter(([k,v])=>k.startsWith('recall:')&&inside(v.at)).length,tests:hist.length,stats};
 };
 const a=period(now-week,now),b=period(now-2*week,now-week);
 const stat=v=>v?v.right+' / '+v.n+' ('+Math.round(v.right/v.n*100)+'%)':'—';
 const lines=[['İlk kez açılan metin','read'],['Eklenen kelime','words'],['Kelime tekrarı','reviews'],['Biten deneme','tests']].map(([l,k])=>[l,a[k]||'—',b[k]||'—']);
 for(const type of new Set([...Object.keys(a.stats),...Object.keys(b.stats)]))lines.push([esc(type),stat(a.stats[type]),stat(b.stats[type])]);
 return header('Çalışma günlüğü','Gelişimim',link('/home/','Ana sayfa'))+`<div class="e-paper"><table class="e-table"><thead><tr><th>Çalışma</th><th>Son 7 gün</th><th>Önceki 7 gün</th></tr></thead><tbody>${lines.map(l=>'<tr><td>'+l.join('</td><td>')+'</td></tr>').join('')}</tbody></table><p>Çizgi, bu dönem için kayıt olmadığını gösterir. Soru türleri tamamlanan denemelerdeki doğru sayısı üzerinden hesaplanır.</p>${link('/denemeler/','Denemelerim')}</div>`;
}
function coach(db,library){
 main.innerHTML=header('Kelime merkezi','Kelime Koçu',link('/home/?view=words','Kelimeler'))+'<section class="e-paper e-flash" id="e-flash"></section>';
 const panel=$('e-flash'),due=library.filter(w=>w.due<=Date.now());
 let i=0,hits=0;
 function draw(){
  const w=due[i];
  if(!w){
   const next=cards(db)[0];
   panel.innerHTML=`<h2>${i?'Tekrar tamamlandı':'Şu an bekleyen tekrar yok'}</h2><p>${i?hits+' / '+i+' kelimeyi hatırladın. ':''}${next?'Sıradaki tekrar '+new Date(next.due).toLocaleString('tr-TR'):'Bir metinden kelime seçerek ilk kartını oluştur.'}</p>${link('/home/?view=lessons','Metin seç',true)} ${link('/guess/','Bil Bakalım')}`;return;
  }
  panel.innerHTML=`<span class="e-eyebrow">KART ${i+1} / ${due.length}</span><h2 lang="en">${esc(w.lemma)}</h2><p lang="en">${esc(db['context:'+w.lemma]?.sentence||w.exampleEn||'')}</p><button class="e-btn e-primary" id="reveal">Anlamı göster</button><div id="response" hidden><h3>${esc(w.meaning)}</h3><p>${esc(w.pronunciation||w.ipa||'')}</p><div class="e-links"><button class="e-btn" id="again">10 dk sonra tekrarla</button><button class="e-btn e-primary" id="got">Hatırladım</button></div></div>`;
  $('reveal').onclick=()=>{$('reveal').hidden=true;$('response').hidden=false;$('got').focus()};
  for(const name of ['got','again'])$(name).onclick=async()=>{
   const ok=name==='got',event={term:w.lemma,correct:ok,at:Date.now()},key='recall:'+crypto.randomUUID();
   $('got').disabled=$('again').disabled=true;
   try{await save(key,event);db[key]=event;i++;hits+=Number(ok);draw()}
   catch(e){warn(e);$('got').disabled=$('again').disabled=false}
  };
 }
 draw();
}
async function start(){
 const info=await state,user=info.user;if(!user||info.error||info.membership?.active===false)return;
 const db=await records(),library=cards(db),due=library.filter(w=>w.due<=Date.now());
 document.body.classList.add('e-workspace');
 main.className='e-main';
 if(path.includes('/coach/'))return coach(db,library);
 const summary=Study.analyze?.(db);
 if(view==='practice'&&Study.practiceHub)return Study.practiceHub(main,db,summary);
 if(view==='progress'){main.innerHTML=progress(db);Study.progress?.(main,summary);return}
 const lessons=await fetch('/home/lessons.json').then(r=>r.json());
 let [id,level]=recent(db)||[];
 const last=lessons.find(l=>l.id===id),lesson=last||lessons[0],lv=Object.keys(levels).includes(level)?level:'easy';
 const done=l=>!!db['completion:'+l.id]?.completed;
 const read=u(lesson.id,'read',lv),listen=u(lesson.id,'listen'),learning=lessons.filter(done).length;
 if(view==='words'){
  main.innerHTML=header('Kişisel sözlük','Kelime Merkezi')+`<div class="e-links c-tool">${link('/home/?view=practice&mode=daily','Günün 5 kelimesi',true)}${link('/home/?view=practice&mode=match','Eşleştir')}${link('/home/?view=practice&mode=dictate','Dinle ve yaz')}</div><div class="e-grid">${box('Kelime Koçu',due.length+' kelimenin tekrar zamanı geldi.','/coach/','Tekrar et')}${box('Bil Bakalım','3.000 temel kelimeyle alıştırma yap.','/guess/','Oyunu aç')}${box('Kelimelerim',library.length+' kayıtlı kelime ve kalıp.',u(lesson.id,'words'),'Listeyi yönet')}</div><h2>Tekrar takvimi</h2><div class="e-paper">${library.length?library.map(w=>`<details class="e-detail"><summary>${esc(w.lemma)} <small>${w.due<=Date.now()?'Şimdi':new Date(w.due).toLocaleString('tr-TR')}</small></summary><p>${esc(w.meaning)}</p><p>${esc(w.pronunciation)}</p>${[...new Set([...(db['context:'+w.lemma]?.examples||[]),w.exampleEn].filter(Boolean))].map(v=>'<p lang="en">'+esc(v)+'</p>').join('')}</details>`).join(''):'<p>Bir derste kelimeye dokunup kaydet. İlk tekrarın burada görünecek.</p>'+link(read,'Okumaya başla')}</div>`;return;
 }
 if(view==='lessons'){
  main.innerHTML=header('50 tema / 150 metin','Dersler',link('/grammar/','Gramer'))+`<div class="e-links e-filters"><input type="search" aria-label="Tema ara" id="topic-search" placeholder="Tema ara"><select id="field" aria-label="Alan"><option value="">Tüm alanlar</option>${[...new Set(lessons.map(l=>l.field))].map(f=>'<option>'+esc(f)+'</option>').join('')}</select><select id="level" aria-label="Düzey"><option value="easy">Kolay</option><option value="medium">Orta</option><option value="hard">Zor</option></select><select id="status" aria-label="Tema durumu"><option value="">Tüm temalar</option><option value="active">Tamamlanmayan</option><option value="done">Tamamlanan</option></select><button class="e-btn" id="clear">Sıfırla</button></div><p id="count" role="status"></p><div id="results" class="e-grid"></div>`;
  function filter(){
   const list=lessons.filter(l=>(!$('field').value||l.field===$('field').value)&&(!$('status').value||done(l)===($('status').value==='done'))&&l.title.toLocaleLowerCase('tr').includes($('topic-search').value.trim().toLocaleLowerCase('tr')));
   $('count').textContent=list.length+' tema';const v=$('level').value;
   $('results').innerHTML=list.map(l=>`<article class="e-paper"><span class="e-eyebrow">${l.id.padStart(2,'0')} / ${esc(l.field)}</span><h2>${esc(l.title)}</h2><p>${done(l)?'Tema tamamlandı':(db['read-done:'+l.id+':'+v]||db['visit:'+l.id+':'+v]?.done)?'Metin okundu':db['visit:'+l.id+':'+v]?'Başladın':'Henüz başlamadın'}</p><div class="e-links">${link(u(l.id,'read',v),levels[v]+' oku')}<a href="${u(l.id,'listen')}">Dinle</a><a href="${u(l.id,'read',v).replace('#read','&quiz=1#read')}">5 soru</a></div></article>`).join('');
  }
  document.querySelector('.e-filters').oninput=filter;$('clear').onclick=()=>{for(const el of document.querySelectorAll('.e-filters select'))el.selectedIndex=0;$('topic-search').value='';filter()};filter();return;
 }
 let {minutes=20,target='YÖKDİL',choice='auto'}=db['study:preferences']||{};
 const stats=exams(db)[0]?.types||{},weak=summary?.weak?.kind||Object.keys(stats).filter(k=>stats[k].n>stats[k].right).sort((a,b)=>stats[a].right/stats[a].n-stats[b].right/stats[b].n)[0];
 const date=new Date().toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'});
 const name=user.user_metadata?.first_name||'';
 main.innerHTML=header(date,'Merhaba'+(name?', '+name:'')+'!',link('/home/?view=progress','Gelişimim'))+
 `<div class="e-feature"><div><span class="e-eyebrow">${last?'KALDIĞIN YER':'İLK DERSİN'} &nbsp; / &nbsp; ${levels[lv].toLocaleUpperCase('tr')}</span><h2>${esc(lesson.title)}</h2><p>Tema ${lesson.id.padStart(2,'0')} &nbsp; / &nbsp; ${esc(lesson.field)}</p><div class="e-links">${link(read,last?'Okumaya devam et':'İlk derse başla',true)}<a href="${listen}">${icon('listen')} Dinle</a></div></div>${art}</div>
 <div class="e-columns"><section class="e-paper"><div class="e-title"><h2>Bugünkü programın</h2><button id="change" class="e-link">Düzenle</button></div>
 <form id="prefs" hidden><label>Sınav <select id="target"><option>YÖKDİL</option><option>YDS</option></select></label><label>Süre <select id="minutes">${[10,20,30].map(m=>'<option value="'+m+'">'+m+' dakika</option>').join('')}</select></label><label>Öncelik <select id="choice"><option value="auto">Önerilen</option><option value="grammar">Gramer</option><option value="listen">Dinleme</option><option value="read">Okuma</option></select></label><button class="e-btn">Kaydet</button></form>
 <p id="plan-caption"></p><div id="agenda"></div></section><section class="e-paper"><h2>Çalışma özeti</h2>
 <p class="e-title">Tamamlanan tema <b>${learning} / 50</b></p><progress max="50" value="${learning}"></progress><p class="e-title">Kayıtlı kelime <b>${library.length}</b></p><p class="e-title">Tekrar zamanı gelen <b>${due.length}</b></p>${link(due.length?'/coach/':'/home/?view=words',due.length?'Tekrarı başlat':'Kelime Merkezi')}</section></div>
 <div class="e-links e-more">${link('/home/?view=lessons','Tüm dersler')}${link('/grammar/','Gramer')}${link('/denemeler/','Denemeler')}</div>`;
 function draw(){
  $('plan-caption').textContent=target+' hedefi • '+minutes+' dakika';
  const tasks=plan(minutes,due.length,weak,target);
  if(weak&&Study.urlFor)for(const task of tasks)if(task.label===weak+' çalışması')task.url=Study.urlFor(weak);
  if(!last)for(const a of tasks)if(a.url==='read')a.label='İlk dersine başla';
  if(choice!=='auto'){
   const alt={grammar:['Gramer çalışması','/grammar/'],read:['Okuma çalışması',read],listen:['Dinleme çalışması',listen]}[choice];
   if(alt)[tasks[0].label,tasks[0].url]=alt;
  }
  $('agenda').innerHTML=tasks.map((a,i)=>`<a class="e-task" href="${esc(({read,listen})[a.url]||a.url)}"><span>${i+1}</span><b>${esc(a.label)}</b><small>${a.min} dk</small>${icon('arrow')}</a>`).join('');
 }
 const updateGoal=Study.home?.(main,summary,minutes);
 $('target').value=target;$('minutes').value=minutes;$('choice').value=choice;
 $('change').onclick=()=>{$('prefs').hidden=!$('prefs').hidden};
 $('prefs').onsubmit=async e=>{e.preventDefault();minutes=+$('minutes').value;target=$('target').value;choice=$('choice').value;try{await save('study:preferences',{minutes,target,choice});$('prefs').hidden=true;draw();updateGoal?.(minutes)}catch(err){warn(err)}};draw();
}
start().catch(e=>{warn(e);if(main)main.innerHTML='<p>Çalışma verileri alınamadı.</p><a href="">Tekrar dene</a> · <a href="/home/?pilot=0">Klasik görünüm</a>'}).finally(()=>document.body.classList.remove('eng-pending'));
})();