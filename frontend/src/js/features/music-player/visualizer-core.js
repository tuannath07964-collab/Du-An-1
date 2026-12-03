window.AnyenVisualizer = (function () {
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
