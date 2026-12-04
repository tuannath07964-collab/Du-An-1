const test = require('node:test');
const assert = require('node:assert/strict');
const {spawn,execFileSync} = require('node:child_process');
const {mkdtempSync,readdirSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join,resolve} = require('node:path');
const {once} = require('node:events');
const {randomUUID} = require('node:crypto');
const {createInterface} = require('node:readline');

test('HTTP reservations, overlap across midnight, receipt ownership and staff confirmation',async t =>{
  const classes=mkdtempSync(join(tmpdir(),'anyen-test-'));
  const src=resolve(__dirname,'../backend/src/main/java');
  const jdk=tool=>process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin',tool):tool;
  const files=readdirSync(src,{recursive:true}).filter(p=>p.endsWith('.java')).map(p=>join(src,p));
  let child;
  try {
    const key=randomUUID();
    const jar = process.env.ANYEN_TEST_JAR || join(classes,'reservation-server.jar');
    if (!process.env.ANYEN_TEST_JAR) {
      execFileSync(jdk('javac'),['--release','21','-encoding','UTF-8','-d',classes,...files]);
      execFileSync(jdk('jar'), ['--create','--file',jar,'--main-class','vn.anyen.Server','-C',classes,'vn','-C',resolve(src,'../resources'),'web']);
    }
    child=spawn(jdk('java'),['-jar',jar,'0'],{env:{...process.env,ANYEN_STAFF_KEY:key,ANYEN_RECEIPT_LIMIT:"3",ANYEN_CREATE_LIMIT:"60"},stdio:['ignore','pipe','inherit']});
    const lines=createInterface({input:child.stdout});
    let startupTimer;
    let ready;
    try {
      [ready] = await Promise.race([once(lines, 'line'), once(child, 'exit').then(() => { throw Error('server exited'); }),
        new Promise((_, reject) => { startupTimer = setTimeout(() => reject(Error('Java startup timeout')), 15000); })]);
    } finally { clearTimeout(startupTimer); lines.close(); }
    const port=Number(ready.split(':').pop());assert.ok(port);
    const base='http://127.0.0.1:'+port+'/api/';
    const post=(path,data,k)=>fetch(base+path,{method:'POST',headers:{'X-AnYen-Request':'1',...(k?{'X-Staff-Key':k}:{})},body:new URLSearchParams(data)});
    const reservation={date:'2099-06-10',time:'23:30',name:'Khách thử',phone:'+84901111222',guests:'4',table:'B01'};
    await t.test('static resources and form protocol', async () => {
      const head = await fetch(base.replace('/api/', '/'), {method:'HEAD'});
      assert.equal(head.status, 200);
      assert.match(head.headers.get('content-security-policy'),/frame-ancestors 'none'/);
      assert.equal(await head.text(), '');
      assert.equal(head.headers.get('x-content-type-options'), 'nosniff');
      assert.equal((await fetch(base+'reservations',{method:'POST'})).status,403);
      assert.equal((await post('reservations',{name:'a'.repeat(4097)})).status,413);
      assert.equal((await fetch(base+'tables?date=x&date=y')).status,400);
      const malformed = await fetch(base+'reservations', {
        method:'POST',
        headers:{'X-AnYen-Request':'1', 'Content-Type':'application/x-www-form-urlencoded'},
        body:'name=%',
      });
      assert.equal(malformed.status, 400);
      assert.equal((await malformed.json()).error, 'Mã hóa biểu mẫu không hợp lệ.');
      const wrongType = await fetch(base+'reservations',{method:'POST',headers:{'X-AnYen-Request':'1'},body:'plain text'});
      assert.equal(wrongType.status,415);
    });
    await t.test('reservation validation', async () => {
      assert.equal((await post('reservations',{...reservation,guests:'5'})).status,400);
      for (const invalid of [{name:''},{name:'a'.repeat(101)},{date:'1900-01-01'},{time:'25:00'},{phone:'123'},{phone:'0000000000'},{table:'missing'}]) {
        assert.equal((await post('reservations',{...reservation,...invalid})).status,400);
      }
    });
    await t.test('concurrent bookings, receipts, confirmation and rate limit', async () => {
      const attempts=await Promise.all([post('reservations',reservation),post('reservations',reservation)]);
      assert.deepEqual(attempts.map(r=>r.status).sort(),[201,409]);
      const row=await attempts.find(r=>r.status===201).json();
      const pending = await (await fetch(base+'tables?date=2099-06-10&time=23:30:00')).json();
      assert.equal(pending.find(table => table.code === 'B01').status, 'pending');
      assert.equal((await fetch(base+'receipts/'+row.receipt.toUpperCase())).status,200);
      const list = await (await fetch(base+'staff/reservations',{headers:{'X-Staff-Key':key}})).json();
      assert.deepEqual(list.map(r=>r.receipt), [row.receipt]);
      assert.equal((await post('staff/confirm/'+randomUUID(),{},key)).status,404);
      assert.equal((await fetch(base+'receipts/not-a-uuid')).status,404);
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
      const limited = await fetch(base+'receipts/'+row.receipt);
      assert.equal(limited.status,429);
      assert.equal(limited.headers.get('retry-after'),'60');
    });
    await t.test('assign the smallest available table', async () => {
      const assigned = await post('reservations',{...reservation,date:'2099-06-20',table:'',guests:'2',phone:'+84\u00a0901\u202f111\u2009222'});
      assert.equal(assigned.status,201);
      const row = await assigned.json();
      assert.equal(row.table,'B02');
      assert.equal(row.phone,'0901111222');
    });

  } finally {
    if (child && child.exitCode === null && child.signalCode === null) {
      const done = once(child, 'exit');
      child.kill();
      const force = setTimeout(() => child.kill('SIGKILL'), 3000);
      try { await done; } finally { clearTimeout(force); }
    }
    rmSync(classes,{recursive:true,force:true});
  }
});
