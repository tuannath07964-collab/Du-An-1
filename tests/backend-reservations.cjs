const test = require('node:test');
const assert = require('node:assert/strict');
const {spawn,execFileSync} = require('node:child_process');
const {mkdtempSync,readdirSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join,resolve,delimiter} = require('node:path');
const {once} = require('node:events');
const {randomUUID} = require('node:crypto');
const {createInterface} = require('node:readline');

test('HTTP reservations, overlap across midnight, receipt ownership and staff confirmation',async t=>{
  const classes=mkdtempSync(join(tmpdir(),'anyen-test-'));
  const src=resolve(__dirname,'../backend/src/main/java');
  const jdk=tool=>process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin',tool):tool;
  const files=readdirSync(src,{recursive:true}).filter(p=>p.endsWith('.java')).map(p=>join(src,p));
  let child;
  try {
    execFileSync(jdk('javac'),['--release','21','-encoding','UTF-8','-d',classes,...files]);
    const key=randomUUID();
    child=spawn(jdk('java'),['-cp',classes+delimiter+resolve(src,'../resources'),'vn.anyen.Server','0'],{env:{...process.env,ANYEN_STAFF_KEY:key},stdio:['ignore','pipe','inherit']});
    const lines=createInterface({input:child.stdout});
    const [ready]=await Promise.race([once(lines,'line'),once(child,'exit').then(()=>{throw Error('server exited');})]);
    const port=Number(ready.split(':').pop());assert.ok(port);
    const base='http://127.0.0.1:'+port+'/api/';
    const post=(path,data,k)=>fetch(base+path,{method:'POST',headers:{'X-AnYen-Request':'1',...(k?{'X-Staff-Key':k}:{})},body:new URLSearchParams(data)});
    const reservation={date:'2099-06-10',time:'23:30',name:'Khách thử',phone:'+84901111222',guests:'4',table:'B01'};
    assert.equal((await post('reservations',{...reservation,guests:'5'})).status,400);
    const attempts=await Promise.all([post('reservations',reservation),post('reservations',reservation)]);
    assert.deepEqual(attempts.map(r=>r.status).sort(),[201,409]);
    const row=await attempts.find(r=>r.status===201).json();
    const next={...reservation,date:'2099-06-11'};
    assert.equal((await post('reservations',{...next,time:'01:29'})).status,409);
    assert.equal((await post('reservations',{...next,time:'01:30'})).status,201);
    assert.equal((await fetch(base+'staff/reservations')).status,401);
    assert.equal((await post('staff/confirm/'+row.receipt,{})).status,401);
    for(let i=0;i<2;i++)assert.equal((await post('staff/confirm/'+row.receipt,{},key)).status,200);
    assert.equal((await (await fetch(base+'receipts/'+row.receipt)).json()).status,'confirmed');
    const tables=await (await fetch(base+'tables?date=2099-06-11&time=00:00')).json();
    assert.equal(tables.find(t=>t.code==='B01').status,'confirmed');
    assert.equal((await fetch(base+'receipts/'+randomUUID())).status,404);
  } finally {
    if(child && child.exitCode===null){const done=once(child,'exit');child.kill();await done;}
    rmSync(classes,{recursive:true,force:true});
  }
});
