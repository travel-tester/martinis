
const defaults=[{name:'Country Search',description:'Find the country information you need.',url:'https://travel-tester.github.io/martinis/martinis-country-list.html',icon:'◎',tag:'Destination tools'},{name:'Away List',description:'Sandy Martin team away lists and handover files.',url:'https://navigatrgroup.sharepoint.com/sites/team-tours-europe/Shared%20Documents/Forms/AllItems.aspx?id=%2Fsites%2Fteam%2Dtours%2Deurope%2FShared%20Documents%2FGeneral%2FDE%20Away%20Lists%20%26%20Handover%20Files%2FAway%20Lists%2FSandy%20Martin%20Team&viewid=c179767c%2D32c3%2D44fe%2Dbee0%2D68bfeee82f11&FolderCTID=0x012000E7655521DCE2604AB9841171F4DFAAB8',icon:'☷',tag:'Team resources'}];
// Dedicated homepage flows, scoped to martinis-homepage-data.json only.
const HOME_GET_URL = 'https://default51cb5df4df054e5bb20c17d576ab85.e3.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/29/workflows/194ae4bff1fb436b9e48d21d85142cf9/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=VvTjHPPm9zTlkwYJ3xbcxrLbuzZPPyLOQclbKtAA950';
const HOME_POST_URL = 'https://default51cb5df4df054e5bb20c17d576ab85.e3.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/09/workflows/add7e967fa364da8b663c670858bdbb6/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=vLa-kK6I23FJcsWwo7LJbCzTLmtEFIynY4h81elhPjY';
const $ = id => document.getElementById(id);
const cacheKey = 'martinis-homepage-shared-v1';
let entries = [], saving = false, loading = false;
const pendingEntries = new Map();
const newsOpenState = new Map();
let editingLink=null,editingAnnouncement=null;
function valid(url) { try { return ['https:', 'http:'].includes(new URL(url).protocol); } catch { return false; } }
function element(tag, className, text) { const el=document.createElement(tag); if(className)el.className=className; if(text!==undefined)el.textContent=text; return el; }
function activeEntries() {
  const removed = new Set(entries.filter(x=>x.type==='remove').map(x=>x.target));
  const unique = new Map();
  for(const item of entries) {
    if(!item||typeof item.id!=='string'||removed.has(item.id)||item.type==='remove')continue;
    if(item.type==='update'){
      const original=unique.get(item.target);
      if(original&&['link','announcement'].includes(original.type)&&!removed.has(item.target)&&item.changes&&typeof item.changes==='object'){
        const fields=original.type==='link'?['name','url','description','section']:['title','text','url','linkLabel','expiresOn','eventDate'];
        const changes={};for(const key of fields)if(typeof item.changes[key]==='string')changes[key]=item.changes[key];
        unique.set(item.target,{...original,...changes});
      }
    }else unique.set(item.id,item);
  }
  return [...unique.values()];
}
function newsExpired(item,now=new Date()) {
  if(!item.expiresOn||!/^\d{4}-\d{2}-\d{2}$/.test(item.expiresOn))return false;
  const today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
  return item.expiresOn<today;
}
function render() {
  const all=activeEntries();
  renderSales(all); renderIncentive(all);
  const links=all.filter(x=>x.type==='link' && typeof x.name==='string' && valid(x.url));
  const announcements=all.filter(x=>x.type==='announcement' && typeof x.text==='string' && !newsExpired(x)).reverse();
  $('grid').replaceChildren(); $('document-list').replaceChildren();
  let documentCount=0;
  for(const item of [...defaults,...links]) {
    const card=element('article','card');
    const a=element('a'); a.href=item.url; a.target='_blank'; a.rel='noopener noreferrer'; a.setAttribute('aria-label',item.name+' (opens in a new tab)');
    a.append(element('h3','',item.name)); card.append(a);
    if(item.id) card.append(itemOptions(item));
    if(item.section==='document'){ $('document-list').append(card); documentCount++; }else $('grid').append(card);
  }
  $('announcement-list').replaceChildren();
  for(const [index,item] of announcements.entries()) {
    const article=element('details','announcement');
    article.setAttribute('data-news-id',item.id); article.open=newsOpenState.has(item.id)?newsOpenState.get(item.id):index===0;
    article.addEventListener('toggle',()=>{newsOpenState.set(item.id,article.open);updateNewsToggle();});
    const summary=element('summary'),date=new Date(item.createdAt);
    if(!Number.isNaN(date.getTime())) {
      const stamp=element('time','news-stamp');stamp.dateTime=date.toISOString();
      stamp.setAttribute('aria-label',new Intl.DateTimeFormat(undefined,{month:'long',day:'numeric',year:'numeric'}).format(date));
      stamp.append(element('span','stamp-day',new Intl.DateTimeFormat(undefined,{day:'2-digit'}).format(date)),element('span','stamp-month',new Intl.DateTimeFormat(undefined,{month:'short'}).format(date)));
      summary.append(stamp);
    }else{const spacer=element('span','news-stamp');spacer.setAttribute('aria-hidden','true');summary.append(spacer);}
    summary.append(element('h3','',item.title||'Team update'));article.append(summary);
    const body=element('div','announcement-body');body.append(element('p','',item.text));
    const footer=element('div','announcement-footer');
    if(item.url&&valid(item.url)){const link=element('a','news-link',item.linkLabel||'Open link');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label',(item.linkLabel||'Open link')+' (opens in a new tab)');footer.append(link);}
    footer.append(itemOptions(item));body.append(footer);article.append(body);$('announcement-list').append(article);
  }
  $('announcements-empty').hidden=!!announcements.length;
  updateNewsToggle();
  $('documents-empty').hidden=documentCount>0;
  teamCalendar.render(announcements);
}
function itemOptions(item) {
  const menu=element('details','item-options');
  const summary=element('summary','','⋯');summary.setAttribute('aria-label','Options for '+(item.name||item.title||'update'));
  const panel=element('div','item-options-panel');const edit=element('button','edit-item','Edit');edit.type='button';edit.setAttribute('aria-label','Edit '+(item.name||item.title||'announcement'));edit.onclick=()=>{menu.open=false;if(item.type==='link')openLink(item.section||'shortcut',item);else openAnnouncement(item);};panel.append(edit,removeButton(item));menu.append(summary,panel);return menu;
}
function setNewsOpen(open) {
  document.querySelectorAll('#announcement-list > details').forEach(item=>{newsOpenState.set(item.getAttribute('data-news-id'),open);item.open=open;});
}
function updateNewsToggle(){
  const stories=[...document.querySelectorAll('#announcement-list > details')],allOpen=stories.length>0&&stories.every(item=>item.open);
  $('toggle-news').textContent=allOpen?'Collapse all':'Open all';
  $('toggle-news').setAttribute('aria-label',allOpen?'Collapse all news':'Open all news');
  $('toggle-news').hidden=!stories.length;
}
$('toggle-news').onclick=()=>{setNewsOpen(![...document.querySelectorAll('#announcement-list > details')].every(item=>item.open));updateNewsToggle();};
function removeButton(item) {
  const b=element('button','remove','Remove'); b.type='button'; b.setAttribute('aria-label','Remove '+(item.name||item.title||'announcement'));
  b.onclick=async()=> { if(!confirm('Remove this '+(item.type==='link'?'link':'announcement')+' for everyone?'))return; try { await submitEntry({type:'remove',target:item.id}); }catch { $('status').textContent='Could not remove it. Please try again.'; } };
  return b;
}
async function readEntries(timeout=20000) {
  const response=await fetch(HOME_GET_URL,{cache:'no-store',signal:AbortSignal.timeout(timeout)});
  if(!response.ok)throw new Error('Read failed');
  let data=await response.json(); if(typeof data==='string')data=JSON.parse(data);
  if(!Array.isArray(data))throw new Error('Unexpected data');
  return data.filter(x=>x && typeof x==='object');
}
function cache(){try{localStorage.setItem(cacheKey,JSON.stringify(entries));}catch{}}
async function refresh(initial=false) {
  if(saving||loading||!HOME_GET_URL)return;
  loading=true;
  try { const fresh=await readEntries(); if(!saving){entries=fresh; cache(); render(); if(initial)$('status').textContent='';} }
  catch { if(initial)$('status').textContent='Team updates could not be loaded. Please refresh to try again.'; }
  finally { loading=false; }
}
function setBusy(busy) { saving=busy; document.querySelectorAll('dialog button, .homepage-actions button, .remove, .edit-item, #import-links, #edit-sales, #add-announcement, #edit-incentive, #set-incentive').forEach(b=>b.disabled=busy); }
async function submitEntry(data) {
  if(saving)throw new Error('Already saving');
  if(!HOME_POST_URL)throw new Error('Shared saving is not connected yet.');
  const draftKey=JSON.stringify(data);
  const item=pendingEntries.get(draftKey)||{...data,id:crypto.randomUUID(),createdAt:new Date().toISOString()};
  pendingEntries.set(draftKey,item);
  setBusy(true); $('status').textContent='Saving for the team…';
  try {
    let requestError=null;
    try {
      const response=await fetch(HOME_POST_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(item),signal:AbortSignal.timeout(20000)});
      if(response.type!=='opaque'&&!response.ok)requestError=new Error('Save request failed');
    } catch(error) { requestError=error; }
    // Queued writes are accepted before completion. Confirm this exact item in shared storage.
    let confirmed=false; const deadline=Date.now()+45000;
    for(let attempt=0;attempt<25&&Date.now()<deadline;attempt++) {
      try { const fresh=await readEntries(Math.max(1,Math.min(8000,deadline-Date.now()))); if(fresh.some(x=>x.id===item.id)){entries=fresh;confirmed=true;break;} } catch {}
      await new Promise(resolve=>setTimeout(resolve,1000));
    }
    if(!confirmed)throw requestError||new Error('Save not confirmed');
    pendingEntries.delete(draftKey); cache(); render(); $('status').textContent='Saved for everyone.';
  } catch(error) { $('status').textContent='Save could not be confirmed. Your text is still in the form; check the homepage before retrying.'; throw error; }
  finally { setBusy(false); }
}
function openLink(section='shortcut',item=null) {
  editingLink=item?.id||null;$('form').reset();$('url').setCustomValidity('');$('link-error').textContent='';$('link-section').value=section;
  $('link-dialog-title').textContent=item?'Edit link':section==='document'?'Add a document or form':'Add a shortcut';
  document.querySelector('#form button[type="submit"]').textContent=item?'Save changes':'Save link';
  if(item){$('name').value=item.name||'';$('url').value=item.url||'';$('description').value=item.description||'';}
  $('dialog').showModal();$('name').focus();
}
function openAnnouncement(item=null){
  editingAnnouncement=item?.id||null;$('announcement-form').reset();$('announcement-error').textContent='';
  $('announcement-dialog-title').textContent=item?'Edit announcement':'Add an announcement';
  document.querySelector('#announcement-form button[type="submit"]').textContent=item?'Save changes':'Add announcement';
  if(item){$('announcement-title').value=item.title||'';$('announcement-text').value=item.text||'';$('announcement-url').value=item.url||'';$('announcement-link-label').value=item.linkLabel||'';$('announcement-expiry').value=item.expiresOn||'';$('announcement-date').value=item.eventDate||'';}
  $('announcement-dialog').showModal();$('announcement-text').focus();
}
$('add').onclick=()=>openLink();
$('add-document').onclick=()=>openLink('document');
$('cancel').onclick=()=>$('dialog').close();
$('add-announcement').onclick=()=>openAnnouncement();
$('announcement-cancel').onclick=()=>$('announcement-dialog').close();
for(const id of ['dialog','announcement-dialog','sales-dialog','incentive-dialog'])$(id).addEventListener('cancel',e=>{if(saving)e.preventDefault();});
$('url').oninput=()=>$('url').setCustomValidity('');
$('form').onsubmit=async e=> {
  e.preventDefault(); $('link-error').textContent=''; const name=$('name').value.trim(),url=$('url').value.trim();
  if(!name){$('name').focus();return;}
  if(!valid(url)){$('url').setCustomValidity('Use an http or https web address.');$('url').reportValidity();return;}
  try { const data={type:'link',name,url,section:$('link-section').value,description:$('description').value.trim()};await submitEntry(editingLink?{type:'update',target:editingLink,changes:data}:data); $('dialog').close(); }
  catch { $('link-error').textContent='Could not confirm the save. Your link is still here. Please check the homepage before retrying.'; }
};
$('announcement-form').onsubmit=async e=> {
  e.preventDefault(); $('announcement-error').textContent=''; const text=$('announcement-text').value.trim(); if(!text){$('announcement-text').focus();return;}
  const url=$('announcement-url').value.trim();
  if(url&&!valid(url)){$('announcement-error').textContent='Enter an http or https web address.';return;}
  try { const data={type:'announcement',title:$('announcement-title').value.trim(),text,url,linkLabel:$('announcement-link-label').value.trim(),expiresOn:$('announcement-expiry').value,eventDate:$('announcement-date').value};await submitEntry(editingAnnouncement?{type:'update',target:editingAnnouncement,changes:data}:data); $('announcement-dialog').close(); }
  catch { $('announcement-error').textContent='Could not confirm the save. Your announcement is still here. Please check the homepage before retrying.'; }
};

function validSales(item) {
  return item.type==='sales' && /^\d{4}-(0[1-9]|1[0-2])$/.test(item.month) &&
    Number.isFinite(item.goal) && item.goal>=0 && item.goal<=1e12 &&
    (item.saleCount==null || (Number.isSafeInteger(item.saleCount) && item.saleCount>=0)) &&
    Number.isFinite(item.actual) && item.actual>=0 && item.actual<=1e12 &&
    typeof item.currency==='string' && /^[A-Z]{3}$/.test(item.currency) && validCurrency(item.currency);
}
function validCurrency(code) { try { new Intl.NumberFormat(undefined,{style:'currency',currency:code});return /^[A-Z]{3}$/.test(code); }catch{return false;} }
const MIN_SALES_GOAL=1800000;
function previousMonth(now=new Date()) { const d=new Date(now.getFullYear(),now.getMonth()-1,1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); }
function latestSales(all=activeEntries(),month=currentMonth()) { return [...all].reverse().find(x=>validSales(x)&&x.month===month); }
function renderSales(all) {
  const saved=latestSales(all),month=currentMonth();
  const item={month,actual:saved?saved.actual:0,saleCount:saved?saved.saleCount:null,goal:Math.max(saved?saved.goal:0,MIN_SALES_GOAL)};
  $('sales-details').hidden=false; $('sales-empty').hidden=true;
  $('edit-sales').textContent='Update';
  const date=new Date(Number(month.slice(0,4)),Number(month.slice(5))-1,1);
  $('sales-heading').textContent=new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'}).format(date)+' sales';
  const money=new Intl.NumberFormat(undefined,{style:'currency',currency:'USD',currencyDisplay:'symbol',minimumFractionDigits:0,maximumFractionDigits:2});
  $('sales-actual').textContent=money.format(item.actual); $('sales-goal').textContent=money.format(item.goal);
  $('sales-count').textContent=item.saleCount==null?'–':new Intl.NumberFormat().format(item.saleCount);
  const percentage=item.goal>0?item.actual/item.goal*100:0;
  $('sales-progress').value=Math.min(percentage,100);
  const blocks=$('sales-blocks');
  if(!blocks.children.length)for(let i=0;i<20;i++){const block=element('span','sales-block');block.append(element('span'));blocks.append(block);}
  [...blocks.children].forEach((block,i)=>block.firstElementChild.style.width=Math.max(0,Math.min(1,percentage/5-i))*100+'%');
  $('sales-progress').setAttribute('aria-valuetext',item.goal>0?percentage.toFixed(1)+'% of the monthly goal':'No monthly goal set');
  $('sales-percent').textContent=item.goal===0?'No goal set':new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(percentage)+'%';
  $('sales-percent').classList.toggle('sales-no-goal',item.goal===0);
  $('sales-progress-context').hidden=item.goal===0;
  const last=latestSales(all,previousMonth()),lastRow=$('sales-last');
  lastRow.hidden=!last; lastRow.replaceChildren();
  if(last){
    const lastDate=new Date(Number(last.month.slice(0,4)),Number(last.month.slice(5))-1,1);
    lastRow.append(element('span','sales-last-label',new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'}).format(lastDate)));
    lastRow.append(element('strong','sales-last-value',money.format(last.actual)+(last.saleCount==null?'':' · '+new Intl.NumberFormat().format(last.saleCount)+' sales')));
  }

}
function formatSalesAmount(value) {
  const clean=value.replace(/[^0-9.]/g,'');
  if(!clean)return '';
  const parts=clean.split('.');
  const whole=(parts.shift()||'0').replace(/^0+(?=\d)/,'');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(parts.length?'.'+parts.join('').slice(0,2):'');
}
function parseSalesAmount(value) {
  const clean=value.replace(/,/g,'');
  return /^\d+(?:\.\d{0,2})?$/.test(clean)?Number(clean):NaN;
}
for(const id of ['sales-goal-input','sales-actual-input']) {
  $(id).addEventListener('input',()=> {
    const input=$(id),old=input.value,caret=input.selectionStart||0;
    const logical=old.slice(0,caret).replace(/[^0-9.]/g,'').length;
    input.value=formatSalesAmount(old);
    let position=0,count=0;
    while(position<input.value.length&&count<logical){if(/[0-9.]/.test(input.value[position]))count++;position++;}
    input.setSelectionRange(position,position);
  });
}

$('edit-sales').onclick=()=> {
  const item=latestSales(); $('sales-form').reset(); $('sales-error').textContent='';
  $('sales-month').value=currentMonth();
  $('sales-count-input').value=item?.saleCount==null?'':new Intl.NumberFormat('en-US').format(item.saleCount);
  $('sales-goal-input').value=formatSalesAmount(String(Math.max(item?item.goal:0,MIN_SALES_GOAL)));
  if(item)$('sales-actual-input').value=formatSalesAmount(String(item.actual));
  $('sales-dialog').showModal(); $('sales-actual-input').focus();
};
$('sales-cancel').onclick=()=>$('sales-dialog').close();
$('sales-form').onsubmit=async e=> {
  e.preventDefault(); $('sales-error').textContent='';
  const data={type:'sales',month:$('sales-month').value,goal:parseSalesAmount($('sales-goal-input').value),actual:parseSalesAmount($('sales-actual-input').value),currency:'USD'};
  const count=$('sales-count-input').value.replace(/,/g,'').trim();
  if(count!=='')data.saleCount=/^\d+$/.test(count)?Number(count):NaN;
  if(!validSales(data)){$('sales-error').textContent='Enter a goal and sales of zero or more, and a whole number of sales.';return;}
  if(data.goal<MIN_SALES_GOAL){$('sales-error').textContent='The monthly goal is at least $1,800,000.';return;}
  try {await submitEntry(data);$('sales-dialog').close();}
  catch {$('sales-error').textContent='Could not confirm the save. Your figures are still here. Please check before retrying.';}
};

let oldLinks=[];
try { const old=JSON.parse(localStorage.getItem('team-desk-links-v1')||'[]'); if(Array.isArray(old))oldLinks=old.filter(x=>x&&typeof x.name==='string'&&valid(x.url)); }catch{}
$('import-links').hidden=!oldLinks.length;
$('import-links').onclick=async()=> {
  if(!confirm('Share your '+oldLinks.length+' previously saved links with everyone?'))return;
  try { while(oldLinks.length){const x=oldLinks[0];await submitEntry({type:'link',name:x.name.slice(0,70),url:x.url,description:(x.description||'').slice(0,130)});oldLinks.shift();try{localStorage.setItem('team-desk-links-v1',JSON.stringify(oldLinks));}catch{}}$('import-links').hidden=true; }
  catch { $('status').textContent='Some links could not be shared. Please check before retrying.'; }
};
try { const cached=JSON.parse(localStorage.getItem(cacheKey)||'[]'); if(Array.isArray(cached))entries=cached.filter(x=>x&&typeof x==='object'); }catch{}
render(); refresh(true);
setInterval(()=>{if(document.visibilityState==='visible'){if(!saving)render();refresh();}},60000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});

function currentMonth(){ const now=new Date();return now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'); }
function latestIncentive(month,all=activeEntries()){return [...all].reverse().find(x=>x.type==='incentive'&&x.month===month);}
function renderIncentive(all){
  const item=latestIncentive(currentMonth(),all),show=!!(item&&item.enabled&&typeof item.text==='string'&&item.text.trim());
  $('incentive').hidden=!show;
  $('set-incentive').textContent='+ Add incentive';
  $('set-incentive').hidden=show;
  if(show){
    const monthDate=new Date(Number(item.month.slice(0,4)),Number(item.month.slice(5))-1,1);
    $('incentive-heading').textContent=new Intl.DateTimeFormat(undefined,{month:'long'}).format(monthDate)+' incentive';
    $('incentive-text').textContent=item.text;
  }
  const winner=show&&typeof item.previousWinner==='string'?item.previousWinner.trim():'';
  $('incentive-winner-row').hidden=!winner;$('incentive-winner').textContent=winner;
}
function loadIncentiveForm(){
  const item=latestIncentive($('incentive-month').value);
  $('incentive-enabled').checked=item?!item.enabled:false;
  $('incentive-text-input').value=item?.text||'';
  $('incentive-winner-input').value=item?.previousWinner||'';
  $('incentive-fields').hidden=$('incentive-enabled').checked;
}
function openIncentive(){ $('incentive-error').textContent='';$('incentive-month').value=currentMonth();loadIncentiveForm();$('incentive-dialog').showModal(); }
$('set-incentive').onclick=openIncentive;$('edit-incentive').onclick=openIncentive;
$('incentive-cancel').onclick=()=>$('incentive-dialog').close();
$('incentive-month').onchange=loadIncentiveForm;
$('incentive-enabled').onchange=()=>$('incentive-fields').hidden=$('incentive-enabled').checked;
$('incentive-form').onsubmit=async e=>{
  e.preventDefault();$('incentive-error').textContent='';
  const enabled=!$('incentive-enabled').checked,text=$('incentive-text-input').value.trim();
  if(enabled&&!text){$('incentive-error').textContent='Enter an incentive or select “No incentive this month”.';return;}
  try{await submitEntry({type:'incentive',month:$('incentive-month').value,enabled,previousWinner:$('incentive-winner-input').value.trim(),text:enabled?text:''});$('incentive-dialog').close();}
  catch{$('incentive-error').textContent='Could not confirm the save. Please check the homepage before retrying.';}
};
