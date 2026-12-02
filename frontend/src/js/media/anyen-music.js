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
  var MusCore = (function () {
    var PI = Math.PI,
      TAU = PI * 2;
    function clamp(x, a, b) {
      return x < a ? a : x > b ? b : x;
    }
    function lerp(a, b, t) {
      return a + (b - a) * t;
    }
    function sm(a, b, x) {
      var t = clamp((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    }
    function mix3(a, b, t) {
      return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ];
    }
    var MINT = [136, 249, 192],
      TEAL = [24, 150, 108],
      CREAM = [244, 217, 160],
      ORANGE = [200, 121, 44],
      CRIMSON = [193, 18, 31];
    /* ---------- bar dynamics ---------- */
    function Bars(n) {
      this.n = n;
      this.h = new Float32Array(n);
      this.peak = new Float32Array(n);
      this.pv = new Float32Array(n);
    }
    Bars.prototype.update = function (spec, dt) {
      for (var i = 0; i < this.n; i++) {
        var t = spec[i] || 0,
          h = this.h[i];
        h += (t - h) * Math.min(1, dt * (t > h ? 22 : 7));
        this.h[i] = h;
        if (h >= this.peak[i]) {
          this.peak[i] = h;
          this.pv[i] = 0;
        } else {
          this.pv[i] += dt * 2.4;
          this.peak[i] = Math.max(h, this.peak[i] - this.pv[i] * dt * 0.9);
        }
      }
    };
    /* ---------- geometry shared by bars and the melt ---------- */
    function geom(W, H, n, compact) {
      var padX = compact ? 4 : Math.max(14, W * 0.03),
        pitch = (W - 2 * padX) / n,
        bw = pitch * 0.64,
        baseY = compact ? H - 6 : H - 16,
        Rd = compact ? clamp(H * 0.17, 8, 15) : clamp(H * 0.11, 14, 26);
      return {
        W: W,
        H: H,
        n: n,
        padX: padX,
        pitch: pitch,
        bw: bw,
        r0: bw / 2,
        baseY: baseY,
        maxH: baseY - (compact ? 6 : 14),
        railY: baseY + (compact ? 1 : 3),
        railH: compact ? 3 : 6,
        Rd: Rd,
        xs: function (i) {
          return padX + pitch * (i + 0.5);
        },
        xc: W / 2,
      };
    }
    /* ---------- crisp bars + rail ---------- */
    function drawRail(g, G, t, alpha) {
      var y = G.railY,
        x0 = G.padX * 0.6,
        x1 = G.W - G.padX * 0.6,
        h = G.railH;
      g.save();
      g.globalAlpha = alpha;
      g.globalCompositeOperation = "lighter";
      var gl = g.createLinearGradient(x0, 0, x1, 0);
      gl.addColorStop(0, "rgba(136,249,192,0)");
      gl.addColorStop(0.5, "rgba(136,249,192,.22)");
      gl.addColorStop(1, "rgba(136,249,192,0)");
      g.fillStyle = gl;
      g.fillRect(x0, y - h - 2, x1 - x0, h * 4 + 4);
      g.globalCompositeOperation = "source-over";
      var gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, "rgba(136,249,192,.05)");
      gr.addColorStop(0.12, "#5fd9a2");
      gr.addColorStop(0.5, "#f4d9a0");
      gr.addColorStop(0.88, "#5fd9a2");
      gr.addColorStop(1, "rgba(136,249,192,.05)");
      g.fillStyle = gr;
      rr(g, x0, y, x1 - x0, h, h / 2);
      g.fill();
      g.restore();
    }
    function rr(g, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }
    function barColor(g, x, y0, y1, k) {
      var gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(
        0,
        "rgb(255," + ((236 - 30 * k) | 0) + "," + ((190 - 80 * k) | 0) + ")",
      );
      gr.addColorStop(0.35, "rgb(136,249,192)");
      gr.addColorStop(1, "rgb(24,150,108)");
      return gr;
    }
    function drawBars(g, G, bars, t, alpha) {
      g.save();
      g.globalAlpha = alpha;
      for (var i = 0; i < G.n; i++) {
        var h = Math.max(4, bars.h[i] * G.maxH),
          x = G.xs(i) - G.bw / 2,
          y = G.baseY - h,
          k = bars.h[i];
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = alpha * (0.12 + 0.28 * k);
        g.fillStyle = "rgb(136,249,192)";
        rr(g, x - 3, y - 3, G.bw + 6, h + 6, (G.bw + 6) / 2);
        g.fill();
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = alpha;
        g.fillStyle = barColor(g, x, y, G.baseY, k);
        rr(g, x, y, G.bw, h, G.bw / 2);
        g.fill();
        var py = G.baseY - Math.max(h + 6, bars.peak[i] * G.maxH + 8);
        g.fillStyle = k > 0.75 ? "rgb(255,150,70)" : "rgb(244,217,160)";
        g.globalAlpha = alpha * 0.9;
        rr(g, x, py - 3, G.bw, 3.2, 1.6);
        g.fill();
      }
      g.restore();
      drawRail(g, G, t, alpha);
    }
    /* ---------- metaball field renderer (the slime) ---------- */
    var CELL = 2;
    function Slime(W, H) {
      this.W = W;
      this.H = H;
      this.gw = Math.ceil(W / CELL);
      this.gh = Math.ceil(H / CELL);
      this.F = new Float32Array(this.gw * this.gh);
      var mk = document.createElement("canvas");
      mk.width = this.gw;
      mk.height = this.gh;
      this.off = mk;
      this.octx = mk.getContext("2d");
      this.img = this.octx.createImageData(this.gw, this.gh);
    }
    /* general segment metaball: power-4 falloff keeps neighbours apart until they truly touch */
    Slime.prototype.add2 = function (ax, ay, bx, by, r) {
      var gw = this.gw,
        gh = this.gh,
        F = this.F,
        R = r * 3.0,
        vx = bx - ax,
        vy = by - ay,
        L2 = vx * vx + vy * vy,
        r2 = r * r;
      var gx0 = Math.max(0, Math.floor((Math.min(ax, bx) - R) / CELL)),
        gx1 = Math.min(gw - 1, Math.ceil((Math.max(ax, bx) + R) / CELL)),
        gy0 = Math.max(0, Math.floor((Math.min(ay, by) - R) / CELL)),
        gy1 = Math.min(gh - 1, Math.ceil((Math.max(ay, by) + R) / CELL));
      for (var gy = gy0; gy <= gy1; gy++) {
        var py = gy * CELL + CELL / 2,
          row = gy * gw;
        for (var gx = gx0; gx <= gx1; gx++) {
          var px = gx * CELL + CELL / 2,
            tt = L2 > 0 ? ((px - ax) * vx + (py - ay) * vy) / L2 : 0;
          tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
          var dx = px - (ax + vx * tt),
            dy = py - (ay + vy * tt),
            d2 = dx * dx + dy * dy + 0.0001,
            q = r2 / d2;
          F[row + gx] += q * q;
        }
      }
    };
    Slime.prototype.add = function (x, ya, yb, r) {
      this.add2(x, ya, x, yb, r);
    };
    var DEEP = [10, 112, 82],
      GEL = [60, 214, 150],
      LITE = [150, 255, 205];
    Slime.prototype.render = function (g, t, alpha, G, tint) {
      var gw = this.gw,
        gh = this.gh,
        F = this.F,
        d = this.img.data,
        Lx = -0.45,
        Ly = -0.7,
        Lz = 0.55,
        ll = Math.hypot(Lx, Ly, Lz);
      Lx /= ll;
      Ly /= ll;
      Lz /= ll;
      var hx0 = Lx,
        hy0 = Ly,
        hz0 = Lz + 1,
        hl0 = Math.hypot(hx0, hy0, hz0);
      hx0 /= hl0;
      hy0 /= hl0;
      hz0 /= hl0;
      var Q = this.Q || (this.Q = new Float32Array(gw * gh));
      for (var i = 0; i < gw * gh; i++) {
        var f = F[i];
        Q[i] = f < 1 ? 0 : Math.sqrt(Math.max(0, 1 - 1 / Math.sqrt(f)));
      } /* cylinder-like height: 0 at the rim, 1 deep inside */
      for (var gy = 0; gy < gh; gy++)
        for (var gx = 0; gx < gw; gx++) {
          var i2 = gy * gw + gx,
            f2 = F[i2],
            o = i2 * 4;
          if (f2 < 0.55) {
            d[o + 3] = 0;
            continue;
          }
          var a = sm(0.9, 1.1, f2);
          if (a <= 0) {
            d[o + 3] = 0;
            continue;
          }
          var q = Q[i2],
            ql = Q[gy * gw + Math.max(0, gx - 1)],
            qr = Q[gy * gw + Math.min(gw - 1, gx + 1)],
            qu = Q[Math.max(0, gy - 1) * gw + gx],
            qd = Q[Math.min(gh - 1, gy + 1) * gw + gx];
          var nx = -(qr - ql) * 2.6,
            ny = -(qd - qu) * 2.6,
            nz = 1,
            nl = Math.hypot(nx, ny, nz);
          nx /= nl;
          ny /= nl;
          nz /= nl;
          var th = clamp(q, 0, 1),
            diff = Math.max(nx * Lx + ny * Ly + nz * Lz, 0);
          var spec = Math.pow(Math.max(nx * hx0 + ny * hy0 + nz * hz0, 0), 70),
            spec2 =
              Math.pow(Math.max(nx * hx0 + ny * hy0 + nz * hz0, 0), 14) * 0.22,
            back =
              Math.pow(Math.max(-(nx * Lx + ny * Ly) * 0.9, 0), 2.2) * 0.45;
          var c = mix3(DEEP, GEL, sm(0, 0.5, th));
          c = mix3(c, LITE, sm(0.45, 1, th) * 0.8);
          if (tint > 0) {
            var up = clamp((G.baseY - gy * CELL) / G.maxH, 0, 1);
            c = mix3(c, [250, 225, 160], tint * sm(0.35, 1, up) * 0.9);
          }
          var sh = 0.62 + 0.5 * diff,
            edge = 1 - sm(0, 0.35, th),
            r = c[0] * sh,
            gg = c[1] * sh,
            b = c[2] * sh;
          r *= 1 - 0.22 * edge;
          gg *= 1 - 0.12 * edge;
          b *= 1 - 0.1 * edge;
          r += back * 90 + (spec + spec2) * 255;
          gg += back * 170 + (spec + spec2) * 255;
          b += back * 110 + (spec + spec2) * 255;
          d[o] = clamp(r, 0, 255);
          d[o + 1] = clamp(gg, 0, 255);
          d[o + 2] = clamp(b, 0, 255);
          d[o + 3] = a * 255 * alpha;
        }
      this.octx.putImageData(this.img, 0, 0);
      g.save();
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = "high";
      g.drawImage(this.off, 0, 0, this.W, this.H);
      g.restore();
      F.fill(0);
    };
    /* ---------- the melt: u = 0 bars, u = 1 a single droplet. The same function plays in reverse when u goes back down ---------- */
    function hash(i) {
      var x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    }
    function blobsAt(S, G, u, bars, t, bass) {
      var n = G.n,
        r0 = G.r0,
        Rd = G.Rd,
        c = sm(0.58, 1, u),
        b = sm(0.16, 0.7, u);
      var stripR0 = r0 * (0.3 + 2.3 * b) + 1,
        stripR = lerp(stripR0, Rd * 0.95, sm(0.5, 1, u)),
        stripY = G.baseY - stripR * 0.62,
        xl = lerp(G.padX * 0.9, G.xc - Rd * 0.35, sm(0.5, 1, u)),
        xr = lerp(
          G.W - G.padX * 0.9,
          G.xc + Rd * 0.35,
          sm(0.5, 1, u),
        ); /* volume-preserving: shorter = thicker */
      /* the puddle: one continuous gooey strip that gathers toward the middle */
      if (b > 0.02) S.add2(xl, stripY, xr, stripY, stripR);
      for (var i = 0; i < n; i++) {
        var ri = hash(i),
          xi = G.xs(i),
          h = Math.max(6, bars.h[i] * G.maxH),
          pi = sm(0, 1, clamp(u * 1.45 - 0.32 * ri, 0, 1)),
          pi2 = pi * Math.sqrt(pi);
        var x = lerp(xi, G.xc + (xi - G.xc) * 0.2, c * c * (3 - 2 * c)),
          kill = 1 - sm(0.45, 0.8, u),
          wob = Math.sin(t * 5 + i * 0.9) * 1.3 * b * (1 - c);
        var topY = G.baseY - h * (1 - 0.93 * pi2),
          rb = r0 * (1 + 1.5 * pi) * (1 - 0.62 * c),
          rn = r0 * (1 - 0.32 * pi) * (1 - 0.62 * c);
        var bodyBot = G.baseY - stripR * 0.3;
        if (kill > 0.01)
          S.add2(
            x + wob,
            bodyBot,
            x + wob,
            topY + rb * 0.6,
            rn * kill,
          ); /* thinning stem */
        if (kill > 0.01)
          S.add2(
            x + wob,
            topY + rb * 0.15,
            x + wob,
            topY + rb * 0.15,
            rb * kill,
          ); /* bulging tip that sags into a drop */
        if (i % 3 === 0 && pi > 0.12 && pi < 0.9) {
          var dp = (pi - 0.12) / 0.78,
            dy = lerp(topY + rb, G.baseY - stripR * 1.2, dp * dp);
          S.add2(x, dy, x, dy, r0 * 0.95 * (1 - 0.35 * dp));
        } /* drops that let go and fall into the pool */
      }
      if (c > 0.4) {
        var Rf = Rd * (1 + 0.45 * (bass || 0)),
          cy = G.baseY - Rf * 0.66;
        S.add2(G.xc, cy, G.xc, cy, Rf * 0.8 * sm(0.4, 1, c));
      }
      var sat = sm(0.82, 1, u);
      if (sat > 0.02) {
        var R2 = Rd * (1 + 0.5 * (bass || 0));
        S.add2(
          G.xc - R2 * 1.35,
          G.baseY - R2 * 0.32,
          G.xc - R2 * 1.35,
          G.baseY - R2 * 0.32,
          R2 * 0.42 * sat,
        );
        S.add2(
          G.xc + R2 * 1.5,
          G.baseY - R2 * 0.26,
          G.xc + R2 * 1.5,
          G.baseY - R2 * 0.26,
          R2 * 0.32 * sat,
        );
      }
    }
    function hiddenDrop(S, G, t, bass) {
      var Rf = G.Rd * (1 + 0.5 * (bass || 0)),
        cy = G.baseY - Rf * 0.66 + Math.sin(t * 2.2) * 1.2;
      S.add2(G.xc, cy, G.xc, cy, Rf);
      S.add2(
        G.xc - Rf * 1.35,
        G.baseY - Rf * 0.32,
        G.xc - Rf * 1.35,
        G.baseY - Rf * 0.32,
        Rf * 0.42 * (1 + 0.4 * (bass || 0)),
      );
      S.add2(
        G.xc + Rf * 1.5,
        G.baseY - Rf * 0.26,
        G.xc + Rf * 1.5,
        G.baseY - Rf * 0.26,
        Rf * 0.32,
      );
    }
    /* ---------- one frame ---------- */
    function frame(g, S, G, bars, t, u, bass) {
      g.clearRect(0, 0, G.W, G.H);
      if (u <= 0.0005) {
        drawBars(g, G, bars, t, 1);
        return;
      }
      var x = sm(0, 0.05, u);
      if (x < 1) drawBars(g, G, bars, t, 1 - x);
      drawRail(g, G, t, x);
      if (u >= 0.999) {
        hiddenDrop(S, G, t, bass);
      } else blobsAt(S, G, u, bars, t, bass);
      S.render(g, t, x, G, Math.max(0, 1 - u * 1.6));
    }
    return {
      Bars: Bars,
      Slime: Slime,
      geom: geom,
      frame: frame,
      blobsAt: blobsAt,
      drawBars: drawBars,
      drawRail: drawRail,
      sm: sm,
      clamp: clamp,
    };
  })();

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
    }
    if (fab) {
      fab.addEventListener("click", () => setDockOpen(!dockOpen));
      if (dockOpen) requestAnimationFrame(() => setDockOpen(true));
    }
    /* ---------- saved songs (IndexedDB) ---------- */
    const DB = (function () {
      let p = null;
      const open = () =>
        p ||
        (p = new Promise((res, rej) => {
          if (!window.indexedDB) return rej(new Error("no-idb"));
          const r = indexedDB.open("anyen-music", 1);
          r.onupgradeneeded = () =>
            r.result.createObjectStore("tracks", { keyPath: "id" });
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        }));
      const tx = (mode, fn) =>
        open().then(
          (db) =>
            new Promise((res, rej) => {
              const t = db.transaction("tracks", mode),
                rq = fn(t.objectStore("tracks"));
              t.oncomplete = () => res(rq && rq.result);
              t.onerror = () => rej(t.error);
              t.onabort = () => rej(t.error);
            }),
        );
      return {
        all: () => tx("readonly", (s) => s.getAll()),
        put: (r) => tx("readwrite", (s) => s.put(r)),
        del: (id) => tx("readwrite", (s) => s.delete(id)),
        clear: () => tx("readwrite", (s) => s.clear()),
      };
    })();
    function persistFail() {
      if (warnedDb) return;
      warnedDb = true;
      say("Không lưu được trên thiết bị này, bài sẽ mất khi tải lại trang");
    }
    /* ---------- cover art: read it from the audio file itself (ID3 / FLAC / MP4), else draw one ---------- */
    const u32 = (b, o) =>
        ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0,
      ss = (b, o) =>
        ((b[o] & 127) << 21) |
        ((b[o + 1] & 127) << 14) |
        ((b[o + 2] & 127) << 7) |
        (b[o + 3] & 127),
      str = (b, s, e) => String.fromCharCode.apply(null, b.subarray(s, e));
    function parseApic(f, v22) {
      const enc = f[0];
      let p = 1,
        mime;
      if (v22) {
        mime = "image/" + str(f, 1, 4).toLowerCase().replace("jpg", "jpeg");
        p = 4;
      } else {
        let e = p;
        while (e < f.length && f[e] !== 0) e++;
        mime = str(f, p, e);
        p = e + 1;
      }
      p++;
      if (enc === 1 || enc === 2) {
        while (p + 1 < f.length && !(f[p] === 0 && f[p + 1] === 0)) p += 2;
        p += 2;
      } else {
        while (p < f.length && f[p] !== 0) p++;
        p++;
      }
      const data = f.subarray(p);
      if (data.length < 64) return null;
      if (!/^image\/[a-z]+$/.test(mime))
        mime = data[0] === 137 ? "image/png" : "image/jpeg";
      return { mime: mime, data: data };
    }
    function parseID3(b) {
      if (b[0] !== 73 || b[1] !== 68 || b[2] !== 51) return null;
      const ver = b[3],
        end = Math.min(b.length, 10 + ss(b, 6));
      let p = 10;
      if (b[5] & 64) {
        const es = ver === 4 ? ss(b, p) : u32(b, p);
        p += ver === 4 ? es : es + 4;
      }
      while (p + 10 <= end) {
        let id, sz, hl;
        if (ver === 2) {
          id = str(b, p, p + 3);
          sz = (b[p + 3] << 16) | (b[p + 4] << 8) | b[p + 5];
          hl = 6;
        } else {
          id = str(b, p, p + 4);
          sz = ver === 4 ? ss(b, p + 4) : u32(b, p + 4);
          hl = 10;
        }
        if (!/^[A-Z0-9]{3,4}$/.test(id) || sz <= 0) break;
        if ((id === "APIC" || id === "PIC") && p + hl + sz <= b.length)
          return parseApic(b.subarray(p + hl, p + hl + sz), ver === 2);
        p += hl + sz;
      }
      return null;
    }
    function parseFLAC(b) {
      if (str(b, 0, 4) !== "fLaC") return null;
      let p = 4;
      while (p + 4 <= b.length) {
        const h = b[p],
          last = h & 128,
          type = h & 127,
          len = (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3];
        p += 4;
        if (type === 6) {
          let q = p + 4;
          const ml = u32(b, q);
          q += 4;
          const mime = str(b, q, q + ml);
          q += ml;
          const dl = u32(b, q);
          q += 4 + dl + 16;
          const n = u32(b, q);
          q += 4;
          if (q + n > b.length) return null;
          return { mime: mime || "image/jpeg", data: b.subarray(q, q + n) };
        }
        p += len;
        if (last) break;
      }
      return null;
    }
    function findCovr(b) {
      function walk(s, e, d) {
        let p = s;
        while (p + 8 <= e) {
          const sz = u32(b, p),
            t = str(b, p + 4, p + 8);
          if (sz < 8) break;
          const bs = p + 8,
            be = Math.min(e, p + sz);
          if (t === "meta" && d < 4) {
            const r = walk(bs + 4, be, d + 1);
            if (r) return r;
          } else if ((t === "udta" || t === "ilst") && d < 4) {
            const r = walk(bs, be, d + 1);
            if (r) return r;
          } else if (t === "covr") {
            let q = bs;
            while (q + 16 <= be) {
              const ds = u32(b, q);
              if (str(b, q + 4, q + 8) === "data")
                return {
                  mime: b[q + 11] === 14 ? "image/png" : "image/jpeg",
                  data: b.subarray(q + 16, q + ds),
                };
              if (ds < 8) break;
              q += ds;
            }
          }
          p += sz;
        }
        return null;
      }
      return walk(0, b.length, 0);
    }
    async function bytes(blob, a, b) {
      const sl = blob.slice(a, b);
      return new Uint8Array(
        sl.arrayBuffer
          ? await sl.arrayBuffer()
          : await new Promise((res, rej) => {
              const r = new FileReader();
              r.onload = () => res(r.result);
              r.onerror = rej;
              r.readAsArrayBuffer(sl);
            }),
      );
    }
    async function parseMP4(blob) {
      let off = 0;
      while (off + 8 <= blob.size) {
        const h = await bytes(blob, off, off + 16);
        let sz = u32(h, 0),
          hs = 8;
        const t = str(h, 4, 8);
        if (sz === 1) {
          sz = u32(h, 12) + u32(h, 8) * 4294967296;
          hs = 16;
        } else if (sz === 0) sz = blob.size - off;
        if (sz < 8) break;
        if (t === "moov") {
          if (sz > 24e6) return null;
          return findCovr(await bytes(blob, off + hs, off + sz));
        }
        off += sz;
      }
      return null;
    }
    async function readCover(blob) {
      try {
        let head = await bytes(blob, 0, Math.min(blob.size, 2097152));
        if (head[0] === 73 && head[1] === 68 && head[2] === 51) {
          const need = 10 + ss(head, 6);
          if (need > head.length && need < 16e6)
            head = await bytes(blob, 0, need);
        }
        let r = parseID3(head) || parseFLAC(head);
        if (
          !r &&
          (/\.(m4a|mp4|aac)$/i.test(blob.name || "") ||
            /mp4|m4a/.test(blob.type || ""))
        )
          r = await parseMP4(blob);
        if (r && r.data && r.data.length > 200)
          return URL.createObjectURL(new Blob([r.data], { type: r.mime }));
      } catch (e) {}
      return null;
    }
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
    function probe(t) {
      try {
        const u = URL.createObjectURL(t.blob),
          a = new Audio();
        a.preload = "metadata";
        a.onloadedmetadata = () => {
          t.duration = a.duration;
          URL.revokeObjectURL(u);
          renderList();
          if (tracks[cur] === t) durEl.textContent = fmt(t.duration);
        };
        a.onerror = () => URL.revokeObjectURL(u);
        a.src = u;
      } catch (e) {}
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
            const resumeOnClick = function () {
              document.removeEventListener("pointerdown", resumeOnClick, true);
              document.removeEventListener("keydown", resumeOnClick, true);
              audio.play().catch(() => {});
            };
            document.addEventListener("pointerdown", resumeOnClick, true);
            document.addEventListener("keydown", resumeOnClick, true);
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
        try {
          audio.currentTime = 0;
        } catch (e) {}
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
      let j = shuffle && n > 1 ? Math.floor(Math.random() * n) : cur - 1;
      if (j < 0) j = n - 1;
      load(j, true);
    }
    function resetNow() {
      curEl.textContent = "0:00";
      durEl.textContent = "0:00";
      seek.value = 0;
      setFill(seek, 0);
    }
    function removeAt(i) {
      const t = tracks[i];
      if (!t || t.bundled) return;
      const was = playing,
        wasCur = i === cur;
      if (t.url && t.url.startsWith("blob:")) URL.revokeObjectURL(t.url);
      DB.del(t.id).catch(() => {});
      tracks.splice(i, 1);
      if (wasCur) {
        audio.pause();
        audio.removeAttribute("src");
        try {
          audio.load();
        } catch (e) {}
        cur = -1;
        if (tracks.length) load(Math.min(i, tracks.length - 1), was, true);
        else {
          resetNow();
          setPlaying(false);
        }
      } else if (i < cur) cur--;
      renderList();
      saveMusicSync();
    }
    function clearAll() {
      const hadCustom = tracks.some((t) => !t.bundled);
      if (!hadCustom) {
        say("Không có bài tự thêm để xóa");
        return;
      }
      const curTrack = tracks[cur] || null,
        was = playing;
      tracks.forEach((t) => {
        if (!t.bundled && t.url && t.url.startsWith("blob:"))
          URL.revokeObjectURL(t.url);
      });
      tracks = tracks.filter((t) => t.bundled);
      DB.clear().catch(() => {});
      if (curTrack && curTrack.bundled) {
        cur = tracks.indexOf(curTrack);
      } else {
        audio.pause();
        audio.removeAttribute("src");
        try {
          audio.load();
        } catch (e) {}
        cur = -1;
        if (tracks.length) load(0, was, true);
        else {
          resetNow();
          setPlaying(false);
        }
      }
      renderList();
      saveMusicSync();
      say("Đã xóa nhạc tự thêm");
    }
    const OKEXT = /\.(mp3|m4a|aac|wav|flac|ogg|opus|weba|wma|mp4)$/i;
    function addFiles(files) {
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
      let added = 0,
        first = -1,
        ord = tracks.length
          ? Math.max.apply(
              null,
              tracks.map((t) => t.order),
            ) + 1
          : 0;
      arr.forEach((f) => {
        if (tracks.some((t) => t.name === f.name && t.size === f.size)) return;
        const rec = {
            id:
              "t" +
              Date.now().toString(36) +
              Math.random().toString(36).slice(2, 7),
            name: f.name,
            size: f.size,
            type: f.type,
            order: ord++,
            blob: f,
          },
          t = mk(rec);
        tracks.push(t);
        if (first < 0) first = tracks.length - 1;
        added++;
        DB.put(rec).catch(persistFail);
        probe(t);
      });
      if (!added) {
        say("Những bài này đã có trong danh sách");
        return;
      }
      say("Đã thêm " + added + " bài");
      renderList(true);
      if (cur < 0) load(first, true);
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
      if (tracks.length > 1) setTimeout(() => next(true), 700);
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
    bShuf.addEventListener("click", () => {
      shuffle = !shuffle;
      bShuf.setAttribute("aria-pressed", shuffle ? "true" : "false");
      bShuf.setAttribute(
        "aria-label",
        shuffle ? "Trộn bài: bật" : "Trộn bài: tắt",
      );
      LS.set("anyen.shuf", shuffle);
      say(shuffle ? "Trộn bài: bật" : "Trộn bài: tắt");
    });
    bRep.addEventListener("click", () => {
      repeat = (repeat + 1) % 3;
      bRep.dataset.mode = repeat;
      bRep.setAttribute("aria-pressed", repeat ? "true" : "false");
      const l = ["tắt", "cả danh sách", "một bài"][repeat];
      bRep.setAttribute("aria-label", "Lặp lại: " + l);
      LS.set("anyen.rep", repeat);
      say("Lặp lại: " + l);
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
      const w = Math.max(260, Math.floor(r.width || viz.clientWidth || 600));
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
    function loop(nowT) {
      requestAnimationFrame(loop);
      if (document.hidden || !G) return;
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
    }
    function toggleViz() {
      uT = uT ? 0 : 1;
      dirty = true;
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
    requestAnimationFrame(loop);
    /* ---------- start-up ---------- */
    bShuf.setAttribute("aria-pressed", shuffle ? "true" : "false");
    bShuf.setAttribute(
      "aria-label",
      shuffle ? "Trộn bài: bật" : "Trộn bài: tắt",
    );
    bRep.dataset.mode = repeat;
    bRep.setAttribute("aria-pressed", repeat ? "true" : "false");
    applyVolume();
    renderList();
    /* load bundled playlist, then merge IndexedDB tracks */
    const BUNDLED_FB = [
      {
        id: "bundled-0",
        title: "Phong Thanh",
        artist: "Văn Mai Hương (prod. Renard 狐)",
        src: "music/Phong thanh - Van Mai Huong.mp3",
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
        if (!t.duration && !t.bundled) probe(t);
      });
      const st = LS.get("anyen.musicState", null);
      const idx =
        st &&
        typeof st.cur === "number" &&
        st.cur >= 0 &&
        st.cur < tracks.length
          ? st.cur
          : 0;
      const rt = st && typeof st.time === "number" ? st.time : 0;
      const sp = !!(st && st.playing);
      load(idx, sp, true, rt);
    }
    fetch("music/playlist.json")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        const pl = Array.isArray(data)
          ? data
          : data && Array.isArray(data.tracks)
            ? data.tracks
            : [];
        if (!Array.isArray(data) && !Array.isArray(data?.tracks))
          throw new Error("Invalid playlist");
        const bundled = pl.map((p, i) =>
          Object.assign(
            { id: "bundled-" + i, bundled: true, order: -pl.length + i },
            p,
          ),
        );
        DB.all()
          .then((rs) => initTracks(mergeBundled(rs, bundled)))
          .catch(() => initTracks(bundled));
      })
      .catch(() => {
        DB.all()
          .then((rs) => initTracks(mergeBundled(rs)))
          .catch(() => initTracks(BUNDLED_FB));
      });
  })();
})();
