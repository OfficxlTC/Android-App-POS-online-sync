const $=selector=>document.querySelector(selector);
const formatMoney=(value,currency='USD')=>new Intl.NumberFormat('en-US',{style:'currency',currency,maximumFractionDigits:2}).format(Number(value||0));
const dateLabel=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'});
$('#today-label').textContent=dateLabel.format(new Date());

function setConnection(connected,label){const pill=$('#connection');pill.classList.toggle('connected',connected);pill.querySelector('span').textContent=label}
function setEmpty(label){document.querySelector('[data-value="sales"]').textContent='—';document.querySelector('[data-value="sale-count"]').textContent=label;document.querySelector('[data-value="transactions"]').textContent='—';document.querySelector('[data-value="average"]').textContent='—';document.querySelector('[data-value="items"]').textContent='—';}
function renderDashboard(data){
  document.querySelector('[data-value="sales"]').textContent=formatMoney(data.summary?.salesToday,data.currency||'USD');
  document.querySelector('[data-value="sale-count"]').textContent=`${Number(data.summary?.transactionsToday||0)} completed transactions`;
  document.querySelector('[data-value="transactions"]').textContent=Number(data.summary?.transactionsToday||0).toLocaleString();
  document.querySelector('[data-value="average"]').textContent=formatMoney(data.summary?.averageSale,data.currency||'USD');
  document.querySelector('[data-value="items"]').textContent=Number(data.summary?.itemsSold||0).toLocaleString();
  const tbody=$('#recent-sales');
  if(!Array.isArray(data.recentSales)||!data.recentSales.length){tbody.innerHTML='<tr><td colspan="5" class="empty-row">No sales have been recorded today.</td></tr>'}
  else tbody.innerHTML=data.recentSales.map(sale=>`<tr><td><strong>${escapeHTML(sale.receiptNo)}</strong></td><td>${escapeHTML(new Date(sale.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))}</td><td>${escapeHTML(sale.paymentMethod)}</td><td>${escapeHTML(sale.status||'Completed')}</td><td class="align-right"><strong>${formatMoney(sale.total,data.currency||'USD')}</strong></td></tr>`).join('');
  const sync=data.lastSyncedAt?new Date(data.lastSyncedAt):null;
  $('#sync-note').textContent=sync?`Last POS sync: ${sync.toLocaleString()}.`: 'No POS sync time was provided.';
  $('#connect-banner').hidden=true;setConnection(true,'Connected');
}
function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))}
const apiBase=()=>String(window.SUPABASE_URL||'').trim().replace(/\/$/,'');
const secureApiReady=()=>{const base=apiBase();if(!base||!window.SUPABASE_KEY)return false;try{const url=new URL(base,location.href);return url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))}catch{return false}};
function showLogin(message='Enter the owner account you use at the POS.'){const ready=secureApiReady();document.body.classList.add('auth-required');$('#auth-screen').hidden=false;$('#preview-back').hidden=true;$('#login-submit').disabled=!ready;$('#auth-message').textContent=message;$('#auth-message').className='auth-message';}
function showDashboard(){document.body.classList.remove('auth-required');$('#auth-screen').hidden=true;}
const SESSION='swy-owner-session';
const readSession=()=>{try{return JSON.parse(localStorage.getItem(SESSION))}catch{return null}};
const post=(path,body,token)=>fetch(apiBase()+path,{method:'POST',headers:{apikey:window.SUPABASE_KEY,'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body),cache:'no-store'});
async function getToken(grant,body){const response=await post(`/auth/v1/token?grant_type=${grant}`,body);if(!response.ok)return false;const data=await response.json();localStorage.setItem(SESSION,JSON.stringify({access:data.access_token,refresh:data.refresh_token}));return true}
function signedOut(message){localStorage.removeItem(SESSION);setEmpty('Owner sign-in required');$('#recent-sales').innerHTML='<tr><td colspan="5" class="empty-row">Sign in to view recent transactions.</td></tr>';setConnection(false,'Sign-in required');showLogin(message)}
async function refreshDashboard(){
  if(!secureApiReady()){showLogin('Online service is not configured yet.');setConnection(false,'Not connected');return}
  setConnection(false,'Syncing…');
  try{
    const call=()=>post('/rest/v1/rpc/owner_dashboard',{},readSession()?.access);
    let response=await call();
    if(response.status===401){const refresh=readSession()?.refresh;if(refresh&&await getToken('refresh_token',{refresh_token:refresh}))response=await call()}
    if(response.status===401||response.status===403){signedOut(response.status===403?'This account is not allowed to view the shop.':'Please sign in again.');return}
    if(!response.ok)throw new Error();
    renderDashboard(await response.json());
  }catch{setConnection(false,'Unavailable');$('#sync-note').textContent='Could not reach the online service. It will try again shortly.'}
}
async function initializeApp(){
  if(!secureApiReady()){showLogin('Online service is not configured yet.');return}
  if(readSession()){showDashboard();await refreshDashboard()}else showLogin('Sign in with your owner email and password.')
}
$('#refresh-button').addEventListener('click',refreshDashboard);
$('#preview-back').addEventListener('click',showDashboard);
$('#profile-button').addEventListener('click',()=>{if(apiBase()){menu.hidden=false;menuToggle.setAttribute('aria-expanded','true')}else showLogin('Preview only — sign-in is not connected. Do not enter a real password here.')});
$('#login-form').addEventListener('submit',async event=>{
  event.preventDefault();const base=apiBase(),message=$('#auth-message'),submit=$('#login-submit');
  if(!secureApiReady()){message.textContent=base?'Owner sign-in requires a secure HTTPS service.':'The secure account service is not connected yet. Do not enter a real password in this preview.';message.className='auth-message error';return}
  submit.disabled=true;submit.textContent='Signing in…';message.textContent='';message.className='auth-message';
  try{
    if(!await getToken('password',{email:$('#login-username').value.trim(),password:$('#login-password').value}))throw new Error('Email or password is incorrect.');
    $('#login-password').value='';showDashboard();await refreshDashboard();
  }catch(error){message.textContent=error.message||'Could not sign in.';message.className='auth-message error'}
  finally{submit.disabled=false;submit.textContent='Sign in securely'}
});
const menu=$('#menu-backdrop'),menuToggle=$('#menu-toggle');
function closeMenu(){menu.hidden=true;menuToggle.setAttribute('aria-expanded','false')}
menuToggle.addEventListener('click',()=>{menu.hidden=false;menuToggle.setAttribute('aria-expanded','true');$('#menu-close').focus()});
$('#menu-close').addEventListener('click',closeMenu);
menu.addEventListener('click',event=>{if(event.target===menu)closeMenu()});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){closeMenu();menuToggle.focus()}});
document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('.bottom-nav button').forEach(item=>item.classList.toggle('active',item.dataset.view===button.dataset.view));if(button.closest('.menu-sheet'))closeMenu();if(button.dataset.view!=='overview'){$('#sync-note').textContent=`${button.dataset.view[0].toUpperCase()+button.dataset.view.slice(1)} is not included in this version yet. Today’s totals and latest sales are on Overview.`;document.querySelector('.sync-note').scrollIntoView({behavior:'smooth',block:'center'})}}));
$('#sign-out').addEventListener('click',()=>{closeMenu();signedOut('You have signed out.')});
initializeApp();
setInterval(()=>{if(!document.hidden&&!document.body.classList.contains('auth-required'))refreshDashboard()},60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.body.classList.contains('auth-required'))refreshDashboard()});
window.addEventListener('online',()=>{if(!document.body.classList.contains('auth-required'))refreshDashboard()});
let installPrompt=null;
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const installButtons=document.querySelectorAll('.install-app'),installHelp=document.querySelectorAll('.install-help');
function showInstall(){const hide=installed();installButtons.forEach(button=>button.hidden=hide);if(hide)installHelp.forEach(note=>note.hidden=true)}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;showInstall()});
window.addEventListener('appinstalled',()=>{installPrompt=null;installButtons.forEach(button=>button.hidden=true);installHelp.forEach(note=>{note.textContent='Installed. Open Shop Owner from your home screen.';note.hidden=false})});
installButtons.forEach(button=>button.addEventListener('click',async()=>{
  if(installPrompt){const prompt=installPrompt;installPrompt=null;await prompt.prompt();return}
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent);
  installHelp.forEach(note=>{note.textContent=ios?'In Safari, tap Share, then Add to Home Screen.':'Open the Chrome menu (⋮), then tap Install app or Add to Home screen.';note.hidden=false});
}));
showInstall();
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
