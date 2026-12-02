import {$,api,card,labels,notice} from './app.js';
const storageKey='anyen.backend.receipts';
let ids=[];
try { ids=JSON.parse(localStorage.getItem(storageKey)||'[]'); if(!Array.isArray(ids))ids=[]; } catch { ids=[]; }
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
$('date').min=today;$('date').value=today;
let selected='',generation=0,busy=false,receiptGeneration=0;
async function tables() {
  const run=++generation, params=new URLSearchParams({date:$('date').value,time:$('time').value});
  if (!$('date').value || !$('time').value) {selected='';$('tables').replaceChildren();$('submit').disabled=true;return;}
  try {
    const rows=await api('tables?'+params);
    if(run!==generation)return;
    const fits=r=>r.status==='free' && r.capacity>=Number($('guests').value);
    if(!rows.some(r=>r.code===selected && fits(r))) selected=rows.find(fits)?.code||'';
    const buttons=rows.map(r=>{
      const b=document.createElement('button');b.type='button';b.className='table '+r.status;
      b.setAttribute('aria-pressed',String(r.code===selected));b.disabled=!fits(r);
      b.textContent=r.code+' · '+r.capacity+' chỗ · '+labels[r.status]+' · '+r.zone;
      b.onclick=()=>{selected=r.code;for(const other of $('tables').children)other.setAttribute('aria-pressed',String(other===b));};
      return b;
    });
    $('tables').replaceChildren(...buttons);$('submit').disabled=busy||!selected;
  } catch(e) {if(run===generation){selected='';$('tables').replaceChildren();$('submit').disabled=true;notice(e.message);}}
}
async function receipts() {
  const run=++receiptGeneration;
  const items=await Promise.all(ids.map(async id=>{
    try{return card(await api('receipts/'+encodeURIComponent(id)));}
    catch(e){if(e.status===404)return null;throw e;}
  }));
  if(run===receiptGeneration)$('receipts').replaceChildren(...(items.some(Boolean)?items.filter(Boolean):['Chưa có phiếu trong phiên máy chủ này.']));
}
for(const field of ['date','time','guests'])$(field).oninput=()=>{selected='';$('submit').disabled=true;tables();};
$('book').onsubmit=async event=>{
  event.preventDefault();if(busy||!selected)return;busy=true;$('submit').disabled=true;
  const body=new URLSearchParams(new FormData(event.currentTarget));body.set('table',selected);
  try {
    const row=await api('reservations',{method:'POST',body});
    ids.unshift(row.receipt);try{localStorage.setItem(storageKey,JSON.stringify(ids));}catch{}
    notice('Đã gửi yêu cầu giữ bàn '+row.table+'.');await receipts();
  }catch(e){notice(e.message);}finally{busy=false;await tables();}
};
function refresh(){tables();receipts().catch(e=>notice(e.message));}
refresh();setInterval(()=>{if(!document.hidden)refresh();},4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});

