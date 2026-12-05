import {$,api,labels,notice} from './app.js';
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
$('date').min=today;$('date').value=today;
let selected='',generation=0,busy=false,pendingKey=null;

function requestHeaders(extra={}) {
  return {'Content-Type':'application/json','X-AnYen-Request':'1',...extra};
}

function newIdempotencyKey() {
  return crypto.randomUUID();
}

async function tables() {
  const run=++generation, params=new URLSearchParams({
    date:$('date').value,
    time:$('time').value,
    guests:$('guests').value
  });
  if (!$('date').value || !$('time').value) {
    selected='';$('tables').replaceChildren();$('submit').disabled=true;return;
  }
  try {
    const rows=await api('tables?'+params);
    if(run!==generation)return;
    const fits=r=>r.status==='free' && r.capacity>=Number($('guests').value);
    if(!rows.some(r=>r.code===selected && fits(r))) selected=rows.find(fits)?.code||'';
    const buttons=rows.map(r=>{
      const b=document.createElement('button');b.type='button';b.className='table '+r.status;
      b.setAttribute('aria-pressed',String(r.code===selected));b.disabled=r.capacity<Number($('guests').value);
      b.textContent=r.code+' · '+r.capacity+' chỗ · '+labels[r.status]+' · '+r.zone;
      b.onclick=()=>{if(r.status==='free'){selected=r.code;tables();}};
      return b;
    });
    $('tables').replaceChildren(...buttons);$('submit').disabled=busy||!selected;
  } catch(e) {if(run===generation){selected='';$('tables').replaceChildren();$('submit').disabled=true;notice(e.message);}}
}

function renderReceipt(row) {
  const article=document.createElement('article');
  const summary=document.createElement('p');
  summary.textContent=`Mã ${row.receipt} · ${row.name} · Bàn ${row.table} · ${row.arrival.replace('T',' lúc ')} · ${row.guests} khách · ${row.status}`;
  article.append(summary);
  if(row.status==='pending') {
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Hủy đặt bàn';
    cancel.onclick=async()=>{
      try {
        const result=await api('reservations/'+encodeURIComponent(row.receipt)+'/cancel',{
          method:'POST',
          headers:requestHeaders(),
          body:JSON.stringify({phone:$('lookup').elements.phone.value})
        });
        notice('Đã hủy đặt bàn '+result.receipt+'.');
        await lookupBooking();
        await tables();
      } catch(error) {notice(error.message);}
    };
    article.append(cancel);
  }
  $('receipt').replaceChildren(article);
}

async function lookupBooking() {
  const data=new FormData($('lookup'));
  try {
    const row=await api('reservations/lookup',{
      method:'POST',
      headers:requestHeaders(),
      body:JSON.stringify({receipt:String(data.get('receipt')).trim(),phone:String(data.get('phone')).trim()})
    });
    renderReceipt(row);
    notice('Đã tra cứu đặt bàn.');
  } catch(error) {
    $('receipt').replaceChildren();
    notice(error.message);
    throw error;
  }
}

for(const field of ['date','time','guests'])$(field).oninput=()=>{selected='';$('submit').disabled=true;tables();};
$('book').onsubmit=async event=>{
  event.preventDefault();if(busy||!selected)return;busy=true;$('submit').disabled=true;
  const data=new FormData(event.currentTarget);
  const payload={
    date:String(data.get('date')),
    time:String(data.get('time')),
    guests:Number(data.get('guests')),
    name:String(data.get('name')).trim(),
    phone:String(data.get('phone')).trim(),
    table:selected
  };
  pendingKey=pendingKey||newIdempotencyKey();
  try {
    const row=await api('reservations',{
      method:'POST',
      headers:requestHeaders({'Idempotency-Key':pendingKey}),
      body:JSON.stringify(payload)
    });
    pendingKey=null;
    $('lookup').elements.receipt.value=row.receipt;
    $('lookup').elements.phone.value=payload.phone;
    notice('Đã gửi yêu cầu giữ bàn '+row.table+'. Nhập lại mã và số điện thoại để tra cứu.');
    await lookupBooking();
  } catch(error) {notice(error.message);}
  finally {busy=false;await tables();}
};
$('lookup').onsubmit=async event=>{event.preventDefault();try{await lookupBooking();}catch{}};

function refresh(){tables();}
refresh();setInterval(()=>{if(!document.hidden)refresh();},4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
