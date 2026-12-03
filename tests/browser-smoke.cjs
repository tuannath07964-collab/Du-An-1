'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const browserPath = process.env.ANYEN_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

function serveFile(request, response) {
  const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const file = path.resolve(root, '.' + name);
  if (!file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry:false})?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  const types = {'.js':'text/javascript', '.html':'text/html;charset=utf-8', '.css':'text/css',
    '.json':'application/json', '.mp3':'audio/mpeg', '.glb':'model/gltf-binary'};
  response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
}

async function until(check, description) {
  const end = Date.now() + 30000;
  do {
    if (await check()) return;
    await delay(150);
  } while (Date.now() < end);
  throw Error('Timed out waiting for ' + description);
}

async function connect(profile) {
  const endpoint = path.join(profile, 'DevToolsActivePort');
  await until(() => fs.existsSync(endpoint), 'the browser debugging endpoint');
  const [port, route] = fs.readFileSync(endpoint,'utf8').trim().split(/\r?\n/);
  const socket = new WebSocket('ws://127.0.0.1:' + port + route);
  await once(socket, 'open', {signal:AbortSignal.timeout(10000)});
  const pending = new Map();
  const exceptions = [];
  let sequence = 0;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text);
    pending.get(message.id)?.(message);
  });
  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => {pending.delete(id); reject(Error(method + ' timed out'));},15000);
      pending.set(id, reply => {
        clearTimeout(timer);
        pending.delete(id);
        if (reply.error) reject(Error(reply.error.message));
        else resolve(reply.result);
      });
      socket.send(JSON.stringify({id, method, params, sessionId}));
    });
  }
  return {socket, send, exceptions};
}

// Set ANYEN_BROWSER to an installed Chromium-based executable on other platforms.
test('four public entry points, admin workspace and local media on file and HTTP', {timeout:180000}, async t => {
  assert.ok(fs.existsSync(browserPath), 'Set ANYEN_BROWSER to an installed browser executable');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'anyen-ui-test-'));
  const server = http.createServer(serveFile);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const browser = spawn(browserPath, ['--headless=new','--disable-extensions','--no-first-run',
    '--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required',
    '--remote-debugging-port=0','--user-data-dir=' + profile,'about:blank'], {stdio:'ignore'});
  const closed = once(browser,'exit');
  let client;
  try {
    client = await connect(profile);
    const {targetId} = await client.send('Target.createTarget',{url:'about:blank'});
    const {sessionId} = await client.send('Target.attachToTarget',{targetId,flatten:true});
    const send = (method,params) => client.send(method,params,sessionId);
    async function evaluate(expression) {
      const {result,exceptionDetails} = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description || expression);
      return result.value;
    }
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await send('Page.addScriptToEvaluateOnNewDocument',{
      source:'window.Audio = class extends Audio { constructor(...args) { super(...args); window.smokeAudio = this; } }'
    });
    for (const base of [pathToFileURL(root+path.sep).href,'http://127.0.0.1:'+server.address().port+'/']) {
      for (const page of ['index.html','dat-ban.html','login.html','admin.html']) {
        await t.test(new URL(base).protocol + ' ' + page, async () => {
          const url = base + page;
          await send('Page.navigate',{url});
          await until(() => evaluate('location.href === ' + JSON.stringify(url) +
            ' && document.readyState === "complete" && !!window.AnyenDB'),page);
          assert.ok(await evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'));
          if (page === 'index.html') {
            await evaluate('document.getElementById("skip")?.click()');
            for (const id of ['dragonMascot','restaurantModel']) {
              const element = 'document.getElementById(' + JSON.stringify(id) + ')';
              await evaluate(element+'.scrollIntoView()');
              await until(() => evaluate(element+'.loaded'),id);
            }
            assert.ok((await evaluate('dragonMascot.availableAnimations')).includes('AnYen_Life'));
            await evaluate('document.getElementById("muFab").click(); if(smokeAudio.paused) document.getElementById("muPlay").click()');
            await until(() => evaluate('!smokeAudio.paused && smokeAudio.currentTime > 0'),'playing audio');
          }
          if (page === 'dat-ban.html') {
            assert.ok(await evaluate(`(async () => {
              const add = document.querySelector('[data-dish][data-delta="1"]');
              if (!add) return false;
              add.click();
              if (document.getElementById('clear-cart').disabled) return false;
              document.getElementById('clear-cart').click();
              const phone = '0901111222';
              const result = await AnyenDB.withWriteLock(() => AnyenDB.createReservation({
                ngay_dat:'2099-07-15',gio_den:'18:00',so_nguoi:2,so_dien_thoai:phone
              }));
              if (!result.ok) return false;
              switchSubTab('mine');
              const code = result.hoaDon.ma_dat_ban;
              document.getElementById('lookup-code-input').value = code.toLowerCase().replaceAll('-','');
              document.getElementById('lookup-phone-input').value = phone;
              document.querySelector('.booking-lookup').requestSubmit();
              const found = Boolean(document.getElementById('receipt-'+code)) && location.hash === '#mine';
              switchSubTab('reserve');
              return found && location.hash !== '#mine';
            })()`));
          }
          if (page === 'login.html') {
            assert.equal(await evaluate('typeof copyRegisteredSql'), 'undefined');
            assert.ok(await evaluate('!!document.getElementById("login-form") && !document.getElementById("registered-accounts-section")'));
          }
          if (page === 'admin.html') {
            assert.ok(await evaluate(`(async () => {
              const admin = AnyenDB.getDB().TAI_KHOAN.find(account => account.id === 1);
              const login = await AnyenDB.login(admin.email,admin.mat_khau_ma_hoa);
              if (!login.ok) return false;
              bootWorkspace();
              if (document.getElementById('admin-workspace').classList.contains('hidden')) return false;
              switchWorkspaceView('orders');
              document.querySelector('[data-order-filter="TODAY"]').click();
              document.querySelector('[data-order-filter="ALL"]').click();
              document.querySelector('[data-order-id]:not([data-status])').click();
              if (document.getElementById('invoice-drawer').classList.contains('hidden')) return false;
              closeInvoiceDrawer();
              const views = ['dashboard','orders','customers','catalog','staff','map','advanced'];
              return views.every(view => {
                switchWorkspaceView(view);
                return !document.getElementById('view-'+view).classList.contains('hidden');
              });
            })()`));
          }
        });
      }
    }
    assert.deepEqual(client.exceptions,[]);
  } finally {
    if (client) {
      await client.send('Browser.close').catch(() => {});
      client.socket.close();
    }
    if (browser.exitCode === null && browser.signalCode === null) browser.kill();
    await closed;
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});
  }
});
