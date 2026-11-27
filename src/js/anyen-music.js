/* ==========================================================================
   AN YÊN — CROSS-PAGE MUSIC WIDGET (dat-ban.html, login.html, sync state)
   Syncs playback state (track index, currentTime, playing) via localStorage
   so music continues smoothly across page navigation.
   ========================================================================== */
(function () {
  'use strict';
  if (document.getElementById('music')) return; // index.html already mounts its own player

  const markup = `
    <button class="mu-fab" id="muFab" type="button" aria-label="Mở / đóng trình phát nhạc" title="Nhạc nền An Yên">
      <svg class="ic-note" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55C7.79 13 6 14.79 6 17s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>
      <svg class="ic-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 7 17 17M17 7 7 17"/></svg>
    </button>
    <aside class="mu-dock ready" id="music" aria-label="Trình phát nhạc">
      <div class="mu-glass" aria-hidden="true"></div>
      <div class="mu-inner">
        <div class="mu-now" id="muNow" aria-hidden="true">
          <img class="mu-cover" id="muCover" alt="" width="56" height="56">
          <div class="mu-nt" id="muNowText"><b id="muNowTitle"></b><span id="muNowSub"></span></div>
        </div>
        <section class="mu-pl" id="muPanel" aria-label="Danh sách phát" aria-hidden="true">
          <div class="mu-plhead">
            <b>Danh sách phát <span id="muCount">0</span></b>
            <span class="mu-plact">
              <button class="mu-link" id="muClear" type="button">Xóa thêm</button>
              <label class="mu-btn mu-add" id="muAdd" tabindex="0" role="button"><span>+ Thêm nhạc</span><input type="file" id="muFile" accept="audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.opus,.weba" multiple hidden></label>
            </span>
          </div>
          <ul class="mu-list" id="muList" aria-label="Danh sách bài hát"></ul>
          <div class="mu-drop"><b>Kéo thả bài hát vào đây</b><span>mp3, m4a, wav, flac, ogg… · đồng bộ trên trình duyệt</span></div>
        </section>
        <div class="mu-bar" id="muBar" role="group" aria-label="Điều khiển nhạc">
          <div class="mu-transport">
            <button class="mu-btn" id="muPrev" type="button" aria-label="Bài trước"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM19 5v14L9 12z"/></svg></button>
            <button class="mu-btn mu-play" id="muPlay" type="button" aria-label="Phát"><svg class="ic-play" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg><svg class="ic-pause" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button>
            <button class="mu-btn" id="muNext" type="button" aria-label="Bài sau"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM5 5v14l10-7z"/></svg></button>
          </div>
          <div class="mu-seek"><span id="muCur">0:00</span><input type="range" id="muSeek" min="0" max="1000" value="0" aria-label="Tua bài hát"><span id="muDur">0:00</span></div>
          <div class="mu-opts">
            <button class="mu-btn mu-sm" id="muShuf" type="button" aria-label="Trộn bài" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg></button>
            <button class="mu-btn mu-sm" id="muRep" type="button" aria-label="Lặp lại: tắt" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3"/></svg><i class="mu-one">1</i></button>
          </div>
          <div class="mu-vol">
            <button class="mu-btn mu-sm" id="muMute" type="button" aria-label="Tắt tiếng" aria-pressed="false" data-level="2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor"/><path class="w1" d="M15.5 8.5a5 5 0 0 1 0 7"/><path class="w2" d="M19 5a10 10 0 0 1 0 14"/><path class="wx" d="M23 9l-6 6M17 9l6 6"/></svg></button>
            <input type="range" id="muVol" min="0" max="100" value="80" aria-label="Âm lượng">
          </div>
          <button class="mu-btn mu-sm mu-plbtn" id="muPlBtn" type="button" aria-label="Danh sách phát" aria-expanded="false" aria-controls="muPanel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h12M4 12h12M4 18h8M18 15v6M15 18h6"/></svg><i class="mu-badge" id="muBadge">0</i></button>
        </div>
      </div>
      <div class="mu-toast" id="muToast" role="status" aria-live="polite"></div>
    </aside>
  `;
  document.body.insertAdjacentHTML('beforeend', markup);

  const root = document.getElementById('music');
  const fab = document.getElementById('muFab');
  const $ = s => root.querySelector(s);
  const curEl = $('#muCur'), durEl = $('#muDur'), seek = $('#muSeek'), vol = $('#muVol'),
    list = $('#muList'), fileIn = $('#muFile'), toast = $('#muToast'), countEl = $('#muCount'),
    badge = $('#muBadge'), panel = $('#muPanel'), plBtn = $('#muPlBtn'), clearBtn = $('#muClear'),
    now = $('#muNow'), coverEl = $('#muCover'), nowTitle = $('#muNowTitle'), nowSub = $('#muNowSub'),
    bPlay = $('#muPlay'), bPrev = $('#muPrev'), bNext = $('#muNext'), bShuf = $('#muShuf'),
    bRep = $('#muRep'), bMute = $('#muMute');

  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const fmt = s => { s = isFinite(s) ? Math.max(0, s) : 0; const m = Math.floor(s / 60), x = Math.floor(s % 60); return m + ':' + (x < 10 ? '0' : '') + x; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let tracks = [], cur = -1, playing = false,
    shuffle = !!LS.get('anyen.shuf', false),
    repeat = +LS.get('anyen.rep', 0) || 0,
    volume = clamp(+LS.get('anyen.vol', .8), 0, 1),
    muted = false, seeking = false, toastT = 0, panelOpen = false,
    dockOpen = !!LS.get('anyen.dockOpen', false);

  const audio = new Audio();
  audio.preload = 'metadata';

  function setDockOpen(v) {
    dockOpen = v;
    root.classList.toggle('mu-open', v);
    fab.classList.toggle('open', v);
    document.body.classList.toggle('mu-expanded', v);
    LS.set('anyen.dockOpen', v);
    if (!v) setPanel(false);
  }
  fab.addEventListener('click', () => setDockOpen(!dockOpen));
  if (dockOpen) requestAnimationFrame(() => setDockOpen(true));

  function genCover(title) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 128, 128);
    gr.addColorStop(0, '#16281f'); gr.addColorStop(1, '#2a2216');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(136,249,192,.45)'; x.lineWidth = 3;
    x.beginPath(); x.arc(64, 64, 42, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#f4d9a0'; x.font = 'bold 36px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText((title || '安')[0].toUpperCase(), 64, 66);
    return c.toDataURL();
  }

  function say(m) {
    toast.textContent = m; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 2200);
  }
  function setFill(el, p) { el.style.setProperty('--p', clamp(p, 0, 100) + '%'); }
  function applyVolume() {
    const v = muted ? 0 : volume; audio.volume = v; vol.value = Math.round(v * 100);
    setFill(vol, v * 100); bMute.dataset.level = v === 0 ? 0 : v < .5 ? 1 : 2;
    bMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  let chipT = 0, chipTok = 0;
  function announce(t, i) {
    const tok = ++chipTok;
    coverEl.src = t.cover || genCover(t.title);
    coverEl.onerror = function () { this.onerror = null; this.src = genCover(t.title); };
    nowTitle.textContent = t.title;
    nowSub.textContent = (t.artist ? t.artist + ' · ' : '') + 'Bài ' + (i + 1) + ' / ' + tracks.length;
    now.setAttribute('aria-hidden', 'false'); now.classList.add('show');
    clearTimeout(chipT);
    chipT = setTimeout(() => { now.classList.remove('show'); now.setAttribute('aria-hidden', 'true'); }, 2700);
  }

  function renderList() {
    countEl.textContent = tracks.length;
    badge.textContent = tracks.length;
    plBtn.classList.toggle('has', tracks.length > 0);
    list.innerHTML = tracks.map((t, i) =>
      '<li class="mu-row' + (i === cur ? ' cur' : '') + '" data-i="' + i + '">' +
      '<span class="n">' + (i + 1) + '</span><i class="mu-eq"><b></b><b></b><b></b></i>' +
      '<span class="t">' + esc(t.title) + '</span>' +
      '<span class="d">' + (t.duration ? fmt(t.duration) : '–:––') + '</span>' +
      (t.bundled ? '<span></span>' : '<button class="x" type="button" aria-label="Xóa">✕</button>') +
      '</li>'
    ).join('');
  }

  function setPlaying(v) {
    playing = v;
    bPlay.classList.toggle('is-playing', v);
    bPlay.setAttribute('aria-label', v ? 'Tạm dừng' : 'Phát');
    root.classList.toggle('is-playing', v);
    fab.classList.toggle('is-playing', v);
    saveSyncState();
  }

  function saveSyncState() {
    if (cur < 0) return;
    LS.set('anyen.musicState', {
      cur: cur,
      time: audio.currentTime || 0,
      playing: !audio.paused,
      updatedAt: Date.now()
    });
  }

  function load(i, andPlay, quiet, startTime) {
    if (i < 0 || i >= tracks.length) return;
    cur = i;
    const t = tracks[i];
    if (!t.url) t.url = t.src || (t.blob ? URL.createObjectURL(t.blob) : '');
    audio.src = t.url;
    try { audio.load(); } catch (e) {}
    if (typeof startTime === 'number' && startTime > 0) {
      audio.addEventListener('loadedmetadata', function seekOnce() {
        audio.removeEventListener('loadedmetadata', seekOnce);
        try { audio.currentTime = Math.min(startTime, audio.duration || startTime); } catch (e) {}
      });
    }
    curEl.textContent = '0:00';
    durEl.textContent = t.duration ? fmt(t.duration) : '0:00';
    seek.value = 0; setFill(seek, 0);
    renderList();
    if (!quiet) announce(t, i);
    if (andPlay) play();
  }

  function play() {
    if (cur < 0) { if (tracks.length) load(0, false, true); else return; }
    const p = audio.play();
    if (p && p.catch) {
      p.catch(() => {
        setPlaying(false);
        // Auto-resume on first user interaction if browser blocked autoplay across page navigation
        const resumeOnClick = function () {
          document.removeEventListener('pointerdown', resumeOnClick, true);
          audio.play().catch(() => {});
        };
        document.addEventListener('pointerdown', resumeOnClick, true);
      });
    }
  }
  const pause = () => audio.pause();
  const toggle = () => playing ? pause() : play();

  function next(auto) {
    const n = tracks.length; if (!n) return;
    if (repeat === 2 && auto) { load(cur, true); return; }
    let j = shuffle && n > 1 ? Math.floor(Math.random() * n) : cur + 1;
    if (j >= n) { if (repeat === 1 || !auto) j = 0; else return; }
    load(j, true);
  }
  function prev() {
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    const n = tracks.length; if (!n) return;
    let j = shuffle && n > 1 ? Math.floor(Math.random() * n) : cur - 1;
    if (j < 0) j = n - 1;
    load(j, true);
  }

  function setPanel(v) {
    panelOpen = v; panel.classList.toggle('open', v);
    panel.setAttribute('aria-hidden', v ? 'false' : 'true');
    plBtn.setAttribute('aria-expanded', v ? 'true' : 'false');
    plBtn.classList.toggle('on', v);
  }

  const DB = (function () {
    let p = null;
    const open = () => p || (p = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('no-idb'));
      const r = indexedDB.open('anyen-music', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('tracks', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const tx = (mode, fn) => open().then(db => new Promise((res, rej) => {
      const t = db.transaction('tracks', mode), rq = fn(t.objectStore('tracks'));
      t.oncomplete = () => res(rq && rq.result);
      t.onerror = () => rej(t.error);
    }));
    return { all: () => tx('readonly', s => s.getAll()), put: r => tx('readwrite', s => s.put(r)), del: id => tx('readwrite', s => s.delete(id)), clear: () => tx('readwrite', s => s.clear()) };
  })();

  plBtn.addEventListener('click', () => setPanel(!panelOpen));
  document.addEventListener('pointerdown', e => { if (panelOpen && !root.contains(e.target) && !fab.contains(e.target)) setPanel(false); });
  clearBtn.addEventListener('click', () => {
    DB.clear().catch(() => {});
    tracks = tracks.filter(t => t.bundled);
    if (tracks.length) load(0, playing, true);
    renderList(); say('Đã xóa nhạc tự thêm');
  });

  fileIn.addEventListener('change', () => {
    const arr = [].slice.call(fileIn.files || []);
    if (!arr.length) return;
    let ord = tracks.length;
    arr.forEach(f => {
      const rec = { id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: f.name, title: f.name.replace(/\.[^.]+$/, ''), size: f.size, type: f.type, order: ord++, blob: f };
      tracks.push(rec);
      DB.put(rec).catch(() => {});
    });
    renderList();
    say('Đã thêm ' + arr.length + ' bài');
  });

  list.addEventListener('click', e => {
    const row = e.target.closest('.mu-row'); if (!row) return;
    const i = +row.dataset.i;
    if (e.target.closest('.x')) {
      const t = tracks[i];
      if (!t.bundled) DB.del(t.id).catch(() => {});
      tracks.splice(i, 1);
      if (i === cur && tracks.length) load(0, playing, true);
      renderList();
      return;
    }
    if (i === cur) { announce(tracks[cur], cur); toggle(); }
    else load(i, true);
  });

  audio.addEventListener('play', () => setPlaying(true));
  audio.addEventListener('pause', () => setPlaying(false));
  audio.addEventListener('ended', () => next(true));
  audio.addEventListener('loadedmetadata', () => {
    const t = tracks[cur];
    if (t) { t.duration = audio.duration; durEl.textContent = fmt(audio.duration); renderList(); }
  });
  audio.addEventListener('timeupdate', () => {
    if (seeking) return;
    const d = audio.duration || 0, p = d ? audio.currentTime / d : 0;
    seek.value = Math.round(p * 1000); setFill(seek, p * 100);
    curEl.textContent = fmt(audio.currentTime);
    if (!audio.paused && Date.now() % 400 < 90) saveSyncState();
  });
  seek.addEventListener('input', () => { seeking = true; const d = audio.duration || 0, p = seek.value / 1000; setFill(seek, p * 100); curEl.textContent = fmt(p * d); });
  seek.addEventListener('change', () => { const d = audio.duration || 0; if (d) audio.currentTime = seek.value / 1000 * d; seeking = false; saveSyncState(); });
  vol.addEventListener('input', () => { volume = vol.value / 100; if (volume > 0) muted = false; applyVolume(); LS.set('anyen.vol', volume); });
  bMute.addEventListener('click', () => { muted = !muted; if (!muted && volume === 0) volume = .5; applyVolume(); });
  bPlay.addEventListener('click', toggle);
  bPrev.addEventListener('click', prev);
  bNext.addEventListener('click', () => next(false));
  bShuf.addEventListener('click', () => { shuffle = !shuffle; bShuf.setAttribute('aria-pressed', shuffle ? 'true' : 'false'); LS.set('anyen.shuf', shuffle); });
  bRep.addEventListener('click', () => { repeat = (repeat + 1) % 3; bRep.dataset.mode = repeat; bRep.setAttribute('aria-pressed', repeat ? 'true' : 'false'); LS.set('anyen.rep', repeat); });

  window.addEventListener('pagehide', saveSyncState);
  window.addEventListener('beforeunload', saveSyncState);

  const BUNDLED_FB = [{ id: 'bundled-0', title: 'Phong Thanh', artist: 'Văn Mai Hương (prod. Renard 狐)', src: 'music/Phong thanh - Van Mai Huong.mp3', bundled: true, order: -1 }];
  function initTracks(all) {
    if (!all.length) return;
    tracks = all.map(r => Object.assign({ title: r.title || (r.name || 'Bài hát').replace(/\.[^.]+$/, '') }, r));
    renderList();
    const st = LS.get('anyen.musicState', null);
    const idx = st && typeof st.cur === 'number' && st.cur < tracks.length ? st.cur : 0;
    const resumeTime = st && typeof st.time === 'number' ? st.time : 0;
    const shouldPlay = !!(st && st.playing);
    load(idx, shouldPlay, true, resumeTime);
  }

  bShuf.setAttribute('aria-pressed', shuffle ? 'true' : 'false');
  bRep.dataset.mode = repeat;
  bRep.setAttribute('aria-pressed', repeat ? 'true' : 'false');
  applyVolume();

  fetch('music/playlist.json').then(r => r.ok ? r.json() : Promise.reject()).then(data => {
    // playlist.json có dạng { "tracks": [...] }; vẫn chấp nhận mảng thuần để tương thích ngược.
    const pl = Array.isArray(data) ? data : (data && Array.isArray(data.tracks) ? data.tracks : []);
    if (!pl.length) return Promise.reject();
    const bundled = pl.map((p, i) => Object.assign({ id: 'bundled-' + i, bundled: true, order: -pl.length + i }, p));
    DB.all().then(rs => initTracks(bundled.concat(rs || []))).catch(() => initTracks(bundled));
  }).catch(() => {
    DB.all().then(rs => initTracks(BUNDLED_FB.concat(rs || []))).catch(() => initTracks(BUNDLED_FB));
  });
})();
