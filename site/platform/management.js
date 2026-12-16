(()=>{
 if(!window.Study)return;
 const {escape:esc,icon}=Study;
 const by=id=>document.getElementById(id);
 const names=u=>[u.first_name,u.last_name].filter(Boolean).join(' ')||u.email;
 const seen=u=>Math.max(Date.parse(u.last_seen_at)||0,Date.parse(u.last_sign_in_at)||0);
 const day=86400000;
 const minutes=s=>Math.floor(s/3600)+' sa '+Math.floor(s%3600/60)+' dk';
 // Store worksheet strings as inline text. Member data never becomes an Excel formula.
 function workbook(rows){
  const bytes=new TextEncoder(),parts=[],index=[];
  const pack=(...nums)=>new Uint8Array(nums.flatMap(x=>[x&255,(x>>>8)&255]));
  const u32=n=>pack(n,n>>>16);
  let offset=0;
  function add(name,src){
   const data=bytes.encode(src),path=bytes.encode(name);
   let crc=-1;
   for(const byte of data){
    crc^=byte;
    for(let i=0;i<8;i++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1;
   }
   const fields=[pack(20,0,0,0,33),u32(~crc),u32(data.length),u32(data.length),pack(path.length,0)];
   parts.push(u32(0x04034b50),...fields,path,data);
   index.push(u32(0x02014b50),pack(20),...fields,pack(0,0,0,0,0),u32(offset),path);
   offset+=30+path.length+data.length;
  }
  const schema='http://schemas.openxmlformats.org/',rel=schema+'officeDocument/2006/relationships',ss=schema+'spreadsheetml/2006/main';
  const relationships=(type,target)=>`<Relationships xmlns="${schema}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`;
  add('[Content_Types].xml',`<Types xmlns="${schema}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
  add('_rels/.rels',relationships('officeDocument','xl/workbook.xml'));
  add('xl/workbook.xml',`<workbook xmlns="${ss}" xmlns:r="${rel}"><sheets><sheet name="Üye gelişimi" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  add('xl/_rels/workbook.xml.rels',relationships('worksheet','worksheets/sheet1.xml'));
  const data=rows.map((row,i)=>`<row r="${i+1}">${row.map((v,c)=>{
   const id=String.fromCharCode(65+c)+(i+1);
   if(Number.isFinite(v))return `<c r="${id}"><v>${v}</v></c>`;
   return `<c r="${id}" t="inlineStr"><is><t>${esc(v).replace(/[\x00-\x08\x0b-\x1f]/g,'')}</t></is></c>`;
  }).join('')}</row>`).join('');
  const cols=[26,35,14,15,19,19,20,24,24,20,18,19].map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('');
  add('xl/worksheets/sheet1.xml',`<worksheet xmlns="${ss}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:L${rows.length}"/></worksheet>`);
  return new Blob([...parts,...index,u32(0x06054b50),pack(0,0,5,5),u32(index.reduce((n,v)=>n+v.length,0)),u32(offset),pack(0)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 function download(users,metrics,tracking){
  const date=d=>d?new Date(d).toLocaleString('tr-TR'):'';
  const rows=[['Ad soyad','E-posta','Durum','Giriş sayısı','Aktif süre (dk)','Biten ders','Dinlenen metin','Son giriş','Son etkinlik','Kayıtlı kelime','Deneme sayısı','Deneme doğru %']];
  for(const u of users){
   const r=metrics?.[u.id];
   rows.push([names(u),u.email,u.is_admin?'Yönetici':u.disabled?'Pasif':'Aktif',tracking?+u.login_count:'',u.measured_since?Math.floor(u.active_seconds/60):'',+u.completed_lessons,+u.listened_texts,date(u.last_sign_in_at),date(u.last_seen_at),r?.words,r?.exams,r?.score]);
  }
  const link=document.createElement('a');link.href=URL.createObjectURL(workbook(rows));link.download='Uye_Gelisimi_'+Study.day()+'.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
 }
 function draw(section,list,tracking,extended){
  const now=Date.now(),students=list.filter(u=>!u.is_admin);
  const active=students.filter(u=>!u.disabled),recent=n=>active.filter(u=>seen(u)>=now-n*day);
  const dormant=active.filter(u=>seen(u)<now-7*day&&Date.parse(u.created_at)<now-7*day);
  const tile=(key,label,value,copy)=>`<div class="c-tile"><i>${icon(key)}</i><div><span>${label}</span><strong>${value}</strong><small>${copy}</small></div></div>`;
  const ranking=(label,items)=>`<section class="e-paper"><h3>${esc(label)}</h3>${items.slice(0,5).map(([a,b])=>`<p><span>${esc(a)}</span><b>${esc(b)}</b></p>`).join('')||'<small>Henüz kayıt yok.</small>'}</section>`;
  const most=(key,fmt)=>students.filter(u=>+u[key]>0).sort((a,b)=>b[key]-a[key]).map(u=>[names(u),fmt(+u[key])]);
  const metrics=extended?.members;
  let more='';
  if(metrics){
   const rows=students.map(u=>[names(u),metrics[u.id]]);
   more=ranking('Kayıtlı kelime',rows.filter(x=>x[1]?.words).sort((a,b)=>b[1].words-a[1].words).map(([n,r])=>[n,r.words]))+
    ranking('Deneme başarısı',rows.filter(x=>x[1]?.exams&&x[1].score!=null).sort((a,b)=>b[1].score-a[1].score).map(([n,r])=>[n,'%'+r.score]))+
    ranking('Zorlanılan konular',(extended.skills||[]).map(x=>[x.name,'%'+x.score+' doğru']))+
    ranking('Çalışma süresi',(extended.modules||[]).map(x=>[x.name,minutes(x.seconds)]));
  }
  section.innerHTML=`<div class="e-title c-tool"><h2>Öğrenci özeti</h2><button id="c-export" type="button">Excel’e aktar</button></div>
   <div class="c-tiles">${tile('user','Öğrenci',students.length,active.length+' aktif · '+(students.length-active.length)+' pasif')}${tile('clock','Son 24 saat',recent(1).length,'Giriş veya etkinlik')}${tile('chart','Son 7 gün',recent(7).length,'Giriş veya etkinlik')}${tile('reset','7 gündür yok',dormant.length,'Aktif hesap')}</div>
   <div class="c-ranking">${ranking('En çok çalışanlar',most('active_seconds',minutes))}${ranking('Ders ilerlemesi',most('completed_lessons',n=>n+' / 50'))}${ranking('Dinlenen metinler',most('listened_texts',n=>n+' metin'))}${more}</div>
   <p class="muted">Özet tüm öğrenci hesaplarını, Excel dosyası tüm üyeleri kapsar. ${metrics?'Konu oranı en az 5 deneme sorusu üzerinden hesaplanır.':'Kelime ve deneme analizleri için sunucuda ek raporlama kurulumu gerekiyor.'}</p>
   ${dormant.length?`<details class="e-detail"><summary>7 gündür etkinliği olmayanlar (${dormant.length})</summary>${dormant.map(u=>`<p>${esc(names(u))} · ${seen(u)?new Date(seen(u)).toLocaleDateString('tr-TR'):'Giriş kaydı yok'}</p>`).join('')}</details>`:''}`;
  by('c-export').onclick=()=>download(list,metrics,tracking);
 }
 let serial=0;
 window.addEventListener('eng:members',async({detail})=>{
  if(by('admin-content').hidden)return;
  const ticket=++serial;
  let section=by('c-management');
  if(!section){section=document.createElement('section');section.id='c-management';by('admin-content').prepend(section)}
  section.textContent='Üye özeti hazırlanıyor…';
  try{
   const rows=[...detail.users],total=Number(detail.total);
   for(let page=2;rows.length<total;page++){
    const next=await EngAccount.adminRequest({action:'list',page,search:''});
    if(ticket!==serial)return;
    if(!next.users.length||next.total!==detail.total)throw Error();
    rows.push(...next.users);
   }
   if(new Set(rows.map(r=>r.id)).size!==total)throw Error();
   if(ticket!==serial)return;
   draw(section,rows,detail.login_tracking_ready);
   const report=await EngAccount.platformRpc('platform_learning_stats').catch(()=>null);
   if(report?.members&&ticket===serial)draw(section,rows,detail.login_tracking_ready,report);
  }catch{if(ticket===serial)section.textContent='Tüm üye listesi alınamadı. Listeyi yenileyebilirsin.'}
 });
})();