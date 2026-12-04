(function () {
  "use strict";
  if (document.getElementById("music")) return;
  document.body.insertAdjacentHTML(
    "beforeend",
    `<button class="mu-fab" id="muFab" type="button" aria-label="Mở / đóng trình phát nhạc" title="Nhạc nền An Yên"><svg class="ic-note" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55C7.79 13 6 14.79 6 17s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg><svg class="ic-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 7 17 17M17 7 7 17"/></svg></button><aside class="mu-dock" id="music" aria-label="Trình phát nhạc"><div class="mu-glass" aria-hidden="true"></div>
<div class="mu-inner">
 <div class="mu-now" id="muNow" aria-hidden="true"><img class="mu-cover" id="muCover" alt="" width="56" height="56"><div class="mu-nt" id="muNowText"><b id="muNowTitle"></b><span id="muNowSub"></span></div></div>
 <div class="mu-viz" id="muViz" role="button" tabindex="0" aria-pressed="false" aria-label="Sóng nhạc. Chạm để làm tan chảy và ẩn đi, chạm lại để hiện"><canvas id="muCanvas" aria-hidden="true"></canvas></div>
 <section class="mu-pl" id="muPanel" aria-label="Danh sách phát" aria-hidden="true">
  <div class="mu-plhead"><b>Danh sách phát <span id="muCount">0</span></b><span class="mu-plact"><button class="mu-link" id="muClear" type="button">Xóa thêm</button><label class="mu-btn mu-add" id="muAdd" tabindex="0" role="button"><span>+ Thêm nhạc</span><input type="file" id="muFile" accept="audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.opus,.weba" multiple hidden></label></span></div>
  <ul class="mu-list" id="muList" aria-label="Danh sách bài hát"></ul>
  <div class="mu-drop"><b>Kéo thả bài hát vào đây</b><span>mp3, m4a, wav, flac, ogg… · bài được lưu trên thiết bị này</span></div>
 </section>
 <div class="mu-bar" id="muBar" role="group" aria-label="Điều khiển nhạc">
  <div class="mu-transport">
   <button class="mu-btn" id="muPrev" type="button" aria-label="Bài trước" title="Bài trước"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM19 5v14L9 12z"/></svg></button>
   <button class="mu-btn mu-play" id="muPlay" type="button" aria-label="Phát" title="Phát / tạm dừng"><svg class="ic-play" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg><svg class="ic-pause" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button>
   <button class="mu-btn" id="muNext" type="button" aria-label="Bài sau" title="Bài sau"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM5 5v14l10-7z"/></svg></button>
  </div>
  <div class="mu-seek"><span id="muCur">0:00</span><input type="range" id="muSeek" min="0" max="1000" value="0" aria-label="Tua bài hát"><span id="muDur">0:00</span></div>
  <div class="mu-opts">
   <button class="mu-btn mu-sm" id="muShuf" type="button" aria-label="Trộn bài" aria-pressed="false" title="Trộn bài"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg></button>
   <button class="mu-btn mu-sm" id="muRep" type="button" aria-label="Lặp lại: tắt" aria-pressed="false" title="Lặp lại"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3"/></svg><i class="mu-one">1</i></button>
  </div>
  <div class="mu-vol"><button class="mu-btn mu-sm" id="muMute" type="button" aria-label="Tắt tiếng" aria-pressed="false" data-level="2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor"/><path class="w1" d="M15.5 8.5a5 5 0 0 1 0 7"/><path class="w2" d="M19 5a10 10 0 0 1 0 14"/><path class="wx" d="M23 9l-6 6M17 9l6 6"/></svg></button><input type="range" id="muVol" min="0" max="100" value="80" aria-label="Âm lượng"></div>
  <button class="mu-btn mu-sm mu-plbtn" id="muPlBtn" type="button" aria-label="Danh sách phát" aria-expanded="false" aria-controls="muPanel" title="Danh sách phát"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h12M4 12h12M4 18h8M18 15v6M15 18h6"/></svg><i class="mu-badge" id="muBadge">0</i></button>
 </div>
</div><div class="mu-toast" id="muToast" role="status" aria-live="polite"></div></aside>`,
  );

  /* Music visualiser core: crisp equaliser bars on a rail, and a slime/droplet melt that hides them. Pure canvas 2D. */
  const MusCore = window.AnyenVisualizer;

  (function () {
    const root = document.getElementById("music");
    if (!root || typeof MusCore === "undefined") return;
    const $ = (s) => root.querySelector(s);
    const viz = $("#muViz"),
      cv = $("#muCanvas"),
      curEl = $("#muCur"),
      durEl = $("#muDur"),
      seek = $("#muSeek"),
      vol = $("#muVol"),
      list = $("#muList"),
      fileIn = $("#muFile"),
      addBtn = $("#muAdd"),
      toast = $("#muToast"),
      countEl = $("#muCount"),
      badge = $("#muBadge"),
      panel = $("#muPanel"),
      plBtn = $("#muPlBtn"),
      clearBtn = $("#muClear"),
      now = $("#muNow"),
      coverEl = $("#muCover"),
      nowText = $("#muNowText"),
      nowTitle = $("#muNowTitle"),
      nowSub = $("#muNowSub"),
      bPlay = $("#muPlay"),
      bPrev = $("#muPrev"),
      bNext = $("#muNext"),
      bShuf = $("#muShuf"),
      bRep = $("#muRep"),
      bMute = $("#muMute");
    const LS = {
      get(k, d) {
        try {
          const v = localStorage.getItem(k);
          return v === null ? d : JSON.parse(v);
        } catch (e) {
          return d;
        }
      },
      set(k, v) {
        try {
          localStorage.setItem(k, JSON.stringify(v));
        } catch (e) {}
      },
    };
    const clamp = MusCore.clamp,
      fmt = (s) => {
        s = isFinite(s) ? Math.max(0, s) : 0;
        const m = Math.floor(s / 60),
          x = Math.floor(s % 60);
        return m + ":" + (x < 10 ? "0" : "") + x;
      };
    const esc = (s) =>
      String(s).replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
    let tracks = [],
      cur = -1,
      playing = false,
      shuffle = !!LS.get("anyen.shuf", false),
      repeat = +LS.get("anyen.rep", 0) || 0,
      volume = clamp(+LS.get("anyen.vol", 0.8), 0, 1),
      muted = false,
      seeking = false,
      toastT = 0,
      warnedDb = false,
      panelOpen = false,
      framePending = false,
      dirty = true,
      lastSyncAt = 0,
      pendingSeekHandler = null;
    const audio = new Audio();
    audio.preload = "metadata";
    /* ---------- reveal after the intro has finished ---------- */
    const ready = () => root.classList.add("ready");
    if (!document.getElementById("loader")) requestAnimationFrame(ready);
    else {
      const mo = new MutationObserver(() => {
        if (!document.getElementById("loader")) {
          mo.disconnect();
          setTimeout(ready, 350);
        }
      });
      mo.observe(document.body, { childList: true });
    }
    /* ---------- widget FAB toggle ---------- */
    const fab = document.getElementById("muFab");
    let dockOpen = !!LS.get("anyen.dockOpen", false);
    function setDockOpen(v) {
      dockOpen = v;
      root.classList.toggle("mu-open", v);
      fab.classList.toggle("open", v);
      document.body.classList.toggle("mu-expanded", v);
      LS.set("anyen.dockOpen", v);
      if (!v) setPanel(false);
      else queueFrame();
    }
    if (fab) {
      fab.addEventListener("click", () => setDockOpen(!dockOpen));
      if (dockOpen) requestAnimationFrame(() => setDockOpen(true));
    }
    /* ---------- saved songs (IndexedDB) ---------- */
    const DB = window.AnyenMusicStore;
    function persistFail() {
      if (warnedDb) return;
      warnedDb = true;
      say("Thay đổi thư viện chỉ áp dụng trong tab này vì thiết bị không lưu được dữ liệu.");
    }
    /* ---------- cover art: read it from the audio file itself (ID3 / FLAC / MP4), else draw one ---------- */
    const readCover = window.AnyenReadCover;
    function genCover(title) {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 160;
        const x = c.getContext("2d");
        let h = 0;
        for (let i = 0; i < title.length; i++)
          h = (h * 31 + title.charCodeAt(i)) % 360;
        const hue = 135 + (h % 70) - 35;
        const g = x.createLinearGradient(0, 0, 160, 160);
        g.addColorStop(0, "hsl(" + hue + ",58%,30%)");
        g.addColorStop(1, "#0e1210");
        x.fillStyle = g;
        x.fillRect(0, 0, 160, 160);
        x.strokeStyle = "rgba(136,249,192,.18)";
        for (let r = 22; r < 130; r += 14) {
          x.beginPath();
          x.arc(80, 80, r, 0, 6.2832);
          x.stroke();
        }
        x.fillStyle = "#b3121c";
        x.fillRect(52, 52, 56, 56);
        x.fillStyle = "#fff";
        x.font = "700 38px 'Ma Shan Zheng','KaiTi',serif";
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText("安", 80, 82);
        return c.toDataURL("image/jpeg", 0.85);
      } catch (e) {
        return "";
      }
    }
    function coverOf(t) {
      if (!t.coverP) {
        if (t.blob) {
          t.coverP = readCover(t.blob).then((u) => {
            if (t.removed) {
              if (u) URL.revokeObjectURL(u);
              return null;
            }
            t.cover = u || genCover(t.title);
            return t.cover;
          });
        } else if (t.coverSrc) {
          t.coverP = fetch(t.coverSrc)
            .then((r) => {
              if (!r.ok) throw new Error("no cover");
              return r.blob();
            })
            .then((b) => {
              const u = URL.createObjectURL(b);
              t.cover = u;
              return u;
            })
            .catch(() => {
              t.cover = genCover(t.title);
              return t.cover;
            });
        } else {
          t.cover = t.cover || genCover(t.title);
          t.coverP = Promise.resolve(t.cover);
        }
      }
      return t.coverP;
    }
    /* ---------- audio graph ---------- */
    let ctx = null,
      an = null,
      gain = null,
      freq = null;
    function ensureGraph() {
      if (ctx || location.protocol === "file:") return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = new AC();
        const src = c.createMediaElementSource(audio);
        an = c.createAnalyser();
        an.fftSize = 1024;
        an.smoothingTimeConstant = 0.74;
        gain = c.createGain();
        src.connect(an);
        an.connect(gain);
        gain.connect(c.destination);
        freq = new Uint8Array(an.frequencyBinCount);
        ctx = c;
        applyVolume();
      } catch (e) {
        ctx = an = gain = null;
      }
    }
    const level = () => (muted || volume === 0 ? 0 : volume < 0.5 ? 1 : 2);
    function applyVolume() {
      const v = muted ? 0 : volume * volume;
      if (gain) {
        audio.volume = 1;
        gain.gain.value = v;
      } else audio.volume = clamp(v, 0, 1);
      bMute.dataset.level = level();
      bMute.setAttribute("aria-pressed", muted ? "true" : "false");
      bMute.setAttribute("aria-label", muted ? "Bật tiếng" : "Tắt tiếng");
      vol.value = Math.round(volume * 100);
      vol.style.setProperty("--p", (muted ? 0 : volume * 100) + "%");
    }
    /* ---------- helpers ---------- */
    function say(m) {
      toast.textContent = m;
      toast.classList.add("show");
      clearTimeout(toastT);
      toastT = setTimeout(() => toast.classList.remove("show"), 2800);
    }
    const setFill = (el, p) => el.style.setProperty("--p", p + "%");
    const clean = (n) =>
      n
        .replace(/\.[^.]+$/, "")
        .replace(/_+/g, " ")
        .replace(/^\s*\d{1,3}\s*[-._)]\s*/, "")
        .trim() || n;
    const mk = (r) => ({
      id: r.id,
      name: r.name,
      size: r.size,
      type: r.type,
      order: r.order || 0,
      blob: r.blob,
      title: clean(r.name),
      url: null,
      duration: r.duration || 0,
      cover: null,
      coverP: null,
    });
    function readDuration(blob) {
      return new Promise(resolve => {
        const sample = new Audio();
        const url = URL.createObjectURL(blob);
        const finish = duration => {
          clearTimeout(timeout);
          sample.onloadeddata = sample.onerror = null;
          sample.removeAttribute("src");
          sample.load();
          URL.revokeObjectURL(url);
          resolve(duration);
        };
        const timeout = setTimeout(() => finish(0), 10000);
        sample.preload = "auto";
        sample.onloadeddata = () => finish(Number.isFinite(sample.duration) ? sample.duration : 0);
        sample.onerror = () => finish(0);
        sample.src = url;
      });
    }
    function renderList(anim) {
      countEl.textContent = tracks.length;
      badge.textContent = tracks.length;
      plBtn.classList.toggle("has", tracks.length > 0);
      list.classList.toggle("anim", !!anim);
      list.innerHTML = tracks
        .map(
          (t, i) =>
            '<li class="mu-row' +
            (i === cur ? " cur" : "") +
            '" data-i="' +
            i +
            '" style="--i:' +
            Math.min(i, 12) +
            '" role="option" aria-selected="' +
            (i === cur) +
            '"><span class="n">' +
            (i + 1) +
            '</span><i class="mu-eq"><b></b><b></b><b></b></i><span class="t">' +
            esc(t.title) +
            '</span><span class="d">' +
            (t.duration ? fmt(t.duration) : "–:––") +
            "</span>" +
            (t.bundled
              ? "<span></span>"
              : '<button class="x" type="button" aria-label="Xóa ' +
                esc(t.title) +
                '">✕</button>') +
            "</li>",
        )
        .join("");
    }
    function saveMusicSync() {
      if (cur < 0) {
        LS.set("anyen.musicState", {
          cur: -1,
          time: 0,
          playing: false,
          updatedAt: Date.now(),
        });
        return;
      }
      LS.set("anyen.musicState", {
        cur: cur,
        trackId: tracks[cur]?.id,
        time: audio.currentTime || 0,
        playing: !audio.paused,
        updatedAt: Date.now(),
      });
    }
    function setPlaying(v) {
      playing = v;
      bPlay.classList.toggle("is-playing", v);
      bPlay.setAttribute("aria-label", v ? "Tạm dừng" : "Phát");
      root.classList.toggle("is-playing", v);
      if (fab) fab.classList.toggle("is-playing", v);
      dirty = true;
      queueFrame();
      saveMusicSync();
      try {
        if (navigator.mediaSession)
          navigator.mediaSession.playbackState = v ? "playing" : "paused";
      } catch (e) {}
    }
    function setMedia(t) {
      try {
        if (navigator.mediaSession && window.MediaMetadata) {
          const artist = t.artist || "An Yên";
          navigator.mediaSession.metadata = new MediaMetadata({
            title: t.title,
            artist: artist,
            album: "Nhạc cho bữa lành",
          });
          coverOf(t).then((u) => {
            if (tracks[cur] === t && u && /^blob:/.test(u))
              navigator.mediaSession.metadata = new MediaMetadata({
                title: t.title,
                artist: artist,
                album: "Nhạc cho bữa lành",
                artwork: [{ src: u, sizes: "512x512" }],
              });
          });
        }
      } catch (e) {}
    }
    /* ---------- the "now playing" chip: cover + title for ~2.7s, then it fades away. Only opacity/transform; the controls never move ---------- */
    let chipT = 0,
      chipTok = 0;
    async function announce(t, i) {
      const tok = ++chipTok;
      let url = t.cover || null;
      if (!url) {
        try {
          url = await Promise.race([
            coverOf(t),
            new Promise((r) => setTimeout(() => r(null), 600)),
          ]);
        } catch (e) {
          url = null;
        }
      }
      if (tok !== chipTok) return;
      coverEl.src = url || genCover(t.title);
      coverEl.onerror = function () {
        this.onerror = null;
        this.src = genCover(t.title);
      };
      nowTitle.textContent = t.title;
      nowSub.textContent =
        (t.artist ? t.artist + " · " : "") +
        "Bài " +
        (i + 1) +
        " / " +
        tracks.length;
      const was = now.classList.contains("show");
      now.setAttribute("aria-hidden", "false");
      now.classList.add("show");
      if (was && now.animate)
        [coverEl, nowTitle, nowSub].forEach((el) =>
          el.animate(
            [
              { opacity: 0, transform: "translateY(8px) scale(.94)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 380, easing: "cubic-bezier(.2,.9,.25,1)" },
          ),
        );
      clearTimeout(chipT);
      chipT = setTimeout(() => {
        now.classList.remove("show");
        now.setAttribute("aria-hidden", "true");
      }, 2700);
    }
    /* ---------- transport ---------- */
    function load(i, andPlay, quiet, startTime) {
      if (i < 0 || i >= tracks.length) return;
      cur = i;
      const t = tracks[i];
      if (!t.url) t.url = t.src || URL.createObjectURL(t.blob);
      if (pendingSeekHandler) {
        audio.removeEventListener("loadedmetadata", pendingSeekHandler);
        pendingSeekHandler = null;
      }
      audio.src = t.url;
      try {
        audio.load();
      } catch (e) {}
      if (typeof startTime === "number" && startTime > 0) {
        pendingSeekHandler = function () {
          audio.removeEventListener("loadedmetadata", pendingSeekHandler);
          pendingSeekHandler = null;
          try {
            audio.currentTime = Math.min(
              startTime,
              audio.duration || startTime,
            );
          } catch (e) {}
        };
        audio.addEventListener("loadedmetadata", pendingSeekHandler);
      }
      curEl.textContent = "0:00";
      durEl.textContent = t.duration ? fmt(t.duration) : "0:00";
      seek.value = 0;
      setFill(seek, 0);
      renderList();
      setMedia(t);
      if (!quiet) announce(t, i);
      if (andPlay) play();
    }
    function play() {
      if (cur < 0) {
        if (tracks.length) load(0, false, true);
        else {
          setPanel(true);
          fileIn.click();
          return;
        }
      }
      ensureGraph();
      if (ctx && ctx.state === "suspended" && ctx.resume) ctx.resume();
      const p = audio.play();
      if (p && p.catch)
        p.catch((e) => {
          setPlaying(false);
          if (e && e.name === "AbortError") return;
          if (!e || e.name === "NotAllowedError") {
            return; // The player controls can resume playback after a user gesture.
          } else {
            say("Không phát được bài này");
          }
        });
    }
    const pause = () => audio.pause(),
      toggle = () => (playing ? pause() : play());
    function nextIndex(auto) {
      const n = tracks.length;
      if (!n) return -1;
      if (repeat === 2 && auto) return cur;
      if (shuffle && n > 1) {
        let j;
        do {
          j = Math.floor(Math.random() * n);
        } while (j === cur);
        return j;
      }
      let j = cur + 1;
      if (j >= n) {
        if (repeat === 1 || !auto) j = 0;
        else return -1;
      }
      return j;
    }
    function next(auto) {
      const j = nextIndex(auto);
      if (j < 0) {
        audio.pause();
        if (tracks.length) load(0, false, true);
        saveMusicSync();
        return;
      }
      load(j, true);
    }
    function prev() {
      if (audio.currentTime > 3) {
        audio.currentTime = 0;
        return;
      }
      const n = tracks.length;
      if (!n) return;
      let j = shuffle && n > 1 ? nextIndex(false) : cur - 1;
      if (j < 0) j = n - 1;
      load(j, true);
    }
    function resetNow() {
      curEl.textContent = "0:00";
      durEl.textContent = "0:00";
      seek.value = 0;
      setFill(seek, 0);
    }
    function releaseTrack(track) {
      track.removed = true;
      for (const url of [track.url, track.cover]) {
        if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
      }
    }
    function replaceTracks(next, fallbackIndex = cur) {
      const active = tracks[cur];
      const wasPlaying = !audio.paused;
      const retained = new Set(next);
      for (const track of tracks) {
        if (!retained.has(track)) releaseTrack(track);
      }
      tracks = next;
      cur = tracks.indexOf(active);
      if (active && cur < 0) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        if (tracks.length) load(Math.min(fallbackIndex, tracks.length - 1), wasPlaying, true);
        else {
          resetNow();
          setPlaying(false);
        }
      }
      renderList();
    }

    const libraryKey = "anyen.musicLibraryChanged";
    let libraryRevision = 0;

    async function refreshLibrary() {
      const revision = ++libraryRevision;
      await libraryReady;
      let records;
      try {
        records = await DB.all();
      } catch {
        return; // The current tab can still play its in-memory tracks.
      }
      if (revision !== libraryRevision) return;
      const byId = new Map(tracks.map(track => [track.id, track]));
      const next = tracks.filter(track => track.bundled || track.localOnly);
      for (const rec of records) {
        const track = byId.get(rec.id);
        if (!track?.localOnly) next.push(track || mk(rec));
      }
      next.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      replaceTracks(next);
    }

    function libraryChanged() {
      LS.set(libraryKey, Date.now().toString(36) + Math.random().toString(36));
      refreshLibrary();
    }

    function removeAt(i) {
      const track = tracks[i];
      if (!track || track.bundled) return;
      ++libraryRevision;
      replaceTracks(tracks.filter(t => t !== track));
      DB.del(track.id).then(libraryChanged, persistFail);
      saveMusicSync();
    }

    function clearAll() {
      if (!tracks.some(track => !track.bundled)) {
        say("Không có bài tự thêm để xóa");
        return;
      }
      ++libraryRevision;
      replaceTracks(tracks.filter(track => track.bundled), 0);
      DB.clear().then(libraryChanged, persistFail);
      saveMusicSync();
      say("Đã xóa nhạc tự thêm");
    }
    const OKEXT = /\.(mp3|m4a|aac|wav|flac|ogg|opus|weba|wma|mp4)$/i;
    async function addFiles(files) {
      const arr = [].slice
        .call(files || [])
        .filter(
          (f) =>
            (f.type && f.type.indexOf("audio/") === 0) || OKEXT.test(f.name),
        );
      if (!arr.length) {
        say("Hãy chọn file nhạc (mp3, m4a, wav, flac, ogg…)");
        return;
      }
      await libraryReady;
      let added = 0, rejected = 0, firstTrack;
      for (const f of arr) {
        if (tracks.some(t => t.name === f.name && t.size === f.size)) continue;
        const duration = f.size ? await readDuration(f).catch(() => 0) : 0;
        if (!duration) { rejected++; continue; }
        if (tracks.some(t => t.name === f.name && t.size === f.size)) continue;
        const rec = {
            id:
              "t" +
              Date.now().toString(36) +
              Math.random().toString(36).slice(2, 7),
            name: f.name,
            size: f.size,
            type: f.type,
            duration,
            order: tracks.reduce((max, track) => Math.max(max, track.order || 0), 0) + 1,
            blob: f,
          },
          t = mk(rec);
        t.localOnly = true;
        tracks.push(t);
        if (!firstTrack) firstTrack = t;
        added++;
        DB.put(rec).then(() => {
          t.localOnly = false;
          libraryChanged();
        }, persistFail);
      }
      if (!added) {
        say(rejected ? "Trình duyệt không đọc được tệp âm thanh." : "Những bài này đã có trong danh sách");
        return;
      }
      say("Đã thêm " + added + " bài");
      renderList(true);
      if (cur < 0 && tracks.includes(firstTrack)) load(tracks.indexOf(firstTrack), true);
    }
    /* ---------- playlist panel (collapsed by default) ---------- */
    function setPanel(v) {
      panelOpen = v;
      panel.classList.toggle("open", v);
      panel.setAttribute("aria-hidden", v ? "false" : "true");
      plBtn.setAttribute("aria-expanded", v ? "true" : "false");
      plBtn.classList.toggle("on", v);
    }
    plBtn.addEventListener("click", () => setPanel(!panelOpen));
    document.addEventListener("pointerdown", (e) => {
      if (panelOpen && !root.contains(e.target)) setPanel(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && panelOpen) {
        setPanel(false);
        plBtn.focus();
      }
    });
    clearBtn.addEventListener("click", clearAll);
    /* ---------- wiring ---------- */
    audio.addEventListener("play", () => setPlaying(true));
    audio.addEventListener("pause", () => setPlaying(false));
    audio.addEventListener("ended", () => next(true));
    audio.addEventListener("loadedmetadata", () => {
      const t = tracks[cur];
      if (t) {
        t.duration = audio.duration;
        durEl.textContent = fmt(audio.duration);
        renderList();
      }
    });
    audio.addEventListener("timeupdate", () => {
      if (seeking) return;
      const d = audio.duration || 0,
        p = d ? audio.currentTime / d : 0;
      seek.value = Math.round(p * 1000);
      setFill(seek, p * 100);
      curEl.textContent = fmt(audio.currentTime);
      const nowMs = Date.now();
      if (!audio.paused && nowMs - lastSyncAt >= 400) {
        lastSyncAt = nowMs;
        saveMusicSync();
      }
    });
    window.addEventListener("pagehide", saveMusicSync);
    window.addEventListener("beforeunload", saveMusicSync);
    audio.addEventListener("error", () => {
      if (cur < 0) return;
      say("Không đọc được file này");
      const failedTrack = tracks[cur];
      const following = cur + 1;
      if (following < tracks.length) setTimeout(() => {
        if (audio.error && tracks[cur] === failedTrack) load(following, true);
      }, 700);
    });
    seek.addEventListener("input", () => {
      seeking = true;
      const d = audio.duration || 0,
        p = seek.value / 1000;
      setFill(seek, p * 100);
      curEl.textContent = fmt(p * d);
    });
    seek.addEventListener("change", () => {
      const d = audio.duration || 0;
      if (d) audio.currentTime = (seek.value / 1000) * d;
      seeking = false;
      saveMusicSync();
    });
    vol.addEventListener("input", () => {
      volume = vol.value / 100;
      if (volume > 0) muted = false;
      applyVolume();
      LS.set("anyen.vol", volume);
    });
    bMute.addEventListener("click", () => {
      muted = !muted;
      if (!muted && volume === 0) volume = 0.5;
      applyVolume();
    });
    bPlay.addEventListener("click", toggle);
    bPrev.addEventListener("click", prev);
    bNext.addEventListener("click", () => next(false));
    function renderPlaybackSettings() {
      bShuf.setAttribute("aria-pressed", String(shuffle));
      bShuf.setAttribute("aria-label", shuffle ? "Trộn bài: bật" : "Trộn bài: tắt");
      bRep.dataset.mode = repeat;
      bRep.setAttribute("aria-pressed", String(Boolean(repeat)));
      bRep.setAttribute("aria-label", "Lặp lại: " + ["tắt", "cả danh sách", "một bài"][repeat]);
    }
    bShuf.addEventListener("click", () => {
      shuffle = !shuffle;
      LS.set("anyen.shuf", shuffle);
      renderPlaybackSettings();
      say(bShuf.getAttribute("aria-label"));
    });
    bRep.addEventListener("click", () => {
      repeat = (repeat + 1) % 3;
      LS.set("anyen.rep", repeat);
      renderPlaybackSettings();
      say(bRep.getAttribute("aria-label"));
    });
    window.addEventListener("storage", event => {
      if (event.key === libraryKey) refreshLibrary();
      if (!event.key || event.key === "anyen.vol") {
        volume = clamp(Number(LS.get("anyen.vol", 0.8)), 0, 1);
        applyVolume();
      }
      if (!event.key || ["anyen.shuf", "anyen.rep"].includes(event.key)) {
        shuffle = LS.get("anyen.shuf", false) === true;
        const mode = LS.get("anyen.rep", 0);
        repeat = [0, 1, 2].includes(mode) ? mode : 0;
        renderPlaybackSettings();
      }
    });
    fileIn.addEventListener("change", () => {
      addFiles(fileIn.files);
      try {
        fileIn.value = "";
      } catch (e) {}
    });
    addBtn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileIn.click();
      }
    });
    list.addEventListener("click", (e) => {
      const row = e.target.closest(".mu-row");
      if (!row) return;
      const i = +row.dataset.i;
      if (e.target.closest(".x")) {
        removeAt(i);
        return;
      }
      if (i === cur) {
        announce(tracks[cur], cur);
        toggle();
      } else {
        load(i, true);
        if (window.innerWidth < 900) setPanel(false);
      }
    });
    const hasFiles = (e) => {
      const t = e.dataTransfer && e.dataTransfer.types;
      return !!t && [].indexOf.call(t, "Files") >= 0;
    };
    let dragDepth = 0;
    addEventListener("dragenter", (e) => {
      if (!hasFiles(e)) return;
      dragDepth++;
      root.classList.add("is-drag");
      setDockOpen(true);
      setPanel(true);
    });
    addEventListener("dragover", (e) => {
      if (hasFiles(e)) e.preventDefault();
    });
    addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) root.classList.remove("is-drag");
    });
    addEventListener("drop", (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      root.classList.remove("is-drag");
      addFiles(e.dataTransfer.files);
    });
    root.addEventListener("keydown", (e) => {
      const tg = e.target;
      if (tg.closest && tg.closest("#muViz")) return;
      if (e.key === "ArrowLeft" && tg.type !== "range")
        audio.currentTime = Math.max(0, audio.currentTime - 5);
      else if (e.key === "ArrowRight" && tg.type !== "range")
        audio.currentTime = Math.min(
          audio.duration || 0,
          audio.currentTime + 5,
        );
      else if ((e.key === "m" || e.key === "M") && tg.tagName !== "INPUT")
        bMute.click();
    });
    root.addEventListener("pointerdown", (e) => {
      const b = e.target.closest && e.target.closest(".mu-btn");
      if (!b) return;
      const r = b.getBoundingClientRect(),
        d = Math.max(r.width, r.height) * 1.7,
        s = document.createElement("span");
      s.className = "mu-rip";
      s.style.cssText =
        "width:" +
        d +
        "px;height:" +
        d +
        "px;left:" +
        (e.clientX - r.left - d / 2) +
        "px;top:" +
        (e.clientY - r.top - d / 2) +
        "px";
      b.appendChild(s);
      s.addEventListener("animationend", () => s.remove());
      setTimeout(() => s.remove(), 900);
    });
    try {
      if (navigator.mediaSession) {
        const ms = navigator.mediaSession;
        ms.setActionHandler("play", play);
        ms.setActionHandler("pause", pause);
        ms.setActionHandler("previoustrack", prev);
        ms.setActionHandler("nexttrack", () => next(false));
        ms.setActionHandler("seekto", (d) => {
          if (d && d.seekTime != null) audio.currentTime = d.seekTime;
        });
      }
    } catch (e) {}
    /* ---------- sound strip: only moves while music plays; click = melt away like slime ---------- */
    const g = cv.getContext("2d");
    let W = 0,
      H = 64,
      G = null,
      bars = null,
      slime = null,
      dpr = 1,
      lastW = 0;
    function resize() {
      const r = viz.getBoundingClientRect();
      const w = Math.floor(r.width || viz.clientWidth);
      if (!w) return;
      const h = window.innerWidth < 760 ? 52 : 64;
      if (w === lastW && h === H && G) return;
      lastW = w;
      W = w;
      H = h;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + "px";
      cv.style.height = H + "px";
      const n = Math.max(22, Math.min(72, Math.round(W / 15)));
      G = MusCore.geom(W, H, n, true);
      bars = new MusCore.Bars(n);
      slime = new MusCore.Slime(W, H);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      dirty = true;
      queueFrame();
    }
    const spec = new Float32Array(96);
    let runMax = 0.5,
      bass = 0,
      u = 0,
      uT = 0,
      last = 0;
    const t0 = performance.now();
    function readSpectrum(t, dt) {
      const n = G.n;
      if (!playing) {
        spec.fill(0);
        bass += (0 - bass) * Math.min(1, dt * 8);
        return;
      }
      if (an) {
        an.getByteFrequencyData(freq);
        const bin = ctx.sampleRate / an.fftSize,
          lo = 45,
          hi = Math.min(15000, (ctx.sampleRate / 2) * 0.92);
        for (let i = 0; i < n; i++) {
          const f0 = lo * Math.pow(hi / lo, i / n),
            f1 = lo * Math.pow(hi / lo, (i + 1) / n),
            a = Math.max(0, Math.floor(f0 / bin)),
            b = Math.max(a + 1, Math.ceil(f1 / bin));
          let s = 0,
            m = 0;
          for (let k = a; k < b && k < freq.length; k++) {
            s += freq[k];
            if (freq[k] > m) m = freq[k];
          }
          spec[i] =
            Math.pow(((s / (b - a)) * 0.6 + m * 0.4) / 255, 1.25) *
            (1 + (0.9 * i) / n);
        }
        let mx = 0;
        for (let i = 0; i < n; i++) if (spec[i] > mx) mx = spec[i];
        runMax += (mx - runMax) * Math.min(1, dt * (mx > runMax ? 6 : 0.6));
        const k = 0.9 / Math.max(0.45, runMax);
        for (let i = 0; i < n; i++) spec[i] = Math.min(1, spec[i] * k);
      } else {
        const beat = Math.pow(Math.max(0, Math.sin(t * 5.2)), 6);
        for (let i = 0; i < n; i++) {
          const f = i / n;
          spec[i] = clamp(
            0.22 +
              0.3 * Math.sin(t * 3.1 + i * 0.5) * Math.sin(t * 1.7 + i * 0.13) +
              0.34 * beat * (1 - f) +
              0.1 * Math.sin(t * 8 + i),
            0.03,
            1,
          );
        }
      }
      let b = 0;
      for (let i = 0; i < 6; i++) b += spec[i];
      bass += (b / 6 - bass) * Math.min(1, dt * 10);
    }
    function queueFrame() {
      if (framePending || document.hidden || !dockOpen) return;
      framePending = true;
      requestAnimationFrame(loop);
    }
    function loop(nowT) {
      framePending = false;
      if (document.hidden || !dockOpen || !G) return;
      let mx = 0;
      for (let i = 0; i < G.n; i++) if (bars.h[i] > mx) mx = bars.h[i];
      if (!playing && u === uT && mx < 0.004 && !dirty)
        return; /* paused and settled: no drawing at all */
      const dt = Math.min(0.05, (nowT - last) / 1000 || 0.016);
      last = nowT;
      const t = (nowT - t0) / 1000;
      readSpectrum(t, dt);
      bars.update(spec, dt);
      u += Math.sign(uT - u) * Math.min(Math.abs(uT - u), dt / 1.35);
      MusCore.frame(g, slime, G, bars, t, MusCore.sm(0, 1, u), bass);
      dirty = false;
      queueFrame();
    }
    function toggleViz() {
      uT = uT ? 0 : 1;
      dirty = true;
      queueFrame();
      viz.setAttribute("aria-pressed", uT === 1 ? "true" : "false");
      viz.title = uT
        ? "Chạm giọt để sóng nhạc trở lại"
        : "Chạm để làm tan sóng nhạc";
    }
    viz.addEventListener("click", toggleViz);
    viz.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleViz();
      }
    });
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(viz);
    else addEventListener("resize", resize);
    document.addEventListener("visibilitychange", queueFrame);
    queueFrame();
    /* ---------- start-up ---------- */
    renderPlaybackSettings();
    applyVolume();
    renderList();
    /* load bundled playlist, then merge IndexedDB tracks */
    const BUNDLED_FB = [
      {
        id: "bundled-0",
        title: "Phong Thanh",
        artist: "Văn Mai Hương (prod. Renard 狐)",
        src: "music/phong-thanh-van-mai-huong.mp3",
        bundled: true,
        order: -1,
      },
    ];
    function mergeBundled(idb, bl) {
      const have = new Set(idb.map((t) => t.id));
      return (bl || BUNDLED_FB)
        .filter((b) => !have.has(b.id))
        .concat(idb)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
    }
    function initTracks(all) {
      if (!all.length) {
        renderList();
        return;
      }
      tracks = all.map((r) =>
        r.bundled ? Object.assign({}, r, { url: null }) : mk(r),
      );
      renderList(true);
      tracks.forEach((t) => {
        if (!t.duration && !t.bundled) readDuration(t.blob).then(duration => {
          t.duration = duration;
          renderList();
          if (tracks[cur] === t) durEl.textContent = fmt(duration);
        }).catch(() => {});
      });
      const st = LS.get("anyen.musicState", null);
      const savedIndex = st?.trackId ? tracks.findIndex(track => track.id === st.trackId) : st?.cur;
      const idx =
        st &&
        typeof savedIndex === "number" &&
        savedIndex >= 0 &&
        savedIndex < tracks.length
          ? savedIndex
          : 0;
      const rt = savedIndex >= 0 && st && typeof st.time === "number" ? st.time : 0;
      const sp = savedIndex >= 0 && !!st?.playing;
      load(idx, sp, true, rt);
    }
    const libraryReady = fetch("music/playlist.json", {signal: globalThis.AbortSignal?.timeout?.(8000)})
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        const pl = Array.isArray(data)
          ? data
          : data && Array.isArray(data.tracks)
            ? data.tracks
            : [];
        if (!pl.length || pl.some(p => typeof p?.src !== "string" || !p.src.trim() || typeof p.title !== "string"))
          throw new Error("Invalid playlist");
        const bundled = pl.map((p, i) =>
          Object.assign(
            { id: "bundled-" + i, bundled: true, order: -pl.length + i },
            p,
          ),
        );
        return DB.all()
          .then((rs) => initTracks(mergeBundled(rs, bundled)))
          .catch(() => initTracks(bundled));
      })
      .catch(() => {
        return DB.all()
          .then((rs) => initTracks(mergeBundled(rs)))
          .catch(() => initTracks(BUNDLED_FB));
      });
  })();
})();
