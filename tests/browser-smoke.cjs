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
test('four public entry points, SQL-backed admin gate and local media on file and HTTP', {timeout:180000}, async t => {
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
    async function evaluate(expression, target = sessionId) {
      const {result,exceptionDetails} = await client.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},target);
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
        await t.test(new URL(base).protocol + ' ' + page, async pageTest => {
          const url = base + page;
          await send('Page.navigate',{url});
          const dataLayerReady = page === 'dat-ban.html' || page === 'index.html'
            ? '!!window.BookingApi && !window.AnyenDB'
            : page === 'login.html' ? '!!window.AnYenMemberApi && !window.AnyenDB'
              : '!!window.AnYenStaffApi && !window.AnyenDB';
          await until(() => evaluate('location.href === ' + JSON.stringify(url) +
            ' && document.readyState === "complete" && (' + dataLayerReady + ')' +
            (page === 'admin.html'
              ? ' && !document.getElementById("admin-auth-gate").classList.contains("hidden")'
              : '')),page);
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
            if (base.startsWith('http:')) {
              const hiddenFrames = await evaluate(`(async () => {
                const originalFrame = AnyenVisualizer.frame;
                let frames = 0;
                AnyenVisualizer.frame = (...args) => {
                  frames++;
                  return originalFrame(...args);
                };
                const dock = document.getElementById('muFab');
                dock.click();
                try {
                  for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
                  return frames;
                } finally {
                  AnyenVisualizer.frame = originalFrame;
                  dock.click();
                }
              })()`);
              assert.equal(hiddenFrames, 0, 'hidden player should stop drawing the spectrum');
              await evaluate(`(async () => {
                window.playbackAudio = smokeAudio;
                const response = await fetch(playbackAudio.currentSrc);
                const files = new DataTransfer();
                files.items.add(new File([await response.blob()], 'playlist-end.mp3', {type:'audio/mpeg'}));
                const input = document.getElementById('muFile');
                input.files = files.files;
                input.dispatchEvent(new Event('change'));
              })()`);
              await until(() => evaluate("!!document.querySelector('#muList .x')"), 'custom track');
              await evaluate("document.querySelector('#muList li:last-child').click()");
              await until(() => evaluate('playbackAudio.currentSrc.startsWith("blob:") && !playbackAudio.paused && playbackAudio.duration > 0'), 'last track playback');
              await evaluate('playbackAudio.currentTime = playbackAudio.duration - 0.1');
              await until(() => evaluate("playbackAudio.paused && document.querySelector('#muList li').getAttribute('aria-selected') === 'true'"), 'playlist stopped at the first track');
              await pageTest.test('two tabs update custom songs without interrupting the selected track', async () => {
                const peer = await client.send('Target.createTarget', {url:'about:blank'});
                try {
                  const {sessionId:peerSession} = await client.send('Target.attachToTarget', {targetId:peer.targetId, flatten:true});
                  const inPeer = expression => evaluate(expression, peerSession);
                  await client.send('Page.enable', {}, peerSession);
                  await client.send('Runtime.enable', {}, peerSession);
                  await client.send('Page.addScriptToEvaluateOnNewDocument', {
                    source:'window.Audio = class extends Audio { constructor(...args) { super(...args); window.peerAudio ??= this; } }'
                  }, peerSession);
                  await client.send('Page.navigate', {url:base + 'login.html'}, peerSession);
                  await until(() => inPeer("!!document.querySelector('#muList .x')"), 'saved song in peer tab');
                  await inPeer("document.querySelector('#muList li:has(.x)').click()");
                  await until(() => inPeer('peerAudio.currentSrc.startsWith("blob:") && !peerAudio.paused && peerAudio.duration > 5'), 'peer song playback');
                  await inPeer('peerAudio.pause(); peerAudio.currentTime = 4; window.selectedSource = peerAudio.currentSrc');
                  const importSong = `(async () => {
                    const response = await fetch('music/phong-thanh-van-mai-huong.mp3');
                    const files = new DataTransfer();
                    files.items.add(new File([await response.blob()], 'cross-tab.mp3', {type:'audio/mpeg'}));
                    const input = document.getElementById('muFile');
                    input.files = files.files;
                    input.dispatchEvent(new Event('change'));
                  })()`;
                  await evaluate(importSong);
                  await until(() => inPeer("document.querySelectorAll('#muList .x').length === 2"), 'new song from the other tab');
                  assert.ok(await inPeer('peerAudio.currentSrc === selectedSource && peerAudio.paused && Math.abs(peerAudio.currentTime - 4) < 0.1'));
                  await inPeer("document.querySelector('#muList li:last-child .x').click()");
                  await until(() => evaluate("document.querySelectorAll('#muList .x').length === 1"), 'deletion from the other tab');
                  await evaluate("document.getElementById('muClear').click()");
                  await until(() => inPeer("!document.querySelector('#muList .x') && peerAudio.currentSrc.startsWith('http')"), 'bundled fallback after current song removal');

                  await client.send('Page.addScriptToEvaluateOnNewDocument', {
                    source:"Object.defineProperty(window, 'indexedDB', { value: undefined })"
                  }, peerSession);
                  await client.send('Page.navigate', {url:base + 'dat-ban.html'}, peerSession);
                  await until(() => inPeer("!window.indexedDB && !!document.querySelector('#muList li')"), 'bundled library without IndexedDB');
                  await inPeer("if (peerAudio.paused) document.getElementById('muPlay').click()");
                  await until(() => inPeer('!peerAudio.paused && peerAudio.currentTime > 0'), 'bundled playback without IndexedDB');
                  await inPeer(importSong);
                  await until(() => inPeer("!!document.querySelector('#muList .x')"), 'local song without IndexedDB');
                  await inPeer("document.querySelector('#muList li:has(.x)').click()");
                  await until(() => inPeer('peerAudio.currentSrc.startsWith("blob:") && !peerAudio.paused'), 'in-memory playback without IndexedDB');
                  assert.equal(await evaluate("document.querySelectorAll('#muList .x').length"), 0);
                } finally {
                  await client.send('Target.closeTarget', {targetId:peer.targetId});
                }
              });
            }
          }
          if (page === 'dat-ban.html') {
            assert.ok(await evaluate(`(async () => {
              if (!window.BookingApi || window.AnyenDB || window.BookingReceipt) return false;
              const date = document.getElementById('res-date');
              const time = document.getElementById('res-time');
              date.value = '';
              date.dispatchEvent(new Event('change'));
              if (date.validity.valid) return false;
              time.selectedIndex = -1;
              date.value = '2099-07-15';
              date.dispatchEvent(new Event('change'));
              await new Promise(resolve => setTimeout(resolve, 100));
              return date.validity.valid && !!time.value &&
                !!document.querySelector('#reservation-form') &&
                !document.querySelector('[data-dish],[data-voucher]');
            })()`));
          }
          if (page === 'login.html') {
            assert.equal(await evaluate('typeof copyRegisteredSql'), 'undefined');
            assert.ok(await evaluate('!!document.getElementById("login-form") && !document.getElementById("registered-accounts-section")'));
          }
          if (page === 'admin.html') {
            assert.ok(await evaluate(`(async () => {
              return !!window.AnYenStaffApi && !window.AnyenDB &&
                !!document.getElementById('gate-login-form') &&
                !document.getElementById('admin-auth-gate').classList.contains('hidden') &&
                document.getElementById('admin-workspace').classList.contains('hidden');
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
