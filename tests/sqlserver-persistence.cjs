const test = require('node:test');
const assert = require('node:assert/strict');
const {spawn,spawnSync} = require('node:child_process');
const {once} = require('node:events');
const {createInterface} = require('node:readline');
const {resolve,join} = require('node:path');
const {mkdtempSync,writeFileSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {randomInt, randomUUID, pbkdf2Sync} = require('node:crypto');
const backup = require('../tools/local-data-backup.js');

const enabled = Boolean(process.env.ANYEN_DB_URL && process.env.ANYEN_DB_USER && process.env.ANYEN_DB_PASSWORD);
test('SQL Server bookings survive backend restart and serialize concurrent requests',
  {skip: !enabled}, async t => {
    const root = resolve(__dirname, '..');
    const jar = process.env.ANYEN_TEST_JAR || resolve(root, 'backend/target/reservation-server-0.1.0.jar');
    const java = process.env.JAVA_HOME
      ? resolve(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
      : 'java';
    const key = process.env.ANYEN_STAFF_KEY || randomUUID();
    const email = 'staff-' + randomUUID() + '@test.invalid';
    const password = randomUUID() + 'Aa9!';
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
    const todayResponse=await fetch(firstBase+'tables/today');
    assert.equal(todayResponse.status,200);
    const todayBoard=await todayResponse.json();
    assert.match(todayBoard.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Array.isArray(todayBoard.tables));
    assert.ok(todayBoard.tables.every(table =>
      !Object.hasOwn(table,'phone') && !Object.hasOwn(table,'receipt') &&
      !Object.hasOwn(table,'name') && !Object.hasOwn(table,'email')));

    const memberEmail='member-'+randomUUID()+'@test.invalid';
    const memberPassword=randomUUID()+'Aa9!';
    const memberPhone='09'+String(randomInt(10000000,99999999));
    const memberRegister=await fetch(firstBase+'members/register',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
      body:JSON.stringify({name:'SQL integration member',phone:memberPhone,
        email:memberEmail,password:memberPassword})
    });
    assert.equal(memberRegister.status,201);
    const registered=await memberRegister.json();
    assert.equal(registered.member.email,memberEmail);
    assert.equal(registered.member.points,50);
    assert.ok(Array.isArray(registered.member.vouchers));
    assert.equal(Object.hasOwn(registered.member,'phone'),false);
    const memberToken=registered.token;
    const memberHeaders={Authorization:'Bearer '+memberToken};
    assert.equal((await fetch(firstBase+'members/me',{headers:memberHeaders})).status,200);
    assert.equal((await fetch(firstBase+'members/register',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
      body:JSON.stringify({name:'Duplicate member',phone:'0909999888',
        email:memberEmail,password:memberPassword})
    })).status,409);
    const memberLogin=await fetch(firstBase+'members/login',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
      body:JSON.stringify({email:memberEmail,password:memberPassword})
    });
    assert.equal(memberLogin.status,200);
    const memberLoginBody=await memberLogin.json();
    assert.equal(memberLoginBody.member.email,memberEmail);
    assert.notEqual(memberLoginBody.token,memberToken);
    assert.equal((await fetch(firstBase+'members/login',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
      body:JSON.stringify({email:memberEmail,password:'invalid password'})
    })).status,401);
    assert.equal((await fetch(firstBase+'members/logout',{
      method:'POST',
      headers:{...{Authorization:'Bearer '+memberLoginBody.token},'X-AnYen-Request':'1'}
    })).status,200);
    assert.equal((await fetch(firstBase+'members/me',{
      headers:{Authorization:'Bearer '+memberLoginBody.token}
    })).status,401);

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
    const staffRequest=(path,body)=>fetch(firstBase+path,{
      method:'POST',
      headers:{...staffHeaders,'X-AnYen-Request':'1','Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    const exchange=await staffRequest(`staff/customers/${registered.member.id}/exchange`,{
      voucherCode:'ANYEN10'
    });
    assert.equal(exchange.status,201);
    assert.equal((await (await fetch(firstBase+'members/me',{headers:memberHeaders})).json()).points,0);
    assert.equal((await fetch(firstBase+'staff/menu',{headers:staffHeaders})).status,200);
    const dashboardResponse=await fetch(firstBase+'staff/dashboard',{headers:staffHeaders});
    assert.equal(dashboardResponse.status,200);
    assert.ok(Object.hasOwn(await dashboardResponse.json(),'todayRevenue'));
    const offersResponse=await fetch(firstBase+'staff/vouchers',{headers:staffHeaders});
    assert.equal(offersResponse.status,200);
    const employeeEmail='employee-'+randomUUID()+'@test.invalid';
    const employeePassword=randomUUID()+'Aa9!';
    const employeeResponse=await staffRequest('staff/employees',{
      name:'Integration cashier',email:employeeEmail,password:employeePassword,
      role:'Nhân viên',phone:'0901234567',jobTitle:'Thu ngân'
    });
    assert.equal(employeeResponse.status,201);
    assert.equal((await fetch(firstBase+'staff/employees',{headers:staffHeaders})).status,200);
    const employeeLogin=await fetch(firstBase+'staff/login',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({email:employeeEmail,password:employeePassword})
    });
    assert.equal(employeeLogin.status,200);
    const cashierToken=(await employeeLogin.json()).token;
    assert.equal((await fetch(firstBase+'staff/employees',{
      headers:{Authorization:'Bearer '+cashierToken}
    })).status,403);
    assert.equal((await fetch(firstBase+'staff/reservations',{headers:staffHeaders})).status,200);
    const date = new Date(Date.now() + randomInt(1000, 10000) * 86400000).toISOString().slice(0, 10);
    const time = '18:' + String(randomInt(0, 60)).padStart(2, '0');
    const request = {
      date,
      time,
      name: 'SQL restart test',
      phone: '0901111222',
      guests: 4,
      table: 'B04'
    };
    const post = (body=request, idempotencyKey=randomUUID()) => fetch(firstBase + 'reservations', {
      method: 'POST',
      headers: {'X-AnYen-Request': '1','Content-Type':'application/json','Idempotency-Key':idempotencyKey},
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    const zeroInvoiceResponse=await post({
      ...request,
      date:new Date(Date.now()+randomInt(20,28)*86400000).toISOString().slice(0,10),
      time:'21:15',
      table:'B02',
      guests:2,
      name:'Zero amount integration',
      phone:'09'+String(randomInt(10000000,99999999))
    });
    assert.equal(zeroInvoiceResponse.status,201);
    const zeroInvoice=await zeroInvoiceResponse.json();
    const cashierOrders=await fetch(firstBase+'staff/orders',{headers:staffHeaders});
    assert.equal(cashierOrders.status,200);
    const zeroOrder=(await cashierOrders.json()).find(order=>order.bookingCode===zeroInvoice.receipt);
    assert.ok(zeroOrder);
    assert.equal((await staffRequest(`staff/orders/${zeroOrder.id}/status`,{status:'Đã xác nhận'})).status,200);
    assert.equal((await staffRequest(`staff/orders/${zeroOrder.id}/status`,{status:'Đang phục vụ'})).status,200);
    const zeroPayment=await staffRequest(`staff/orders/${zeroOrder.id}/pay`,{paymentMethod:'Tiền mặt'});
    assert.equal(zeroPayment.status,200);
    const paidZeroOrder=await zeroPayment.json();
    assert.equal(Number(paidZeroOrder.total),0);
    assert.equal(paidZeroOrder.pointsAwarded,0);
    const attempts = await Promise.all([post(), post()]);
    assert.deepEqual(attempts.map(response => response.status).sort(), [201, 409]);
    const created = await attempts.find(response => response.status === 201).json();
    const idempotencyKey=randomUUID();
    const idempotentRequest={...request,table:'B03',time:'20:00'};
    const replays=await Promise.all([
      post(idempotentRequest,idempotencyKey),
      post(idempotentRequest,idempotencyKey)
    ]);
    assert.deepEqual(replays.map(response => response.status),[201,201]);
    const replayRows=await Promise.all(replays.map(response=>response.json()));
    assert.equal(replayRows[0].receipt,replayRows[1].receipt);
    assert.equal((await post({...idempotentRequest,phone:'0909999888'},idempotencyKey)).status,409);

    await stopServer();
    const secondBase = await startServer();
    assert.equal((await fetch(secondBase+'ready')).status,200);
    assert.equal((await fetch(secondBase+'staff/reservations',{headers:staffHeaders})).status,200);
    const restoredMember=await fetch(secondBase+'members/me',{headers:memberHeaders});
    assert.equal(restoredMember.status,200);
    assert.equal((await restoredMember.json()).email,memberEmail);
    assert.equal((await fetch(secondBase+'members/logout',{
      method:'POST',headers:{...memberHeaders,'X-AnYen-Request':'1'}
    })).status,200);
    assert.equal((await fetch(secondBase+'members/me',{headers:memberHeaders})).status,401);
    const receipt = await fetch(secondBase + 'reservations/lookup', {
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
      body:JSON.stringify({receipt:created.receipt,phone:'0901111222'}),
      signal:AbortSignal.timeout(10000)
    });
    assert.equal(receipt.status,200);
    assert.equal((await receipt.json()).receipt,created.receipt);
    const cancellation=await fetch(secondBase+'reservations/'+created.receipt+'/cancel',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
      body:JSON.stringify({phone:'0901111222'}),
      signal:AbortSignal.timeout(10000)
    });
    assert.equal(cancellation.status,200);
    await stopServer();
    const thirdBase=await startServer();
    const cancelled=await fetch(thirdBase+'reservations/lookup',{
      method:'POST',
      headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
      body:JSON.stringify({receipt:created.receipt,phone:'0901111222'}),
      signal:AbortSignal.timeout(10000)
    });
    assert.equal(cancelled.status,200);
    assert.equal((await cancelled.json()).status,'cancelled');
    assert.equal((await fetch(thirdBase+'tables?date='+date+'&time='+time,
      {signal: AbortSignal.timeout(10000)})).status, 200);
    assert.equal((await fetch(thirdBase+'staff/logout',{
      method:'POST',headers:{...staffHeaders,'X-AnYen-Request':'1'}
    })).status,200);
    assert.equal((await fetch(thirdBase+'staff/reservations',{headers:staffHeaders})).status,401);

    const importPassphrase='SQL integration backup passphrase';
    const importedMemberPassword='Imported-member-password-123!';
    const importDirectory=mkdtempSync(join(tmpdir(),'anyen-import-test-'));
    try {
      const makeSnapshot=(suffix,price=12500)=>{
        const snapshot=Object.fromEntries(backup.TABLES.map(table=>[table,[]]));
        const id=73001;
        const salt=Buffer.alloc(16,0x5a);
        const passwordHash=pbkdf2Sync(importedMemberPassword,salt,600000,32,'sha256').toString('hex');
        const zoneName='Import zone '+suffix;
        const categoryName='Import category '+suffix;
        snapshot.VAI_TRO.push({id,ten_vai_tro:'Khách hàng'});
        snapshot.TAI_KHOAN.push({
          id,vai_tro_id:id,email:'import-'+suffix+'@test.invalid',
          mat_khau_ma_hoa:`pbkdf2-sha256$600000$${salt.toString('hex')}$${passwordHash}`,
          dang_hoat_dong:true
        });
        snapshot.KHACH_HANG.push({
          id,tai_khoan_id:id,ho_ten:'Import member '+suffix,so_dien_thoai:'0901234567',diem_tich_luy:20
        });
        snapshot.KHU_VUC.push({id,ten_khu_vuc:zoneName,mo_ta:'Import integration fixture',con_phuc_vu:true});
        snapshot.BAN.push({id,khu_vuc_id:id,so_ban:'I'+suffix.slice(0,12),suc_chua:2,trang_thai:'Trống'});
        snapshot.DANH_MUC.push({id,ten_danh_muc:categoryName});
        snapshot.MON_AN.push({
          id,danh_muc_id:id,ten_mon:'Import dish '+suffix,gia:price,
          hinh_anh:'',mo_ta:'Import integration fixture',con_phuc_vu:true
        });
        return snapshot;
      };
      const writeBackup=async(name,snapshot)=>{
        const file=join(importDirectory,name+'.json');
        const envelope=await backup.encryptBackup(snapshot,importPassphrase);
        writeFileSync(file,JSON.stringify(envelope));
        return file;
      };
      const runImport=(file,mode)=>spawnSync(java,[
        '-cp',jar,'vn.anyen.tools.LocalDataImportCli',file,mode
      ],{
        env:{...process.env,ANYEN_IMPORT_PASSPHRASE:importPassphrase},
        encoding:'utf8',
        timeout:60000
      });
      const validSuffix=randomUUID();
      const validFile=await writeBackup('valid',makeSnapshot(validSuffix));
      const dryRun=runImport(validFile,'--dry-run');
      assert.equal(dryRun.status,0,dryRun.stderr);
      assert.equal(JSON.parse(dryRun.stdout).ready,true);
      const imported=runImport(validFile,'--commit');
      assert.equal(imported.status,0,imported.stderr);
      assert.equal(JSON.parse(imported.stdout).committed,true);
      const importedLogin=await fetch(thirdBase+'members/login',{
        method:'POST',
        headers:{'X-AnYen-Request':'1','Content-Type':'application/json'},
        body:JSON.stringify({
          email:'import-'+validSuffix+'@test.invalid',
          password:importedMemberPassword
        })
      });
      assert.equal(importedLogin.status,200);
      assert.equal((await importedLogin.json()).member.points,20);
      const duplicate=runImport(validFile,'--dry-run');
      assert.equal(duplicate.status,1);
      assert.match(duplicate.stdout,/TAI_KHOAN\.email/);

      const rollbackSuffix = randomUUID();
      const rollbackSnapshot = makeSnapshot(rollbackSuffix, 12500);
      rollbackSnapshot.MON_AN.push({
        id: 73002,
        danh_muc_id: 73001,
        ten_mon: 'Overflow dish ' + rollbackSuffix,
        gia: 1e30,
        hinh_anh: '',
        mo_ta: 'Triggers mid-transaction rollback',
        con_phuc_vu: true
      });
      const rollbackFile = await writeBackup('rollback', rollbackSnapshot);
      const rejected = runImport(rollbackFile, '--commit');
      assert.equal(rejected.status, 1);

      const leakedLogin = await fetch(thirdBase + 'members/login', {
        method: 'POST',
        headers: { 'X-AnYen-Request': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'import-' + rollbackSuffix + '@test.invalid',
          password: importedMemberPassword
        })
      });
      assert.equal(leakedLogin.status, 401);

      const afterRollback = runImport(rollbackFile, '--dry-run');
      assert.equal(afterRollback.status, 0, afterRollback.stderr);
      assert.equal(JSON.parse(afterRollback.stdout).ready, true);
    } finally {
      rmSync(importDirectory,{recursive:true,force:true});
    }
  });