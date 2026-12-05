const test = require('node:test');
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {existsSync} = require('node:fs');
const {resolve} = require('node:path');
const {once} = require('node:events');
const {randomUUID} = require('node:crypto');
const {createInterface} = require('node:readline');

test('SQL-ready booking API supports availability, idempotent creation, lookup and cancellation',async t =>{
  const root=resolve(__dirname,'..');
  const jar=process.env.ANYEN_TEST_JAR || resolve(root,'backend/target/reservation-server-0.1.0.jar');
  if (!existsSync(jar)) throw new Error('Backend JAR not found. Run mvn -f backend/pom.xml package first.');
  let child;
  const staffKey=randomUUID();
  try {
    child=spawn(process.env.JAVA_HOME?resolve(process.env.JAVA_HOME,'bin/java.exe'):'java',
      ['-jar',jar,'0'],{
        env:{...process.env,ANYEN_STAFF_KEY:staffKey,ANYEN_LOOKUP_LIMIT:'50',ANYEN_TABLES_LIMIT:'120'},
        stdio:['ignore','pipe','inherit']
      });
    const lines=createInterface({input:child.stdout});
    let startupTimer;
    let ready;
    try {
      [ready] = await Promise.race([
        once(lines, 'line'),
        once(child, 'exit').then(() => { throw Error('server exited'); }),
        new Promise((_, reject) => { startupTimer = setTimeout(() => reject(Error('Java startup timeout')), 15000); })
      ]);
    } finally { clearTimeout(startupTimer); lines.close(); }
    const port=Number(ready.split(':').pop());assert.ok(port);
    const base='http://127.0.0.1:'+port+'/api/';
    const post=(path,data,headers={})=>fetch(base+path,{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/json',...headers},
      body:JSON.stringify(data)
    });
    const postWithKey=(data,idempotencyKey)=>post('reservations',data,{'Idempotency-Key':idempotencyKey});
    const postForm=(path,data)=>fetch(base+path,{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams(data)
    });
    const staffLogin=await postForm('staff/login',{key:staffKey});
    assert.equal(staffLogin.status,200);
    const staffToken=(await staffLogin.json()).token;
    assert.equal((await postForm('staff/login',{key:'wrong-key'})).status,401);
    const staffPost=(path,data={})=>post(path,data,{Authorization:'Bearer '+staffToken});
    const staffGet=()=>fetch(base+'staff/reservations',{headers:{Authorization:'Bearer '+staffToken}});
    const reservation={date:'2099-06-10',time:'23:30',name:'Khách thử',phone:'+84901111222',guests:4,table:'B01'};

    await t.test('request validation, CORS preflight and API health', async () => {
      const head = await fetch(base.replace('/api/', '/'), {method:'HEAD'});
      assert.equal(head.status,200);
      assert.match(head.headers.get('content-security-policy'),/frame-ancestors 'none'/);
      assert.equal(await head.text(),'');
      assert.equal(head.headers.get('x-content-type-options'),'nosniff');
      assert.equal((await fetch(base+'health')).status,200);
      const readiness=await fetch(base+'ready');
      assert.equal(readiness.status,200);
      if ((await readiness.json()).database !== 'sqlserver') {
        const unavailable=await post('members/register',{
          name:'Hội viên thử',phone:'0901234567',email:'member@example.test',password:'member-pass-123'
        });
        assert.equal(unavailable.status,503);
        assert.equal((await unavailable.json()).code,'DATABASE_UNAVAILABLE');
      }
      const todayResponse=await fetch(base+'tables/today');
      assert.equal(todayResponse.status,200);
      const today=await todayResponse.json();
      assert.match(today.date,/^\d{4}-\d{2}-\d{2}$/);
      assert.ok(Array.isArray(today.tables));
      assert.ok(today.tables.every(table =>
        !Object.hasOwn(table,'phone') && !Object.hasOwn(table,'receipt') &&
        !Object.hasOwn(table,'name') && !Object.hasOwn(table,'email')));
      assert.ok(Object.hasOwn(today.summary,'reservations'));
      assert.ok(Object.hasOwn(today.summary,'guests'));
      const preflight=await fetch(base+'reservations',{
        method:'OPTIONS',
        headers:{Origin:'http://localhost:8080','Access-Control-Request-Method':'POST',
          'Access-Control-Request-Headers':'content-type,x-anyen-request,idempotency-key'}
      });
      assert.equal(preflight.status,204);
      assert.equal(preflight.headers.get('access-control-allow-origin'),'http://localhost:8080');
      assert.equal((await postWithKey(reservation,'short')).status,400);
      assert.equal((await fetch(base+'reservations',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
      assert.equal((await fetch(base+'reservations',{
        method:'POST',headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
        body:JSON.stringify({name:'a'.repeat(4097)})
      })).status,413);
      assert.equal((await fetch(base+'tables?date=x&date=y')).status,400);
      const malformed=await fetch(base+'reservations',{
        method:'POST',headers:{'X-AnYen-Request':'1','Content-Type':'application/json','Idempotency-Key':randomUUID()},
        body:'{"date":'
      });
      assert.equal(malformed.status,400);
      assert.equal((await malformed.json()).code,'VALIDATION_ERROR');
      const duplicateField=await fetch(base+'reservations',{
        method:'POST',headers:{'X-AnYen-Request':'1','Content-Type':'application/json','Idempotency-Key':randomUUID()},
        body:'{"date":"2099-01-01","date":"2099-01-02"}'
      });
      assert.equal(duplicateField.status,400);
      assert.equal((await fetch(base+'reservations',{method:'POST',headers:{'X-AnYen-Request':'1'},body:'plain text'})).status,415);
    });

    await t.test('availability is based on capacity and database table inventory', async () => {
      const response=await fetch(base+'tables?date=2099-06-10&time=23:30&guests=4');
      assert.equal(response.status,200);
      const tables=await response.json();
      assert.ok(tables.some(table=>table.code==='B01'&&table.capacity===4&&table.suitableForGuests));
      assert.ok(tables.some(table=>table.code==='B02'&&table.suitableForGuests===false));
      assert.equal((await fetch(base+'tables?date=2099-06-10&time=23:30&guests=0')).status,400);
    });

    await t.test('validation, transaction conflicts, lookup privacy and cancellation', async () => {
      for (const invalid of [
        {name:''},{name:'a'.repeat(101)},{date:'1900-01-01'},{time:'25:00'},
        {phone:'123'},{phone:'0000000000'},{table:'missing'}
      ]) {
        assert.equal((await postWithKey({...reservation,...invalid},randomUUID())).status,400);
      }

      const attempts=await Promise.all([
        postWithKey(reservation,randomUUID()),
        postWithKey(reservation,randomUUID())
      ]);
      assert.deepEqual(attempts.map(response=>response.status).sort(),[201,409]);
      const created=await attempts.find(response=>response.status===201).json();
      assert.equal(created.status,'pending');
      assert.equal(Object.hasOwn(created,'phone'),false);

      const lookup=await post('reservations/lookup',{receipt:created.receipt,phone:'0901111222'});
      assert.equal(lookup.status,200);
      const lookedUp=await lookup.json();
      assert.equal(lookedUp.receipt,created.receipt);
      assert.equal(lookedUp.name,'Khách thử');
      assert.equal(Object.hasOwn(lookedUp,'phone'),false);
      assert.equal((await post('reservations/lookup',{receipt:created.receipt,phone:'0909999888'})).status,404);
      assert.equal((await fetch(base+'receipts/'+created.receipt)).status,404);
      assert.equal((await staffGet()).status,200);
      assert.deepEqual((await (await staffGet()).json()).map(row=>row.receipt),[created.receipt]);

      const next={...reservation,date:'2099-06-11'};
      assert.equal((await postWithKey({...next,time:'01:29'},randomUUID())).status,409);
      assert.equal((await postWithKey({...next,time:'01:30'},randomUUID())).status,201);
      assert.equal((await fetch(base+'staff/reservations')).status,401);

      assert.equal((await staffPost('staff/confirm/'+created.receipt)).status,200);
      assert.equal((await post('reservations/'+created.receipt+'/cancel',{phone:'0901111222'})).status,409);
      assert.equal((await (await post('reservations/lookup',{receipt:created.receipt,phone:'0901111222'})).json()).status,'confirmed');

      const pending={...reservation,date:'2099-06-25',time:'19:00'};
      const pendingResponse=await postWithKey(pending,randomUUID());
      assert.equal(pendingResponse.status,201);
      const pendingRow=await pendingResponse.json();
      assert.equal((await post('reservations/'+pendingRow.receipt+'/cancel',{phone:'0909999888'})).status,404);
      const cancelled=await post('reservations/'+pendingRow.receipt+'/cancel',{phone:'0901111222'});
      assert.equal(cancelled.status,200);
      assert.equal((await cancelled.json()).status,'cancelled');
      assert.equal((await post('reservations/'+pendingRow.receipt+'/cancel',{phone:'0901111222'})).status,200);
      const freed=await fetch(base+'tables?date=2099-06-25&time=19:00&guests=4');
      assert.equal((await freed.json()).find(table=>table.code===pendingRow.table).status,'free');
      assert.equal((await postWithKey({...pending,table:pendingRow.table},randomUUID())).status,201);
    });

    await t.test('idempotency replays only the original payload', async () => {
      const key=randomUUID();
      const request={...reservation,date:'2099-06-30',time:'19:00',table:'B03'};
      const first=await postWithKey(request,key);
      const replay=await postWithKey(request,key);
      assert.equal(first.status,201);
      assert.equal(replay.status,201);
      assert.equal((await first.json()).receipt,(await replay.json()).receipt);
      const changed=await postWithKey({...request,phone:'0909999888'},key);
      assert.equal(changed.status,409);
      assert.equal((await changed.json()).code,'IDEMPOTENCY_CONFLICT');
    });

    await t.test('table availability has a bounded request rate', async () => {
      const query='tables?date=2099-07-01&time=19:00';
      let limited;
      for (let i=0;i<130;i++) {
        const response=await fetch(base+query);
        if (response.status===429) { limited=response; break; }
        assert.equal(response.status,200);
      }
      assert.ok(limited,'the availability budget should reject requests after its limit');
      assert.equal(limited.headers.get('retry-after'),'60');
      assert.equal((await limited.json()).code,'RATE_LIMITED');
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
