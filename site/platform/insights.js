(()=>{
 if(!window.Study)return;
 const {day,cards,history,icon,escape:esc}=Study;
 const route='/home/?view=practice';
 const dateAt=(offset=0)=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+offset);return d};
 const keyAt=i=>day(dateAt(i));
 const dateKey=t=>t?day(new Date(t)):'';
 const pct=s=>s?.n?'%'+Math.round(100*s.right/s.n):'—';
 const mins=t=>t>0&&t<60?'<1':String(Math.floor((t||0)/60));
 function analyze(db){
  const daily={},skills=[],mocks=history(db),deck=cards(db),read=new Set(),all={n:0,right:0};
  const log=k=>daily[k]??={seconds:0,n:0,right:0,words:0};
  function answer(date,kind,right,n=1){
   if(!date||!n)return;
   skills.push({date,kind,right,n});log(date).n+=n;log(date).right+=right;all.n+=n;all.right+=right;
  }
  for(const [k,v] of Object.entries(db)){
   if(!v)continue;
   const date=dateKey(v.at);
   if(k.startsWith('time:')&&v.seconds>0)log(v.day).seconds+=v.seconds;
   if(k.startsWith('recall:')&&date)log(date).words++;
   if(k.startsWith('read-done:')&&date){read.add(k.slice(10));log(date).read=true}
   if(k.startsWith('visit:')&&v.done)read.add(k.slice(6));
   if(k.startsWith('drill:')&&Array.isArray(v.items))for(const item of v.items)answer(dateKey(item.at)||date,item.kind,Number(item.correct));
   if(k.startsWith('reading-quiz:')&&v.answers?.length)answer(date,'Okuma',v.answers.filter(a=>a===1).length,v.answers.length);
  }
  const latest={n:0,right:0};
  for(const a of mocks)for(const [kind,x] of Object.entries(a.types||{})){
   answer(dateKey(a.finishedAt),kind,x.right,x.n);
   if(a===mocks[0]){latest.right+=x.right;latest.n+=x.n}
  }
  const byPeriod=(span,end=0)=>{
   const first=keyAt(end-span+1),last=keyAt(end),types=new Map(),total={right:0,n:0,seconds:0,days:0};
   for(const q of skills)if(q.date>=first&&q.date<=last){
    const s=types.get(q.kind)||{kind:q.kind,n:0,right:0};
    s.n+=q.n;s.right+=q.right;types.set(q.kind,s);
    total.n+=q.n;total.right+=q.right;
   }
   for(const k in daily)if(k>=first&&k<=last){total.seconds+=daily[k].seconds;total.days++}
   const rows=[...types.values()].sort((a,b)=>a.right/a.n-b.right/b.n||b.n-a.n);
   return {rows,total};
  };
  const weak=byPeriod(30).rows.find(s=>s.n>=3&&s.right<s.n);
  let streak=0;
  for(let k=daily[day()]?0:-1;daily[keyAt(k)];k--)streak++;
  return {daily,byPeriod,all,latest,streak,weak,deck,count:read.size,today:daily[day()]||{},due:deck.filter(w=>w.due<=Date.now()).length,known:deck.filter(w=>w.step>=3).length,mocks};
 }
 const pace=[['2','3 soru','quick'],['5','5 kelime + 3 soru','five'],['10','Okuma testi','read'],['20','Karma pratik','mixed'],['30','Süreli deneme','timed']];
 const quick=()=>`<section class="c-quick"><div class="e-title"><h2>Ne kadar vaktin var?</h2><a href="${route}">Tüm pratikler ${icon('arrow')}</a></div><div class="c-durations">${pace.map(([n,l,m])=>`<a href="${route}&mode=${m}"><b>${n} <small>dk</small></b><span>${l}</span></a>`).join('')}</div></section>`;
 const tile=(symbol,value,label,sub,href)=>`<a class="c-tile" href="${href}"><i>${icon(symbol)}</i><div><span>${label}</span><strong>${value}</strong><small>${sub}</small></div></a>`;
 const tiles=s=>`<div class="c-tiles">${tile('book',s.count+' <small>/ 150</small>','Okunan metin','Derslere git','/home/?view=lessons')}${tile('cards',s.deck.length,'Kayıtlı kelime',s.due+' tekrar bekliyor','/home/?view=words')}${tile('target',pct(s.all),'Doğru oranı',s.all.n?s.all.right+' / '+s.all.n+' soru':'İlk pratiğini başlat',route)}${tile('test',pct(s.latest),'Son deneme',s.mocks.length+' deneme tamamlandı','/denemeler/')}</div>`;
 const goal=(s,target)=>{
  const percent=Math.min(100,Math.floor((s.today.seconds||0)/60/target*100));
  return `<div class="e-title"><h2>Günlük hedef</h2><button type="button" class="e-link" id="c-edit" aria-label="Hedefi düzenle">Düzenle</button></div>
  <div class="c-ring" style="--p:${percent}%"><div><strong>${esc(mins(s.today.seconds))} <small>dk</small></strong><span>${target} dk hedef</span></div></div>
  <div class="c-streak">${icon('fire')} ${s.streak?s.streak+' günlük seri':'Bugün serini başlat'}</div>`;
 };
 function chart(s,span=7){
  const now=s.byPeriod(span).total,prior=s.byPeriod(span,-span).total;
  const dates=Array.from({length:span},(_,i)=>dateAt(i+1-span));
  const max=Math.max(60,...dates.map(d=>s.daily[day(d)]?.seconds||0));
  const delta=Math.floor(now.seconds/60)-Math.floor(prior.seconds/60);
  return `<section class="e-paper c-graph"><div class="e-title"><h2>Çalışma süren</h2><span class="e-eyebrow">Son ${span} gün</span></div>
   <p><b>${esc(mins(now.seconds))} dk</b> · ${now.days} gün etkinlik ${prior.seconds?' · '+(delta>0?'+':'')+delta+' dk önceki döneme göre':''}</p>
   <div class="c-bars ${span>7?'c-month':''}" aria-label="Günlük aktif çalışma süresi">${dates.map((d,i)=>{
    const v=s.daily[day(d)]||{},desc=`${d.toLocaleDateString('tr-TR')} · ${Math.round(v.seconds||0)} sn · ${v.n||0} soru`;
    return `<div tabindex="0" title="${desc}" aria-label="${desc}"><b>${v.seconds?esc(mins(v.seconds)):''}</b><i style="height:${Math.max(3,100*(v.seconds||0)/max)}px"></i><small>${span===7?d.toLocaleDateString('tr-TR',{weekday:'short'}):i%5===0?d.getDate():''}</small></div>`
   }).join('')}</div>
   <small>${now.seconds?'Süre yalnızca etkin çalışma sırasında ölçülür.':'İlk çalışma oturumundan sonra süreler burada görünür.'}</small></section>`;
 }
 const urlFor=kind=>route+'&mode=focus&kind='+encodeURIComponent(kind);
 function recommendation(s){
  const w=s.weak;
  return `<div class="c-tip"><i>${icon('drill')}</i><div><b>${w?esc(w.kind)+' konusuna odaklan':s.due?'Tekrar zamanı':'Bugün kısa bir pratik yap'}</b><span>${w?`Son 30 günde ${w.n} sorudan ${w.right} doğru.${w.n<10?' İlk sonuçlarına göre önerildi.':''}`:s.due?s.due+' kelime seni bekliyor.':'Üç soruyla başla. Sonuçlarına göre sıradaki çalışmanı önerelim.'}</span></div><a class="e-btn e-primary" href="${w?urlFor(w.kind):s.due?'/coach/':route+'&mode=quick'}">${w?'Konuyu çalış':s.due?'Tekrar et':'Başla'} ${icon('arrow')}</a></div>`;
 }
 function home(main,s,minutes){
  const hero=main.querySelector('.e-feature'),program=main.querySelector('.e-columns');
  if(!hero||!program)return;
  const row=document.createElement('div');row.className='c-lead';
  hero.before(row);row.append(hero);
  row.insertAdjacentHTML('beforeend','<section class="e-paper c-goal"></section>');
  const setGoal=target=>{
   row.lastElementChild.innerHTML=goal(s,target);
   document.getElementById('c-edit').onclick=()=>{const prefs=document.getElementById('prefs');prefs.hidden=false;prefs.scrollIntoView({block:'center'});document.getElementById('minutes').focus({preventScroll:true})};
  };
  setGoal(minutes);row.insertAdjacentHTML('afterend',tiles(s)+quick()+recommendation(s));
  program.lastElementChild.remove();program.insertAdjacentHTML('beforeend',chart(s));
  return setGoal;
 }
 function progress(main,s){
  const table=main.querySelector('.e-paper');
  table.insertAdjacentHTML('beforebegin',tiles(s)+`<div class="e-title c-tool"><h2>Çalışma analizi</h2><div class="c-range"><button data-span="7">7 gün</button><button data-span="30">30 gün</button></div></div><div id="c-report"></div>`);
  function render(span){
   const period=s.byPeriod(span),prior=s.byPeriod(span,-span);
   for(const b of main.querySelectorAll('[data-span]'))b.setAttribute('aria-pressed',+b.dataset.span===span);
   const report=document.getElementById('c-report');
   report.innerHTML=`<div class="e-columns">${chart(s,span)}<section class="e-paper"><h2>Doğru oranı</h2><p class="c-rate">${pct(period.total)}</p><p>${period.total.right} doğru / ${period.total.n} soru</p><p>Önceki ${span} gün · ${pct(prior.total)}</p><a href="${route}&mode=errors">Yanlışlarımı çöz →</a></section></div>
    <div class="e-paper c-skills"><h2>Konu bazında başarı</h2><p>Denemeler, pratikler ve her okuma testinin son sonucu. Denemede boşlar da toplama dahildir.</p>${period.rows.map(q=>`<a href="${urlFor(q.kind)}"><b>${esc(q.kind)}</b><i><em style="width:${100*q.right/q.n}%"></em></i><span>${q.right}/${q.n} · ${pct(q)}</span>${icon('arrow')}</a>`).join('')||`<a href="${route}&mode=quick">Bu dönemde soru kaydın yok. İlk üç soruyu çöz →</a>`}</div>`;
  }
  for(const b of main.querySelectorAll('[data-span]'))b.onclick=()=>render(+b.dataset.span);
  render(7);
  const badges=[['book','İlk metin',s.count>=1],['fire','7 günlük seri',s.streak>=7],['award','50 doğru',s.all.right>=50],['cards','10 kalıcı kelime',s.known>=10]];
  table.insertAdjacentHTML('beforebegin',`<div class="e-paper c-calendar"><div class="e-title"><h2>Son 28 gün</h2><b>${s.streak} günlük seri</b></div>
   <div class="c-map">${Array.from({length:28},(_,i)=>{
    const d=dateAt(i-27),v=s.daily[day(d)],label=`${d.toLocaleDateString('tr-TR')} · ${Math.round(v?.seconds||0)} sn · ${v?.n||0} soru · ${v?.words||0} tekrar`;
    return `<span tabindex="0" title="${label}" data-shade="${!v?0:v.seconds>=1200?3:v.seconds>=600?2:1}" aria-label="${label}">${d.getDate()}</span>`
   }).join('')}</div><small>Açık gri boş günleri gösterir. Yeşil tonları etkinlik, 10 ve 20 dakika eşiklerini gösterir.</small>
   <div class="c-badges">${badges.map(([ic,label,earned])=>`<span class="${earned?'earned':''}">${icon(ic)} ${label}${earned?' ✓':''}</span>`).join('')}</div><small>${s.known} kelimeyi en az üç tekrar aşamasında hatırladın.</small></div>`);
 }
 Object.assign(Study,{analyze,home,progress,quick,recommendation,urlFor});
})();