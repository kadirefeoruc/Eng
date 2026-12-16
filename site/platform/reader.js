(()=>{
 if(!window.Study||!Study.lessonId)return;
 const {lessonId:id,records,save,warn,levels,params,escape:esc}=Study;
 const el=s=>document.getElementById(s);
 const before=document.querySelector('#read > .card:not(#reading-assessment):not(.course-completion)');
 const progressBox=document.createElement('div');progressBox.className='e-readprogress';el('reading-text').after(progressBox);
 const shortcut=document.createElement('button');shortcut.className='e-btn';shortcut.textContent='5 soruluk test';
 shortcut.onclick=()=>{const target=el('e-quiz')||el('reading-assessment');if(target){target.scrollIntoView({block:'start'});target.setAttribute('tabindex','-1');target.focus({preventScroll:true})}};
 progressBox.after(shortcut);
 const test=document.createElement('section');test.className='card e-quiz';test.id='e-quiz';
 const questions=Study.questions?.[id]||(id!=='1'&&Study.textExercises(passageCatalog,id));
 if(questions)before.after(test);
 let db={},ready=false;
 const key=()=>`visit:${id}:${activeLevel}`;

 async function update(k,v){
  db[k]=v;
  try{await save(k,v)}catch(e){warn(e)}
 }
 function score(level,qs,answers){
  const items=qs.map((q,i)=>{
   const correct=answers[i]===1,key='read:'+id+':'+level+':'+i;
   return {id:key,kind:'Okuma',correct,...(correct?{}:{miss:{id:key,kind:'Okuma',prompt:q[0],options:q.slice(1,6),answer:q[1],why:q[6]+' '+q[7]}})};
  });
  update('reading-quiz:'+id+':'+level,{answers,items,at:Date.now()});
 }
 Study.recordFirstQuiz=(level,qs,answers)=>score(level,qs.map(([prompt,choices,index,why])=>[prompt,choices[index],...choices.filter((_,i)=>i!==index),why,'']),qs.map((q,i)=>answers[i]===q[2]?1:2));
 function mark(done=false){
  if(!ready||!el('read').classList.contains('active'))return;
  const k=key(),old=db[k]||{},now=Date.now();
  if(done)update('read-done:'+id+':'+activeLevel,{at:now});
  update(k,{firstAt:old.firstAt||now,at:now,done:!!old.done||done||!!db['read-done:'+id+':'+activeLevel]});
  progressBox.innerHTML=`<span>${Object.keys(levels).map(l=>levels[l]+((db['read-done:'+id+':'+l]||db['visit:'+id+':'+l]?.done)?' ✓':'')).join('　')}</span><button type="button" class="e-btn" ${db[k].done?'disabled':''}>${db[k].done?'Metin okundu':'Bu metni okudum'}</button>`;
  progressBox.querySelector('button').onclick=()=>mark(true);
 }

 const tools=el('reading-controls');
 el('read-start').textContent='Dinle';el('translation-open').textContent='Türkçe';
 const speed=el('read-rate');speed.setAttribute('aria-label','Okuma hızı');for(const o of speed.options)o.textContent=Number(o.value).toLocaleString('tr-TR')+'×';
 const settings=document.createElement('details');settings.className='e-audio-more';settings.innerHTML='<summary>Diğer ses seçenekleri</summary>';
 settings.append(el('read-reset'),el('chosen-open'),tools.querySelectorAll('.controls')[1],el('read-audio'));tools.append(settings);
 const notice=el('conversation');if(notice){
  const n=document.createElement('p');n.className='e-paper';n.textContent='Canlı konuşma şu anda kapalı. Okuma bölümünde bir kelime seçerek hazır cümle açıklamalarını dinleyebilirsin.';notice.prepend(n);
  for(const control of notice.querySelectorAll('button,textarea,select,input'))control.disabled=true;
 }
 let lastButton;
 document.addEventListener('click',e=>{
  const word=e.target.closest('#reading-text .word,#transcript .word');
  if(!word)return;
  lastButton=word;
  const add=el('unknown');if(!add)return;
  const term=lemma(word.textContent.trim()),k='context:'+term;
  const sentence=word.closest('#reading-text')?readingParagraphsEn.join(' ').match(/[^.!?]+[.!?]+/g)?.[+word.dataset.sentence]?.trim():word.closest('p')?.textContent;
  if(!sentence)return;
  const remember=()=>{
   if(!ready||!words.some(w=>w.lemma===term))return;
   const examples=Study.unique([sentence,...(db[k]?.examples||[])]).slice(0,5);
   update(k,{sentence,examples});
  };
  if(add.getAttribute('aria-pressed')==='true')remember();
  add.addEventListener('click',remember);
  el('study-dock').scrollTop=0;
  el('dock-close').focus({preventScroll:true});
 });
 el('dock-close').addEventListener('click',()=>lastButton?.focus({preventScroll:true}));
 function quiz(level,ids=[0,1,2,3,4],answers=[],at=0){
  if(!questions)return;
  const qs=questions[level];
  const k='reading-quiz:'+id+':'+level;
  if(!answers.length&&db[k]?.answers?.length===5){answers=db[k].answers.slice();at=5}
  const done=at>=ids.length;
  test.innerHTML=`<div class="e-title"><h3>Okuma değerlendirmesi</h3><small>${levels[level]}</small></div>`;
  if(done){
   const wrong=qs.map((q,i)=>answers[i]===1?-1:i).filter(i=>i>=0);
   test.innerHTML+=`<p><b>${5-wrong.length} doğru, ${wrong.length} yanlış</b></p>`+
    qs.map((q,i)=>`<details class="e-detail" ${wrong.includes(i)?'open':''}><summary>${i+1}. ${wrong.includes(i)?'Yanlış':'Doğru'} — ${esc(q[0])}</summary><p>Yanıtın: ${esc(q[answers[i]])}</p><b>Doğru cevap: ${esc(q[1])}</b><p>${esc(q[6])}</p><q lang="en">${esc(q[7])}</q></details>`).join('')+
    `<div class="e-links">${wrong.length?'<button class="e-btn e-primary" id="retry-wrong">Yanlışları tekrar çöz</button>':''}<button class="e-btn" id="start-over">Baştan çöz</button></div>`;
   if(wrong.length)el('retry-wrong').onclick=()=>quiz(level,wrong,answers.slice());
   el('start-over').onclick=()=>quiz(level,undefined,Array(5));return;
  }
  const number=ids[at],q=qs[number],order=[1,2,3,4,5];
  for(let j=4;j>0;j--){const a=Math.floor(Math.random()*(j+1));[order[a],order[j]]=[order[j],order[a]]}
  test.innerHTML+=`<fieldset><legend>${at+1} / ${ids.length}　${esc(q[0])}</legend>${order.map(n=>`<label><input type="radio" name="q" value="${n}" ${answers[number]===n?'checked':''}>${esc(q[n])}</label>`).join('')}</fieldset><div class="e-links"><button id="q-back" class="e-btn" ${at?'':'disabled'}>Önceki</button><button id="q-next" class="e-btn e-primary" ${answers[number]?'':'disabled'}>${at+1===ids.length?'Sonuçları göster':'Sonraki soru'}</button></div>`;
  test.onchange=e=>{answers[number]=Number(e.target.value);el('q-next').disabled=false};
  el('q-back').onclick=()=>quiz(level,ids,answers,at-1);
  el('q-next').onclick=()=>{
   if(at+1===ids.length)score(level,qs,answers);
   quiz(level,ids,answers,at+1);test.scrollIntoView({block:'nearest'});
  };
 }
 records().then(data=>{
  db=data;
  let tries=0;
  function setup(){
   if(!loaded){if(++tries<120)setTimeout(setup,200);else warn(Error('Ders kaydı bekleniyor. Sayfayı yenileyebilirsin.'));return}
   ready=true;
   const wanted=params.get('level');
   if(Object.keys(levels).includes(wanted)&&activeLevel!==wanted)selectPassage(wanted);
   if(location.hash==='#exams'&&params.get('exam')==='word')el('show-word-exams').click();
   const refresh=()=>{mark();quiz(activeLevel)};
   refresh();
   document.querySelectorAll('[data-level]').forEach(b=>b.addEventListener('click',refresh));
   el('tab-read').addEventListener('click',()=>mark());
   document.querySelectorAll('[role=tab]').forEach(b=>b.addEventListener('click',()=>Study.nav()));
   if(params.get('quiz')==='1')shortcut.click();else if(!location.hash||location.hash==='#read')window.scrollTo(0,0);
  }
  setup();
 }).catch(warn);
})();