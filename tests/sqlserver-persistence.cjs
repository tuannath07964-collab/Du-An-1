const test = require('node:test');
const assert = require('node:assert/strict');
const {spawn,spawnSync} = require('node:child_process');
const {once} = require('node:events');
const {createInterface} = require('node:readline');
const {resolve} = require('node:path');
const {randomInt, randomUUID} = require('node:crypto');

const enabled = Boolean(process.env.ANYEN_DB_URL && process.env.ANYEN_DB_USER && process.env.ANYEN_DB_PASSWORD);
test('SQL Server bookings survive backend restart and serialize concurrent requests',
  {skip: !enabled}, async t => {
    const root = resolve(__dirname, '..');
    const jar = process.env.ANYEN_TEST_JAR || resolve(root, 'backend/target/reservation-server-0.1.0.jar');
    const java = process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, 'bin/java.exe') : 'java';
    const key = process.env.ANYEN_STAFF_KEY || randomUUID();
    const email = 'staff-' + randomUUID() + '@test.invalid';
    const password = randomUUID() + 'Aa9!';
    const provision = spawnSync(java, ['-cp', jar, 'vn.anyen.security.StaffAccountProvisioner'], {
      env: {
        ...process.env,
        ANYEN_STAFF_EMAIL: email,
        ANYEN_STAFF_NAME: 'SQL integration staff',
        ANYEN_STAFF_PASSWORD: password,
        ANYEN_STAFF_ROLE: 'Quản lý'
      },
      encoding: 'utf8',
      timeout: 30000
    });
    assert.equal(provision.status, 0, (provision.stderr || '') + (provision.stdout || ''));
    let child;

    async function startServer() {
      child = spawn(java, ['-jar', jar, '0'], {
        env: {...process.env, ANYEN_STAFF_KEY: key, ANYEN_REQUIRE_DATABASE: 'true'},
        stdio: ['ignore', 'pipe', 'inherit']
      });
      const lines = createInterface({input: child.stdout});
      let timer;
      try {
        const [line] = await Promise.race([
          once(lines, 'line'),
          once(child, 'exit').then(() => { throw new Error('SQL-backed server exited before startup.'); }),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('SQL-backed server startup timed out.')), 20000);
          })
        ]);
        const port = Number(line.split(':').pop());
        assert.ok(port > 0);
        return 'http://127.0.0.1:' + port + '/api/';
      } finally {
        clearTimeout(timer);
        lines.close();
      }
    }

    async function stopServer() {
      if (!child || child.exitCode !== null || child.signalCode !== null) return;
      const waitForExit = timeout => new Promise(resolve => {
        if (child.exitCode !== null || child.signalCode !== null) return resolve(true);
        const timer = setTimeout(() => {
          child.removeListener('exit', onExit);
          resolve(false);
        }, timeout);
        function onExit() {
          clearTimeout(timer);
          resolve(true);
        }
        child.once('exit', onExit);
      });
      child.kill();
      if (await waitForExit(3000)) return;
      child.kill('SIGKILL');
      if (!await waitForExit(5000)) {
        throw new Error('Backend did not stop after forced termination.');
      }
    }

    t.after(async () => stopServer());

    const firstBase = await startServer();
    assert.equal((await fetch(firstBase+'ready')).status,200);
    const login = await fetch(firstBase+'staff/login',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({email,password})
    });
    assert.equal(login.status,200);
    const staffToken=(await login.json()).token;
    assert.equal((await fetch(firstBase+'staff/login',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({email,password:'incorrect password'})
    })).status,401);
    const staffHeaders={Authorization:'Bearer '+staffToken};
    assert.equal((await fetch(firstBase+'staff/reservations',{headers:staffHeaders})).status,200);
    const date = new Date(Date.now() + randomInt(1000, 10000) * 86400000).toISOString().slice(0, 10);
    const time = '18:' + String(randomInt(0, 60)).padStart(2, '0');
    const form = {
      date,
      time,
      name: 'SQL restart test',
      phone: '0901111222',
      guests: '4',
      table: 'B04'
    };
    const post = (body=form, idempotencyKey) => fetch(firstBase + 'reservations', {
      method: 'POST',
      headers: {'X-AnYen-Request': '1', ...(idempotencyKey ? {'Idempotency-Key':idempotencyKey} : {})},
      body: new URLSearchParams(body),
      signal: AbortSignal.timeout(15000)
    });
    const attempts = await Promise.all([post(), post()]);
    assert.deepEqual(attempts.map(response => response.status).sort(), [201, 409]);
    const created = await attempts.find(response => response.status === 201).json();
    const idempotencyKey=randomUUID();
    const idempotentForm={...form,table:'B03',time:'20:00'};
    const replays=await Promise.all([
      post(idempotentForm,idempotencyKey),
      post(idempotentForm,idempotencyKey)
    ]);
    assert.deepEqual(replays.map(response => response.status),[201,201]);
    const replayRows=await Promise.all(replays.map(response=>response.json()));
    assert.equal(replayRows[0].receipt,replayRows[1].receipt);
    assert.equal((await post({...idempotentForm,phone:'0909999888'},idempotencyKey)).status,409);

    await stopServer();
    const secondBase = await startServer();
    assert.equal((await fetch(secondBase+'ready')).status,200);
    assert.equal((await fetch(secondBase+'staff/reservations',{headers:staffHeaders})).status,200);
    const receipt = await fetch(secondBase + 'receipts/' + created.receipt, {signal: AbortSignal.timeout(10000)});
    assert.equal(receipt.status, 200);
    assert.equal((await receipt.json()).receipt, created.receipt);
    assert.equal((await fetch(secondBase + 'tables?date=' + date + '&time=' + time,
      {signal: AbortSignal.timeout(10000)})).status, 200);
    assert.equal((await fetch(secondBase+'staff/logout',{
      method:'POST',headers:{...staffHeaders,'X-AnYen-Request':'1'}
    })).status,200);
    assert.equal((await fetch(secondBase+'staff/reservations',{headers:staffHeaders})).status,401);
  });
