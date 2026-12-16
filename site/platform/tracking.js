(()=>{
 if(!window.Study)return;
 const {lessonId,params,state,save,warn}=Study;
 const area=document.documentElement.dataset.area;
 const section=lessonId?'Ders':({coach:'Kelime',grammar:'Gramer',guess:'Kelime',denemeler:'Deneme'})[area]||
  (area==='home'&&params.get('view')==='practice'&&params.get('mode')?'Pratik':'');
 const day=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
 Study.day=day;
 if(!section)return;
 state.then(info=>{
  if(!info.user||info.error||!info.membership?.active)return;
  const uid=info.user.id,local='eng:time:'+uid;
  let last=Date.now(),touched=last,unwritten=0,storageError=false;
  for(const event of ['keydown','pointerdown','pointermove','scroll','touchstart','focus'])addEventListener(event,()=>touched=Date.now(),{passive:true});
  function flush(){
   if(!unwritten||storageError||EngAccount.user?.id!==uid)return;
   try{
    const row=JSON.parse(localStorage.getItem(local)||'null');
    const data=row?.day===day()?row:{day:day(),id:crypto.randomUUID(),seconds:0,modules:{}};
    const name=section==='Ders'?(location.hash==='#listen'?'Dinleme':location.hash==='#exams'?'Sınav':location.hash==='#words'?'Kelime':'Okuma'):section;
    data.modules[name]=(data.modules[name]||0)+unwritten;
    data.seconds+=unwritten;unwritten=0;
    localStorage.setItem(local,JSON.stringify(data));
    save('time:'+data.day+':'+data.id,data).catch(warn);
   }catch{storageError=true;warn(Error('Cihazda çalışma süresi kaydedilemedi.'))}
  }
  // A focused page owns the timer. Never credit sleep, hidden tabs, or long idle gaps.
  let counting=false;
  function tick(force=false){
   const now=Date.now(),gap=now-last;last=now;
   if(counting&&gap>0&&gap<=6500)unwritten+=gap/1000;
   counting=!document.hidden&&document.hasFocus()&&
    (now-touched<90000||[...document.querySelectorAll('audio')].some(a=>!a.paused&&!a.ended)||window.speechSynthesis?.speaking)&&
    (section!=='Pratik'||!!document.querySelector('[data-running]'));
   if(force||unwritten>=30)flush();
  }
  tick();setInterval(tick,3000);
  document.addEventListener('visibilitychange',()=>tick(true));
  for(const event of ['pagehide','blur','focus','hashchange'])addEventListener(event,()=>tick(true));
 }).catch(warn);
})();