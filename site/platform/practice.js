(()=>{
 if(!window.Study)return;
 const {params,escape:esc,icon,day,save,warn,group,history}=Study;
 const $=id=>document.getElementById(id);
 const base='/home/?view=practice';
 const modes=[
  ['errors','reset','Yanlışlarım','Yanlış ve boş bıraktığın soruları tekrar çöz.'],
  ['daily','cards','Günün 5 kelimesi','Her gün yeni bir kelime grubu.'],
  ['match','puzzle','Kelime eşleştir','Beş kelimeyi Türkçe karşılıklarıyla eşleştir.'],
  ['order','swap','Cümle kur','Sözcükleri örnek cümleye göre sırala.'],
  ['cloze','type','Boşluk doldur','Dil bilgisi ve bağlaçları pekiştir.'],
  ['dictate','listen','Dinle ve yaz','İngilizce cümleyi dinle ve yaz.'],
  ['en','book','İngilizceden Türkçeye','İngilizce cümlenin anlamını bul.'],
  ['tr','swap','Türkçeden İngilizceye','İngilizce karşılığı seç.'],
  ['read','book','Okuma testi','Kısa bir metin ve ona bağlı sorular.'],
  ['quick','drill','Hızlı pratik'],['five','cards','Kelime ve gramer'],['mixed','target','Karma pratik'],
  ['timed','clock','Süreli deneme'],['mini','test','Mini sınav'],['focus','target','Konu çalışması']
 ];
 const shuffle=a=>{
  const r=[...a];
  for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]]}
  return r;
 };
 const href=(m,label)=>`<a class="e-btn" href="${base}&mode=${m}">${label} ${icon('arrow')}</a>`;
 const button=(id,name,primary=false)=>`<button type="button" id="${id}" class="e-btn ${primary?'e-primary':''}">${name}</button>`;
 const header=title=>`<div class="e-top"><div><span class="e-eyebrow">Pratik merkezi</span><h1>${esc(title)}</h1></div><a class="e-btn" href="${base}">Tüm pratikler</a></div>`;
 function menu(main,s){
  main.innerHTML=`<div class="e-top"><div><span class="e-eyebrow">Kısa çalışmalar</span><h1>Pratik merkezi</h1></div>${href('errors','Yanlışlarım')}</div>${Study.recommendation(s)}${Study.quick()}
   <div class="e-title c-tool"><h2>Mini sınav</h2><div class="e-links">${[5,10,20].map(n=>href('mini&n='+n,n+' soru')).join('')}</div></div>
   <div class="e-grid c-modes">${modes.filter(m=>m[3]).map(([key,ic,title,copy])=>`<a class="e-paper" href="${base}&mode=${key}"><i>${icon(ic)}</i><h2>${title}</h2><p>${copy}</p></a>`).join('')}</div>
   <div class="e-paper c-tool"><h2>Tekrar listem</h2><p>${s.due} kelime tekrar bekliyor. ${s.known} kelimeyi en az üç aşamada hatırladın.</p><div class="e-links"><a class="e-btn" href="/coach/">Kelime Koçu</a><a class="e-btn" href="/guess/">Bil Bakalım</a><a class="e-btn" href="/home/?view=lessons">150 okuma metni</a></div></div>`;
 }
 async function get(url){
  const r=await fetch(url);
  if(!r.ok)throw Error('Soru kaynağına erişilemedi. Bağlantını kontrol ederek tekrar dene.');
  return r.json();
 }
 function catalog(banks,topics){
  const exams=banks.flatMap(b=>b.questions.map(q=>({id:'bank:'+b.id+':'+b.version+':'+q.id,kind:group(q.category),passage:q.passage,prompt:q.prompt,options:q.options,answer:q.options[q.answerIndex],why:q.explanation})));
  const grammar=topics.flatMap(t=>t.questions.map((q,i)=>({id:'grammar:'+t.id+':'+i,kind:/Conjunctions/.test(t.title)?'Bağlaç':/Prepositions/.test(t.title)?'Edat':'Dil bilgisi',prompt:q.prompt,options:q.options,answer:q.options[q.answer],why:q.explanationTr})));
  const samples=topics.flatMap(t=>t.examples.map((ex,i)=>({...ex,id:t.id+':'+i}))).filter(x=>x.en&&x.tr);
  return {exams,grammar,samples};
 }
 function previous(db,banks,exams){
  const seen=new Map();
  function record(item,at){
   if(!item?.id||!at||seen.get(item.id)?.at>at)return;
   seen.set(item.id,{at,miss:item.correct?null:item.miss});
  }
  for(const h of history(db)){
   const b=banks.find(b=>b.id===h.bankId&&(!h.version||b.version===h.version));
   if(!b||!h.answers)continue;
   b.questions.forEach((q,i)=>{
    const miss=exams.find(x=>x.id==='bank:'+b.id+':'+b.version+':'+q.id);
    record({id:miss.id,correct:h.answers[i]===q.answerIndex,miss},Date.parse(h.finishedAt));
   });
  }
  for(const [key,row] of Object.entries(db))if(/^(drill|reading-quiz):/.test(key)&&Array.isArray(row?.items))
   for(const item of row.items)record(item,item.at||row.at);
  return seen;
 }
 function build(mode,db,s,banks,topics,words){
  const {exams,grammar,samples}=catalog(banks,topics),seen=previous(db,banks,exams);
  const fresh=pool=>shuffle(pool).sort((a,b)=>(seen.get(a.id)?.at||0)-(seen.get(b.id)?.at||0));
  const pack=[...exams,...grammar],weak=s.weak?.kind;
  const errorList=[...seen.values()].map(x=>x.miss).filter(Boolean);
  const count=Number(params.get('n'));
  if(mode==='errors')return shuffle(errorList).slice(0,20);
  if(mode==='mini'||mode==='timed')return fresh(exams).slice(0,mode==='mini'&&[5,10,20].includes(count)?count:20);
  if(mode==='cloze')return fresh(grammar).slice(0,5);
  if(mode==='read'){
   const pool=fresh(exams.filter(q=>q.passage&&q.kind==='Okuma'));
   const first=pool.find(q=>pool.some(r=>q!==r&&q.passage===r.passage))||pool[0];
   return pool.filter(q=>q.passage===first.passage);
  }
  if(mode==='focus'){
   const kind=params.get('kind')||weak;
   if(kind==='Dinleme')mode='dictate';
   else if(kind==='Kelime')mode='daily';
   else if(kind==='Cümle kurma')mode='order';
   else{
    const selected=fresh(pack.filter(q=>q.kind===kind));
    if(selected.length)return selected.slice(0,5);
    mode='quick';
   }
  }
  if(['order','dictate','tr','en'].includes(mode)){
   const side=mode==='en'?'tr':'en';
   return fresh(samples.filter(x=>x.en.split(' ').length>=4&&x.en.length<100).map(x=>{
    const id=mode+':'+x.id;
    if(mode==='order'||mode==='dictate')return {id,kind:mode==='order'?'Cümle kurma':'Dinleme',type:mode,prompt:mode==='order'?x.tr:'Cümleyi dinle ve İngilizce yaz.',answer:x.en,why:x.tr};
    const options=[x[side],...new Set(shuffle(samples).map(y=>y[side]).filter(v=>v!==x[side]))].slice(0,4);
    return {id,kind:'Çeviri',prompt:x[side==='en'?'tr':'en'],options,answer:x[side],why:x.en+' — '+x.tr};
   })).slice(0,5);
  }
  if(mode==='daily'||mode==='five'||mode==='match'){
   const useful=words.filter(w=>w.w.length>3&&w.tr&&w.tr.length<70);
   const start=Math.floor(Date.parse(day())/86400000)*5%useful.length;
   const pool=mode==='match'?shuffle(useful):useful.slice(start).concat(useful.slice(0,start));
   const choices=[];
   for(const w of pool){
    if(!choices.some(x=>x.tr===w.tr||x.w===w.w))choices.push(w);
    if(choices.length===5)break;
   }
   const qs=choices.map(w=>({id:'vocab:'+w.rank,kind:'Kelime',prompt:w.w,answer:w.tr,options:choices.map(x=>x.tr),why:w.w+' '+w.ipa+' — '+w.tr,word:{lemma:w.w,word:w.w,meaning:w.tr,ipa:w.ipa}}));
   return mode==='five'?qs.concat(fresh(grammar).slice(0,3)):qs;
  }
  if(mode==='mixed'){
   const priority=shuffle(errorList).slice(0,4).concat(fresh(pack.filter(q=>q.kind===weak)).slice(0,4),fresh(exams).slice(0,5),fresh(grammar));
   return [...new Map(priority.map(q=>[q.id,q])).values()].slice(0,15);
  }
  return fresh(grammar.filter(q=>q.kind===weak)).slice(0,1).concat(fresh(grammar.filter(q=>q.kind!==weak))).slice(0,3);
 }
 const norm=s=>String(s).toLowerCase().replace(/[’‘]/g,"'").replace(/[.?!,;:“”"]/g,'').replace(/\s+/g,' ').trim();
 function run(main,db,mode,title,queue){
  main.innerHTML=header(title)+'<section class="e-paper c-run" id="c-run"></section>';
  const host=$('c-run'),session='drill:'+crypto.randomUUID(),items=[];
  let pos=0,locked=false,timer,finished=false,utterance;
  const end=mode==='timed'?Date.now()+30*60*1000:0;
  const matches=mode==='match'?shuffle(queue.map(q=>q.answer)):[];
  const stop=()=>{if(utterance){utterance.onerror=null;window.speechSynthesis?.cancel();utterance=null}};
  addEventListener('pagehide',()=>{stop();clearInterval(timer)},{once:true});
  function finish(){
   stop();clearInterval(timer);finished=true;host.removeAttribute('data-running');
   const correct=items.filter(i=>i.correct).length,errors=items.filter(i=>!i.correct);
   host.innerHTML=`<span class="e-eyebrow">${items.length===queue.length?'Çalışma tamamlandı':'Süre doldu'}</span>
    <h2>${correct} doğru · ${errors.length} yanlış${queue.length>items.length?' · '+(queue.length-items.length)+' boş':''}</h2>
    <progress value="${correct}" max="${queue.length}"></progress>
    ${errors.map(({miss:q})=>`<details class="e-detail"><summary>${esc(q.prompt)}</summary><p>${esc(q.answer)}</p>${esc(q.why)}</details>`).join('')}
    <div class="e-links c-tool">${errors.length?href('errors','Yanlışlarımı çöz'):''}${href('quick','3 soru daha')}<a class="e-btn e-primary" href="/home/?view=progress">Gelişimim</a></div>`;
   host.scrollIntoView({block:'nearest'});
  }
  if(!queue.length){host.innerHTML='<h2>Tekrar bekleyen soru yok</h2><p>Yeni pratiklerdeki ve denemelerdeki yanlışların buraya eklenecek.</p>'+href('quick','3 soruyla başla');return}
  host.dataset.running='true';
  function clock(){
   const seconds=Math.ceil((end-Date.now())/1000);
   if(seconds<=0)return finish();
   if($('remaining'))$('remaining').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  }
  if(end)timer=setInterval(clock,1000);
  function draw(){
   const q=queue[pos];if(!q)return finish();
   locked=false;
   host.innerHTML=`<div class="e-title"><span class="e-eyebrow">${esc(q.kind)} · ${pos+1} / ${queue.length}</span><b id="remaining"></b></div><progress value="${pos}" max="${queue.length}"></progress>
    ${q.passage?`<p class="c-passage" lang="en">${esc(q.passage)}</p>`:''}
    <h2 tabindex="-1" id="c-question">${esc(q.prompt)}</h2>
    <div id="c-input"></div><div id="c-feedback" role="status"></div>`;
   if(end)clock();
   if(pos)$('c-question')?.focus();
   const input=$('c-input'),feedback=$('c-feedback');
   async function commit(value){
    if(locked||finished)return;
    if(end&&Date.now()>=end)return finish();
    locked=true;stop();
    const correct=q.options?value===q.answer:norm(value)===norm(q.answer);
    const now=Date.now(),item={id:q.id,kind:q.kind,at:now,correct,...(!correct?{miss:q}:{})};
    items.push(item);
    for(const b of input.querySelectorAll('button,input')){b.disabled=true;if(b.dataset.option===q.answer)b.classList.add('c-right');else if(b.dataset.option===value)b.classList.add('c-wrong')}
    try{
     await save(session,{mode,items,at:now});
     if(q.word){
      const k='word:'+q.word.lemma;
      if(!db[k]){db[k]={...q.word,addedAt:new Date().toISOString()};await save(k,db[k])}
      await save('recall:'+crypto.randomUUID(),{term:q.word.lemma,at:now,correct});
     }
    }catch(e){warn(e)}
    if(finished)return;
    feedback.className=correct?'c-right':'c-wrong';
    feedback.innerHTML=`<strong>${correct?'Doğru!':'Doğru yanıt · '+esc(q.answer)}</strong><p>${esc(q.why)}</p>${button('c-next',pos===queue.length-1?'Sonuçlar':'Sıradaki soru',true)}`;
    $('c-next').onclick=()=>{pos++;draw()};$('c-next').focus({preventScroll:true});feedback.scrollIntoView({block:'nearest'});
   }
   if(q.type==='order'){
    const original=q.answer.split(/\s+/),words=shuffle(original),chosen=[];
    if(words.join(' ')===q.answer)words.push(words.shift());
    input.innerHTML='<p>Örnek cümleyi kur. Geri almak için seçtiğin sözcüğe dokun.</p><div class="c-line e-links" id="built"></div><div class="e-links" id="tokens"></div>'+button('verify','Kontrol et',true);
    function redraw(){
     for(const [id,idx] of [['built',chosen],['tokens',words.map((_,i)=>i).filter(i=>!chosen.includes(i))]]){
      $(id).replaceChildren();
      for(const n of idx){const el=document.createElement('button');el.className='e-btn';el.textContent=words[n];el.onclick=()=>{if(chosen.includes(n))chosen.splice(chosen.indexOf(n),1);else chosen.push(n);redraw()};$(id).append(el)}
     }
     $('verify').disabled=chosen.length!==words.length;
    }
    $('verify').onclick=()=>commit(chosen.map(i=>words[i]).join(' '));redraw();
   }else if(q.type==='dictate'){
    input.innerHTML=button('play','Dinle')+'<p id="speech-note" role="status">Noktalama ve büyük harfler sonucu etkilemez.</p><form><input type="text" placeholder="Duyduğun cümle" aria-label="Duyduğun cümle" required autocomplete="off" spellcheck="false"><button class="e-btn e-primary">Kontrol et</button></form>';
    const alt=()=>{$('speech-note').textContent='Ses kullanılamıyor. Bu cümleyi İngilizce yazabilirsin. '+q.why};
    $('play').onclick=()=>{
     stop();if(!window.speechSynthesis)return alt();
     utterance=new SpeechSynthesisUtterance(q.answer);utterance.lang='en-GB';utterance.rate=.85;
     utterance.onerror=alt;speechSynthesis.speak(utterance);
    };
    input.querySelector('form').onsubmit=e=>{e.preventDefault();const v=input.querySelector('input').value.trim();if(v)commit(v)};
   }else{
    const opts=matches.length?matches:shuffle(q.options);
    opts.forEach((v,i)=>{
     const el=document.createElement('button');el.className='c-option';el.dataset.option=v;
     el.innerHTML=`<span>${String.fromCharCode(65+i)}</span>${esc(v)}`;
     if(matches.length&&items.some((x,n)=>x.correct&&queue[n].answer===v))el.disabled=true;
     el.onclick=()=>commit(v);input.append(el);
    });
   }
  }
  draw();
 }
 Study.practiceHub=async(main,db,s)=>{
  const mode=params.get('mode'),meta=modes.find(([key])=>key===mode);
  if(!meta)return menu(main,s);
  main.innerHTML=header(meta[2])+'<p role="status">Sorular hazırlanıyor…</p>';
  try{
   const exams=['errors','mini','read','mixed','timed','focus'].includes(mode);
   const [topics,words,banks]=await Promise.all([
    get('/grammar/cefr-topics.json'),
    ['daily','five','match','focus'].includes(mode)?get('/guess/words.json'):[],
    exams?Promise.all(['yds-1','yds-2','yokdil-1','yokdil-2'].map(id=>get('/denemeler/'+id+'.json'))):[]
   ]);
   run(main,db,mode,meta[2],build(mode,db,s,banks,topics,words));
  }catch(e){main.innerHTML=header(meta[2])+'<section class="e-paper"><h2>Sorular yüklenemedi</h2><p>İnternet bağlantını kontrol et. Kayıtlı kelimelerini çalışmaya devam edebilirsin.</p><a class="e-btn" href="">Yenile</a> <a class="e-btn" href="/coach/">Kelime Koçu</a></section>';warn(e)}
 };
})();