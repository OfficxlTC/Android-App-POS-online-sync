const $=selector=>document.querySelector(selector);
const formatMoney=(value,currency='USD')=>new Intl.NumberFormat('en-US',{style:'currency',currency,maximumFractionDigits:2}).format(Number(value||0));
const dateLabel=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'});
$('#today-label').textContent=dateLabel.format(new Date());

function setConnection(connected,label){const pill=$('#connection');pill.classList.toggle('connected',connected);pill.querySelector('span').textContent=label}
function setEmpty(label){document.querySelector('[data-value="sales"]').textContent='—';document.querySelector('[data-value="sale-count"]').textContent=label;document.querySelector('[data-value="transactions"]').textContent='—';document.querySelector('[data-value="average"]').textContent='—';document.querySelector('[data-value="items"]').textContent='—';}
let lastData=null,todaySales=null;
function renderDashboard(data){
  lastData=data;
  const put=(key,text)=>{document.querySelector(`[data-value="${key}"]`).textContent=text};
  const count=Number(data.summary?.transactionsToday||0);
  // Each sale is converted with the rate saved on it. Without the sales list only USD is known.
  const total=todaySales?todaySales.reduce((t,sale)=>t+inCurrency(sale,showIn),0):showIn==='USD'?Number(data.summary?.salesToday||0):null;
  const number=todaySales?todaySales.length:count;
  put('sales',total===null?'—':amount(total,showIn));
  put('sale-count',`${number} completed transactions`);
  put('transactions',number.toLocaleString());
  put('average',total===null?'—':amount(number?total/number:0,showIn));
  put('items',Number(data.summary?.itemsSold||0).toLocaleString());
  const rows=todaySales?[...todaySales].sort((x,y)=>new Date(y.at)-new Date(x.at)).slice(0,20):showIn==='USD'?data.recentSales||[]:[];
  const empty=total===null?'Could not load sales in this currency. Tap Refresh.':'No sales have been recorded today.';
  $('#recent-sales').innerHTML=rows.length?rows.map(sale=>`<tr><td><strong>${escapeHTML(sale.receiptNo)}</strong></td><td>${escapeHTML(shopTime(sale.at))}</td><td>${escapeHTML(sale.paymentMethod)}</td><td>Completed</td><td class="align-right">${escapeHTML(amount(todaySales?inCurrency(sale,showIn):sale.total,showIn))}</td></tr>`).join(''):`<tr><td colspan="5" class="empty-row">${empty}</td></tr>`;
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
    const data=await response.json();
    todaySales=await fetchSales(shopDay(),shopDay()).catch(()=>null);
    if(!readSession())return;
    renderDashboard(data);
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
// ---- Sales, Reports and Activity. A shop day runs midnight to midnight, Harare time. ----
const shopDay=(date=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Harare',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const shiftDay=(day,by)=>{const d=new Date(`${day}T12:00:00Z`);d.setUTCDate(d.getUTCDate()+by);return d.toISOString().slice(0,10)};
const shopTime=at=>new Date(at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Harare'});
let currentView='overview',pickedDay=shopDay(),rangeDays=7,viewRequest=0;
async function fetchSales(fromDay,toDay){
  const call=()=>post('/rest/v1/rpc/owner_sales',{p_from:`${fromDay}T00:00:00+02:00`,p_to:`${shiftDay(toDay,1)}T00:00:00+02:00`},readSession()?.access);
  let response=await call();
  if(response.status===401){const refresh=readSession()?.refresh;if(refresh&&await getToken('refresh_token',{refresh_token:refresh}))response=await call()}
  if(response.status===401||response.status===403){signedOut('Please sign in again.');throw new Error('Signed out.')}
  if(response.status===404)throw new Error('Past sales are not set up in the database yet.');
  if(!response.ok)throw new Error('Could not load sales. Check the internet connection.');
  return response.json();
}
// Each sale keeps the currency it was paid in and the exchange rates used on that day.
const CURRENCIES={USD:'US dollars',ZAR:'Rand',ZiG:'ZiG'};
const inCurrency=(sale,code)=>sale.currency===code?Number(sale.total||0):Number(sale.totalBaseUSD||0)*Number(code==='ZAR'?sale.randRate||18:code==='ZiG'?sale.exchangeRate||30:1);
const amount=(value,code)=>`${{USD:'US$',ZAR:'R',ZiG:'ZiG '}[code]||code+' '}${Number(value||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const sum=rows=>rows.reduce((total,sale)=>total+Number(sale.totalBaseUSD||0),0);
let showIn=localStorage.getItem('swy-owner-currency');
if(!CURRENCIES[showIn])showIn='USD';
const inShown=rows=>rows.reduce((total,sale)=>total+inCurrency(sale,showIn),0);
function markCurrency(){document.querySelectorAll('.currency-bar button').forEach(b=>{b.classList.toggle('active',b.dataset.show===showIn);b.setAttribute('aria-pressed',b.dataset.show===showIn)})}
document.querySelector('.currency-bar').addEventListener('click',event=>{
  const button=event.target.closest('[data-show]');if(!button)return;
  showIn=button.dataset.show;localStorage.setItem('swy-owner-currency',showIn);markCurrency();
  if(lastData&&readSession())renderDashboard(lastData);
  renderView();
});
markCurrency();
const tableHTML=(heads,rows,empty)=>`<div class="table-wrap"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${r.map(c=>`<td>${escapeHTML(c)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${heads.length}" class="empty-row">${empty}</td></tr>`}</tbody></table></div>`;
async function renderView(){
  const box=$('#extra-view'),view=currentView,request=++viewRequest;
  if(view==='overview')return;
  const today=shopDay();
  const title={money:'Sales by currency',sales:'Sales by day',reports:'Reports',activity:'Shop activity'}[view];
  const oneDay=view==='sales'||view==='money';
  const controls=oneDay?`<div class="day-controls"><button type="button" data-step="-1">Previous day</button><input type="date" id="day-input" aria-label="Choose a day" value="${pickedDay}" max="${today}"><button type="button" data-step="1" ${pickedDay>=today?'disabled':''}>Next day</button></div>`:view==='reports'?`<div class="day-controls">${[7,30].map(n=>`<button type="button" data-range="${n}" class="${n===rangeDays?'active':''}">Last ${n} days</button>`).join('')}</div>`:'';
  box.innerHTML=`<article class="panel"><h2>${title}</h2>${controls}<div id="view-body"><p>Loading…</p></div></article>`;
  try{
    const from=oneDay?pickedDay:shiftDay(today,view==='reports'?1-rangeDays:-6),to=oneDay?pickedDay:today;
    const sales=await fetchSales(from,to);
    if(request!==viewRequest)return;
    let html;
    if(view==='money'){
      const all=sales.reduce((total,sale)=>total+inCurrency(sale,showIn),0);
      const paid=Object.entries(CURRENCIES).map(([code,name])=>{const rows=sales.filter(s=>s.currency===code);return [name,rows.length,amount(rows.reduce((t,s)=>t+Number(s.total||0),0),code)]});
      html=`<p class="view-total">All sales: ${amount(all,showIn)}</p><h3>Paid in each currency</h3>`+tableHTML(['CURRENCY','SALES','AMOUNT'],paid,'No sales.');
    }else if(view==='reports'){
      const days=Array.from({length:rangeDays},(_,i)=>shiftDay(today,-i)).map(day=>{const rows=sales.filter(s=>shopDay(new Date(s.at))===day);return [day,rows.length,amount(inShown(rows),showIn)]});
      html=`<p class="view-total">${amount(inShown(sales),showIn)} from ${sales.length} ${sales.length===1?"sale":"sales"}</p>`+tableHTML(['DAY','SALES','TOTAL'],days,'No sales.');
    }else{
      const newest=[...sales].sort((x,y)=>new Date(y.at)-new Date(x.at));
      const rows=newest.map(s=>[view==='sales'?shopTime(s.at):`${shopDay(new Date(s.at))} ${shopTime(s.at)}`,s.receiptNo,s.paymentMethod,amount(inCurrency(s,showIn),showIn)]);
      html=(view==='sales'?`<p class="view-total">${amount(inShown(sales),showIn)} from ${sales.length} ${sales.length===1?"sale":"sales"}</p>`:'<p>Till sales from the last 7 days, newest first.</p>')+tableHTML(['TIME','RECEIPT','PAYMENT','TOTAL'],rows,'No sales recorded.');
    }
    $('#view-body').innerHTML=html;
  }catch(error){if(request===viewRequest&&$('#view-body'))$('#view-body').innerHTML=`<p>${escapeHTML(error.message)}</p>`}
}
function openView(view){
  currentView=view;
  document.body.classList.toggle('subview',view!=='overview');
  $('#extra-view').hidden=view==='overview';
  document.querySelectorAll('.bottom-nav button').forEach(item=>item.classList.toggle('active',item.dataset.view===view));
  renderView();window.scrollTo(0,0);
}
document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{if(button.closest('.menu-sheet'))closeMenu();openView(button.dataset.view)}));
$('#extra-view').addEventListener('click',event=>{
  const step=event.target.closest('[data-step]'),range=event.target.closest('[data-range]');
  if(step){pickedDay=shiftDay(pickedDay,Number(step.dataset.step));renderView()}
  if(range){rangeDays=Number(range.dataset.range);renderView()}
});
$('#extra-view').addEventListener('change',event=>{if(event.target.id==='day-input'&&event.target.value){pickedDay=event.target.value;renderView()}});
$('#refresh-button').addEventListener('click',renderView);
// New day: clear yesterday's figures and start today from zero. History stays in the database.
let dayShown=shopDay();
setInterval(()=>{
  if(shopDay()===dayShown)return;
  if(pickedDay===dayShown)pickedDay=shopDay();
  dayShown=shopDay();$('#today-label').textContent=dateLabel.format(new Date());
  if(!document.body.classList.contains('auth-required')){setEmpty('New day');$('#recent-sales').innerHTML='<tr><td colspan="5" class="empty-row">No sales loaded yet today.</td></tr>';refreshDashboard();renderView()}
},30*1000);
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

// Updates: when the app is reopened, reload if a newer version number has been published.
const versionIn=text=>text?.match(/Version (\d+\.\d+\.\d+)/)?.[1];
const runningVersion=versionIn(document.documentElement.innerHTML);
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden)return;
  try{const latest=versionIn(await(await fetch('index.html',{cache:'no-store'})).text());if(latest&&latest!==runningVersion)location.reload()}catch{}
});
