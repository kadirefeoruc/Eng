(()=>{
'use strict';
const BASE='https://rykrxoaslfjlugcdrbiz.supabase.co', KEY='sb_publishable_etGDgvkaC_kssQXrzih6SQ_Rf3YPXS-', native=window.fetch.bind(window), SESSION='eng:supabase:session';
let session;try{session=JSON.parse(localStorage.getItem(SESSION)||'null')}catch{}let refreshing;
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}});
function storeSession(s){session=s; if(s)localStorage.setItem(SESSION,JSON.stringify(s));else localStorage.removeItem(SESSION)}
async function accessFetch(url,options){
 try{
  const signal=typeof AbortSignal!=='undefined'&&AbortSignal.timeout?.(12000);
  return await native(url,signal?{...options,signal}:options);
 }catch{throw Error('Hesap sunucusuna ulaşılamadı. Bağlantını kontrol edip tekrar giriş yap.');}
}
async function auth(path,body){const r=await accessFetch(BASE+'/auth/v1/'+path,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok){
 const messages={invalid_credentials:'E-posta veya şifre hatalı. Yönetici tarafından verilen bilgileri kontrol et.',user_banned:'Hesabınız pasife alınmış.',email_not_confirmed:'E-posta adresin henüz doğrulanmamış. Yöneticiyle iletişime geç.'};
 const error=Error(messages[data.error_code]||data.msg||data.error_description||data.message||'Giriş işlemi tamamlanamadı');
 error.status=r.status;throw error;
}return data}
async function token(){if(!session)return null;if((session.expires_at||0)*1000<Date.now()+60000&&navigator.onLine){refreshing ||= auth('token?grant_type=refresh_token',{refresh_token:session.refresh_token}).then(storeSession).finally(()=>refreshing=null);await refreshing}return session?.access_token}
function localKey(){return 'eng:records:'+session.user.id}
function readLocal(){try{return JSON.parse(localStorage.getItem(localKey())||'{"items":{},"pending":{}}')}catch{return {items:{},pending:{}}}}
function putLocal(data){localStorage.setItem(localKey(),JSON.stringify(data))}
async function rest(path,options={}){const access=await token();if(!access)throw Error('Önce giriş yap');return (path.startsWith('rpc/')?accessFetch:native)(BASE+'/rest/v1/'+path,{...options,headers:{apikey:KEY,Authorization:'Bearer '+access,'Content-Type':'application/json',...options.headers}})}
let flushing;
let pendingPass=false;
function flush(){if(flushing){pendingPass=true;return flushing}flushing=(async()=>{do{pendingPass=false;if(!session||!navigator.onLine)return;const uid=session.user.id;let data=readLocal();for(const [key,entry] of Object.entries(data.pending)){if(session?.user.id!==uid)return;const value=entry.value;const path='lesson_progress?'+(value===null?'user_id=eq.'+uid+'&lesson_id=eq.'+encodeURIComponent(key):'on_conflict=user_id,lesson_id');const r=await rest(path,value===null?{method:'DELETE'}:{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({user_id:uid,lesson_id:key,position:{value},completed:key.startsWith('completion:')&&!!value.completed,updated_at:new Date().toISOString()})});if(!r.ok)throw Error('Kayıt eşitlenemedi');data=readLocal();if(data.pending[key]?.revision===entry.revision){delete data.pending[key];putLocal(data)}}}while(pendingPass)})().finally(()=>flushing=null);return flushing}
window.fetch=async(input,options={})=>{const url=new URL(typeof input==='string'?input:input.url,location.href);if(url.origin!==location.origin)return native(input,options);if(url.pathname==='/api/session')return json({user:session?{displayName:session.user.email,id:session.user.id}:null});if(url.pathname!=='/api/records')return native(input,options);if(!session)return json({error:'Unauthorized'},401);try{const method=(options.method||'GET').toUpperCase();if(method==='PUT'){const {key,value}=JSON.parse(options.body);if(typeof key!=='string'||key.length>200)return json({error:'Invalid key'},400);const data=readLocal();if(value===null)delete data.items[key];else data.items[key]=value;data.pending[key]={value,revision:crypto.randomUUID()};putLocal(data);flush().catch(()=>{});return json({ok:true,queued:true})}await flush();let data=readLocal();const initial=JSON.stringify(data);if(navigator.onLine){const rows=[];for(let offset=0;offset<30000;offset+=1000){const r=await rest('lesson_progress?select=lesson_id,position'+(window.engPilot?',updated_at':'')+'&order=lesson_id&limit=1000&offset='+offset);if(!r.ok)throw Error('Kayıtlar yüklenemedi');const page=await r.json();rows.push(...page);if(page.length<1000)break;if(offset===29000)throw Error('Kayıt sınırına ulaşıldı')}const items={};for(const row of rows)if(row.position&&Object.hasOwn(row.position,'value'))items[row.lesson_id]=row.position.value;data=readLocal();if(JSON.stringify(data)!==initial){return json({items:Object.entries(data.items).map(([key,value])=>({key,value}))})}for(const [k,e]of Object.entries(data.pending)){if(e.value===null)delete items[k];else items[k]=e.value}data.items=items;if(window.engPilot)data.progressTimes=Object.fromEntries(rows.filter(row=>row.lesson_id.startsWith("progress:")&&row.updated_at).map(row=>[row.lesson_id,row.updated_at]));putLocal(data)}return json({items:Object.entries(data.items).map(([key,value])=>({key,value,updatedAt:window.engPilot?data.progressTimes?.[key]:undefined}))})}catch(e){if(!navigator.onLine){const data=readLocal();return json({items:Object.entries(data.items).map(([key,value])=>({key,value}))})}return json({error:e.message},503)}};
window.EngAccount={get user(){return session?.user},async signIn(email,password){
 const s=await auth('token?grant_type=password',{email:email.trim().toLowerCase(),password});
 if(!s.access_token||!s.user?.id)throw Error('Oturum açılamadı. Tekrar giriş yap.');
 storeSession(s);
 location.assign('/home/');
},async signUp(email,password){const s=await auth('signup',{email,password});if(s.access_token){storeSession(s);location.assign('/home/');return}return 'E-posta adresine gelen doğrulama bağlantısını aç. Ardından bu sayfadan giriş yap.'},async signOut(){try{await native(BASE+'/auth/v1/logout',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+await token()}})}finally{storeSession(null);location.assign('/account/')}}};
addEventListener('online',()=>{if(window.engPilot&&session&&!accountPage)location.reload();else flush().catch(()=>{})});addEventListener('storage',e=>{if(e.key!==SESSION)return;
 // Verification and membership timestamps change on every page load.
 // Only a sign-in, sign-out or account switch needs a navigation.
 const current=localStorage.getItem(SESSION);
 if(current!==e.newValue)return;
 const next=JSON.parse(current||'null');
 if(next?.user?.id!==session?.user?.id)location.reload();
 else if(next?.access_token!==session?.access_token)session=next;
});
document.addEventListener('DOMContentLoaded',()=>{document.querySelectorAll('a[href^="/signin-with-chatgpt"]').forEach(a=>{a.href='/account/';a.textContent='Hesabım'});});

// Navigation controls are a UI boundary; confidential content needs server-side delivery.
const accountPage=/\/account(?:\/|$)/.test(location.pathname);
const gate=document.createElement('style');gate.id='eng-member-gate';gate.textContent='html{visibility:hidden!important}';
if(!accountPage)document.documentElement.append(gate);
function accountRedirect(){location.replace('/account/');}
async function authUser(method='GET',body){
 const access=await token();if(!access)throw Error('Önce giriş yapmalısın.');
 const r=await accessFetch(BASE+'/auth/v1/user',{method,headers:{apikey:KEY,Authorization:'Bearer '+access,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok){const e=Error(data.msg||data.message||data.error_description||'İşlem tamamlanamadı.');e.status=r.status;throw e;}
 const user=data.user||data;storeSession({...session,user,verified_at:Date.now()});return user;
}
async function membership(){
 if(!session)return null;
 if(!navigator.onLine)return session.membership||null;
 const r=await rest('rpc/membership_status',{method:'POST',body:'{}'});
 if(!r.ok){if(r.status===404)return {configured:false};throw Error('Üyelik durumu şu anda doğrulanamıyor.');}
 const status=await r.json();storeSession({...session,membership:status});return status;
}
async function platformRpc(name,body={}){
 if(!/^[a-z_]+$/.test(name))throw Error('Geçersiz işlem');
 const r=await rest('rpc/'+name,{method:'POST',body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok){const e=Error(data.message||'İşlem tamamlanamadı.');e.status=r.status;throw e}return data;
}
async function adminStatus(){try{return await platformRpc('platform_self_status')}catch(e){if(e.status===404)return {configured:false,enabled:true,admin:false};throw e}}
async function adminRequest(body){
 const access=await token();if(!access)throw Error('Önce giriş yapın.');
 let r;try{r=await native(BASE+'/functions/v1/eng-admin',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify(body)})}catch{throw Error('Admin sunucusuna erişilemiyor. Supabase’de eng-admin fonksiyonunun yayınlandığını kontrol edin.')}
 const data=await r.json();if(!r.ok)throw Error(r.status===404?'eng-admin fonksiyonu henüz yayınlanmamış. Supabase Edge Functions kurulumunu tamamlayın.':data.error||data.message||'İşlem tamamlanamadı.');return data;
}
async function reauthenticate(password){
 if(!session||!password)throw Error('Mevcut şifreni yaz.');
 const result=await auth('token?grant_type=password',{email:session.user.email,password});
 storeSession(result);
}
Object.assign(window.EngAccount,{platformRpc,adminStatus,adminRequest,
 async updateProfile(firstName,lastName,phone){
  if(firstName.length>80||lastName.length>80||!firstName.trim()||!lastName.trim())throw Error('İsim ve soyisim alanlarını kontrol et.');
  if(!/^[+\d\s()\-]{0,30}$/.test(phone))throw Error('Telefon numarasını kontrol et.');
  return authUser('PUT',{data:{...session.user.user_metadata,first_name:firstName.trim(),last_name:lastName.trim(),contact_phone:phone.trim()}});
 },
 async updateEmail(email,password){await reauthenticate(password);return authUser('PUT',{email});},
 async updatePassword(currentPassword,newPassword){if(newPassword.length<12)throw Error('Yeni şifren en az 12 karakter olmalı.');await reauthenticate(currentPassword);return authUser('PUT',{password:newPassword});},
 membership,
 ready:(async()=>{
  if(!session){if(!accountPage)accountRedirect();return {user:null};}
  try{
   if(navigator.onLine)await authUser();
   else if(!session.verified_at)throw Error('İlk giriş için internet gerekiyor.');
   if(!navigator.onLine&&window.engPilot){
    const cached=session.membership;
    const validUntil=Math.max(Date.parse(cached?.trial_ends_at)||0,Date.parse(cached?.paid_until)||0);
    if(!cached?.active||cached.plan==='admin'||validUntil<=Date.now()||session.offlineUntil<=Date.now()||!session.offlineUntil)throw Error('Çevrimdışı kullanım için önce çevrimiçi olarak üyeliğini doğrula.');
    gate.remove();return {user:session.user,membership:cached};
   }
   const self=await adminStatus();
   if(self.configured&&!self.enabled){storeSession(null);if(!accountPage)accountRedirect();return {user:null,error:'Hesabınız pasife alınmış.'};}
   const status=self.admin?{configured:true,active:true,plan:'admin'}:await membership();
   if(window.engPilot&&self.enabled&&status?.active&&!self.admin){
    storeSession({...session,offlineUntil:Math.min(session.expires_at*1000,Date.now()+86400000)});
   }
   if(!accountPage&&status?.configured!==false&&status?.active===false){accountRedirect();return {user:session.user,membership:status};}
   if(window.engPilot&&self.enabled&&status?.active)flush().catch(()=>{});
   gate.remove();return {user:session.user,membership:status};
  }catch(e){if(e.status===400||e.status===401||e.status===403)storeSession(null);
   if(!accountPage)accountRedirect();
   // Allow a fresh login when a saved session cannot be verified.
   return {user:null,error:e.message};}
 })()
});
addEventListener('pageshow',event=>{if(event.persisted&&!accountPage){if(!session)accountRedirect();else location.reload();}});
document.addEventListener('DOMContentLoaded',async()=>{
 const result=await EngAccount.ready;
 if(accountPage&&!result.user){
  const guest=document.getElementById('guest'),form=document.getElementById('login');
  if(guest&&form){
   document.getElementById('global-status').textContent=result.error||'';
   // Keep login independent of the optional profile editor.
   if(!form.onsubmit)form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('button'),status=document.getElementById('login-status');
    button.disabled=true;status.textContent='Giriş yapılıyor…';
    try{await EngAccount.signIn(document.getElementById('login-email').value,document.getElementById('login-password').value);}
    catch(error){status.textContent=error.message;button.disabled=false;}
   };
   guest.hidden=false;
  }
 }
 if(!result.user)return;
 const activity=document.createElement('script');activity.src='/platform/activity.js';document.body.append(activity);
 const host=document.querySelector('.platform-tools')||document.querySelector('header');if(!host)return;
 const badge=document.createElement('a');badge.href='/account/#membership';badge.style.cssText='display:inline-block;background:#fff3cf;color:#4d3700;padding:8px 12px;border-radius:9px;margin:8px';
 const m=result.membership;
 if(m?.plan==='admin'){badge.href='/account/admin.html';badge.id='admin-panel-link';}
 badge.textContent=m?.plan==='admin'?'Yönetici paneli':m?.plan==='paid'?'Ücretli üyelik aktif':m?.active?(Number.isFinite(m.remaining_days)?'Deneme süresi: '+m.remaining_days+' gün kaldı':'Üyeliğiniz: Deneme Aşamasında'):m?.configured===false?'Üyeliğiniz: Deneme Aşamasında':m?.active===false?'Deneme süresi sona erdi':'Üyelik durumu';
 const classicMenu=m?.plan==='admin'&&!window.engPilot&&document.querySelector('header .platform-nav, header [role="tablist"]');
 if(classicMenu){badge.className='platform-tab';badge.style.cssText='';classicMenu.prepend(badge)}
 else host.append(badge);
 const adminLink=document.getElementById('admin-link');if(adminLink)adminLink.hidden=m?.plan!=='admin';
 const shortcut=document.getElementById('admin-shortcut');if(shortcut)shortcut.hidden=m?.plan!=='admin';
});
})();


