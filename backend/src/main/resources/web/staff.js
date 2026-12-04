import {$,api,card,notice} from './app.js';
let token=sessionStorage.getItem('anyen.staffToken')||'', generation=0, sqlMode=false;
function lock() {
  ++generation;token='';sessionStorage.removeItem('anyen.staffToken');$('login').hidden=false;$('desk').hidden=true;$('orders').replaceChildren();
}
async function refresh() {
  if(!token)return;
  const run=++generation;
  try{
    const rows=await api('staff/reservations',{headers:{Authorization:'Bearer '+token}});
    if(run!==generation)return;
    sessionStorage.setItem('anyen.staffToken',token);$('login').hidden=true;$('desk').hidden=false;
    $('orders').replaceChildren(...(rows.length ? rows.reverse().map(row=>{
      const el=card(row);
      if(row.status==='pending'){
        const button=document.createElement('button');button.textContent='Xác nhận giữ bàn';
        button.onclick=async()=>{button.disabled=true;try{await api('staff/confirm/'+row.receipt,{method:'POST',headers:{Authorization:'Bearer '+token}});notice('Đã xác nhận bàn '+row.table+'.');await refresh();}catch(e){button.disabled=false;notice(e.message);}};
        el.append(' ',button);
      }
      return el;
    }):['Chưa có yêu cầu giữ chỗ.']));
  }catch(e){if(run!==generation)return;if(e.status===401)lock();notice(e.message);}
}
$('login').onsubmit=async e=>{
  e.preventDefault();
  notice('');
  try{
    const credentials=sqlMode
      ? {email:$('email').value.trim(),password:$('password').value}
      : {key:$('key').value.trim()};
    $('password').value='';$('key').value='';
    const result=await api('staff/login',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(credentials)});
    token=result.token;
    sessionStorage.setItem('anyen.staffToken',token);
    await refresh();
  }catch(error){lock();notice(error.message);}
};
$('logout').onclick=async()=>{
  if(token) await api('staff/logout',{method:'POST',headers:{Authorization:'Bearer '+token}}).catch(()=>{});
  lock();
  notice('Đã khóa quầy.');
};
async function initialize() {
  try {
    const health=await api('health');
    sqlMode=health.database==='sqlserver';
    $('key-field').hidden=sqlMode;
    $('account-fields').hidden=!sqlMode;
    $('key').required=!sqlMode;
    $('email').required=sqlMode;
    $('password').required=sqlMode;
    $('login-submit').disabled=false;
    await refresh();
  } catch(error) {
    notice(error.message);
  }
}
initialize();
setInterval(()=>{if(!document.hidden)refresh();},4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});

