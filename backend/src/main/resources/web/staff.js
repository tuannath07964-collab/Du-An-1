import {$,api,card,notice} from './app.js';
let key=sessionStorage.getItem('anyen.staffKey')||'', generation=0;
function lock() {
  ++generation;key='';sessionStorage.removeItem('anyen.staffKey');$('login').hidden=false;$('desk').hidden=true;$('orders').replaceChildren();
}
async function refresh() {
  if(!key)return;
  const run=++generation;
  try{
    const rows=await api('staff/reservations',{headers:{'X-Staff-Key':key}});
    if(run!==generation)return;
    sessionStorage.setItem('anyen.staffKey',key);$('login').hidden=true;$('desk').hidden=false;
    $('orders').replaceChildren(...(rows.length ? rows.reverse().map(row=>{
      const el=card(row);
      if(row.status==='pending'){
        const button=document.createElement('button');button.textContent='Xác nhận giữ bàn';
        button.onclick=async()=>{button.disabled=true;try{await api('staff/confirm/'+row.receipt,{method:'POST',headers:{'X-Staff-Key':key}});notice('Đã xác nhận bàn '+row.table+'.');await refresh();}catch(e){button.disabled=false;notice(e.message);}};
        el.append(' ',button);
      }
      return el;
    }):['Chưa có yêu cầu giữ chỗ.']));
  }catch(e){if(run!==generation)return;if(e.status===401)lock();notice(e.message);}
}
$('login').onsubmit=e=>{e.preventDefault();key=$('key').value.trim();$('key').value='';notice('');refresh();};
$('logout').onclick=()=>{lock();notice('Đã khóa quầy.');};
refresh();setInterval(()=>{if(!document.hidden)refresh();},4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});

