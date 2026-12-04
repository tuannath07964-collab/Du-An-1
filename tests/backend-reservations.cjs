const test = require('node:test');
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {existsSync} = require('node:fs');
const {resolve} = require('node:path');
const {once} = require('node:events');
const {randomUUID} = require('node:crypto');
const {createInterface} = require('node:readline');

test('HTTP reservations, overlap across midnight, receipt ownership and staff confirmation',async t =>{
  const root=resolve(__dirname,'..');
  const jar=process.env.ANYEN_TEST_JAR || resolve(root,'backend/target/reservation-server-0.1.0.jar');
  if (!existsSync(jar)) throw new Error('Backend JAR not found. Run mvn -f backend/pom.xml package first.');
  let child;
  try {
    const key=randomUUID();
    const java=process.env.JAVA_HOME?resolve(process.env.JAVA_HOME,'bin/java.exe'):'java';
    child=spawn(java,['-jar',jar,'0'],{env:{...process.env,ANYEN_STAFF_KEY:key,ANYEN_RECEIPT_LIMIT:"3",ANYEN_CREATE_LIMIT:"60"},stdio:['ignore','pipe','inherit']});
    const lines=createInterface({input:child.stdout});
    let startupTimer;
    let ready;
    try {
      [ready] = await Promise.race([once(lines, 'line'), once(child, 'exit').then(() => { throw Error('server exited'); }),
        new Promise((_, reject) => { startupTimer = setTimeout(() => reject(Error('Java startup timeout')), 15000); })]);
    } finally { clearTimeout(startupTimer); lines.close(); }
    const port=Number(ready.split(':').pop());assert.ok(port);
    const base='http://127.0.0.1:'+port+'/api/';
    const post=(path,data)=>fetch(base+path,{method:'POST',headers:{'X-AnYen-Request':'1'},body:new URLSearchParams(data)});
    const postWithKey=(data,idempotencyKey)=>fetch(base+'reservations',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Idempotency-Key':idempotencyKey},
      body:new URLSearchParams(data)
    });
    const staffLogin=await post('staff/login',{key});
    assert.equal(staffLogin.status,200);
    const staffToken=(await staffLogin.json()).token;
    assert.equal((await post('staff/login',{key:'wrong-key'})).status,401);
    const staffPost=(path,data)=>fetch(base+path,{method:'POST',headers:{'X-AnYen-Request':'1',Authorization:'Bearer '+staffToken},body:new URLSearchParams(data)});
    const staffGet=()=>fetch(base+'staff/reservations',{headers:{Authorization:'Bearer '+staffToken}});
    const reservation={date:'2099-06-10',time:'23:30',name:'Khách thử',phone:'+84901111222',guests:'4',table:'B01'};
    await t.test('static resources and form protocol', async () => {
      const head = await fetch(base.replace('/api/', '/'), {method:'HEAD'});
      assert.equal(head.status, 200);
      assert.match(head.headers.get('content-security-policy'),/frame-ancestors 'none'/);
      assert.equal(await head.text(), '');
      assert.equal(head.headers.get('x-content-type-options'), 'nosniff');
      assert.equal((await fetch(base+'health')).status,200);
      assert.equal((await fetch(base+'ready')).status,200);
      assert.equal((await postWithKey(reservation,'short')).status,400);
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
      const list = await (await staffGet()).json();
      assert.deepEqual(list.map(r=>r.receipt), [row.receipt]);
      assert.equal((await staffPost('staff/confirm/'+randomUUID(),{})).status,404);
      assert.equal((await fetch(base+'receipts/not-a-uuid')).status,404);
      const next={...reservation,date:'2099-06-11'};
      assert.equal((await post('reservations',{...next,time:'01:29'})).status,409);
      assert.equal((await post('reservations',{...next,time:'01:30'})).status,201);
      assert.equal((await fetch(base+'staff/reservations')).status,401);
      assert.equal((await post('staff/confirm/'+row.receipt,{})).status,401);
      assert.equal((await staffPost('staff/confirm/'+row.receipt,{})).status,200);
      for(let i=0;i<1;i++)assert.equal((await staffPost('staff/confirm/'+row.receipt,{})).status,200);
      assert.equal((await (await fetch(base+'receipts/'+row.receipt)).json()).status,'confirmed');
      const tables=await (await fetch(base+'tables?date=2099-06-11&time=00:00')).json();
      assert.equal(tables.find(t=>t.code==='B01').status,'confirmed');
      assert.equal((await fetch(base+'receipts/'+randomUUID())).status,404);
      const limited = await fetch(base+'receipts/'+row.receipt);
      assert.equal(limited.status,429);
      assert.equal(limited.headers.get('retry-after'),'60');
      const key=randomUUID();
      const idempotentBooking={...reservation,date:'2099-06-30',time:'19:00',table:'B03'};
      const first=await postWithKey(idempotentBooking,key);
      const replay=await postWithKey(idempotentBooking,key);
      assert.equal(first.status,201);
      assert.equal(replay.status,201);
      assert.equal((await first.json()).receipt,(await replay.json()).receipt);
      assert.equal((await postWithKey({...idempotentBooking,phone:'0909999888'},key)).status,409);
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
  }
});
