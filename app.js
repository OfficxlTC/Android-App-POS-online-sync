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
const apiBase=()=>String(window.OWNER_API_BASE_URL||'').trim().replace(/\/$/,'');
const secureApiReady=()=>{const base=apiBase();if(!base)return false;try{const url=new URL(base,location.href);return url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))}catch{return false}};
function showLogin(message='Enter the owner account you use at the POS.'){const ready=secureApiReady();document.body.classList.add('auth-required');$('#auth-screen').hidden=false;$('#preview-back').hidden=true;$('#login-submit').disabled=!ready;$('#auth-message').textContent=message;$('#auth-message').className='auth-message';}
function showDashboard(){document.body.classList.remove('auth-required');$('#auth-screen').hidden=true;}
async function refreshDashboard(){
  const base=apiBase();
  if(!secureApiReady()){showLogin(base?'Owner sign-in requires a secure HTTPS service.':'Secure owner sign-in is not connected yet. Do not enter a real password until the service is configured.');setConnection(false,'Not connected');return}
  setConnection(false,'Syncing…');
  try{const response=await fetch(`${base}/v1/owner/dashboard`,{credentials:'include',headers:{Accept:'application/json'},cache:'no-store'});if(response.status===401){setEmpty('Owner sign-in required');$('#recent-sales').innerHTML='<tr><td colspan="5" class="empty-row">Sign in to view recent transactions.</td></tr>';showLogin('Your owner session has expired. Sign in again to continue.');setConnection(false,'Sign-in required');return}if(!response.ok)throw new Error(`Dashboard request failed (${response.status})`);renderDashboard(await response.json())}
  catch{setConnection(false,'Unavailable');setEmpty('Waiting for POS connection');$('#sync-note').textContent='Could not reach the private POS service. The dashboard will try again when you refresh.'}
}
async function initializeApp(){
  const base=apiBase();
  if(!secureApiReady()){showLogin(base?'Owner sign-in requires a secure HTTPS service.':'Secure owner sign-in is not connected yet. Do not enter a real password until the service is configured.');return}
  showLogin('Checking your secure owner session…');
  try{const response=await fetch(`${base}/v1/auth/session`,{credentials:'include',headers:{Accept:'application/json'},cache:'no-store'});if(response.ok){showDashboard();await refreshDashboard()}else showLogin('Sign in with the username and password for the POS owner profile.')}
  catch{showLogin('Could not reach the secure sign-in service. Check your connection and try again.')}
}
$('#refresh-button').addEventListener('click',refreshDashboard);
$('#preview-back').addEventListener('click',showDashboard);
$('#profile-button').addEventListener('click',()=>{if(apiBase()){menu.hidden=false;menuToggle.setAttribute('aria-expanded','true')}else showLogin('Preview only — sign-in is not connected. Do not enter a real password here.')});
$('#login-form').addEventListener('submit',async event=>{
  event.preventDefault();const base=apiBase(),message=$('#auth-message'),submit=$('#login-submit');
  if(!secureApiReady()){message.textContent=base?'Owner sign-in requires a secure HTTPS service.':'The secure account service is not connected yet. Do not enter a real password in this preview.';message.className='auth-message error';return}
  submit.disabled=true;submit.textContent='Signing in…';message.textContent='';message.className='auth-message';
  try{const response=await fetch(`${base}/v1/auth/login`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({username:$('#login-username').value.trim(),password:$('#login-password').value})});
    if(!response.ok)throw new Error(response.status===401?'Username or password is incorrect.':'Sign-in service unavailable. Try again shortly.');
    $('#login-password').value='';showDashboard();await refreshDashboard();
  }catch(error){message.textContent=error.message||'Could not sign in. Check your connection and try again.';message.className='auth-message error'}
  finally{submit.disabled=false;submit.textContent='Sign in securely'}
});
const menu=$('#menu-backdrop'),menuToggle=$('#menu-toggle');
function closeMenu(){menu.hidden=true;menuToggle.setAttribute('aria-expanded','false')}
menuToggle.addEventListener('click',()=>{menu.hidden=false;menuToggle.setAttribute('aria-expanded','true');$('#menu-close').focus()});
$('#menu-close').addEventListener('click',closeMenu);
menu.addEventListener('click',event=>{if(event.target===menu)closeMenu()});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){closeMenu();menuToggle.focus()}});
document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('.bottom-nav button').forEach(item=>item.classList.toggle('active',item.dataset.view===button.dataset.view));if(button.closest('.menu-sheet'))closeMenu();if(button.dataset.view!=='overview'){$('#sync-note').textContent=`${button.dataset.view[0].toUpperCase()+button.dataset.view.slice(1)} data will load here after the secure owner API is connected.`;document.querySelector('.sync-note').scrollIntoView({behavior:'smooth',block:'center'})}}));
$('#sign-out').addEventListener('click',async()=>{const base=apiBase();closeMenu();try{if(base)await fetch(`${base}/v1/auth/logout`,{method:'POST',credentials:'include',headers:{Accept:'application/json'}})}finally{showLogin('You have signed out. Sign in with your POS owner account.')}});
initializeApp();
setInterval(()=>{if(!document.hidden&&!document.body.classList.contains('auth-required'))refreshDashboard()},60*60*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.body.classList.contains('auth-required'))refreshDashboard()});
window.addEventListener('online',()=>{if(!document.body.classList.contains('auth-required'))refreshDashboard()});
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
