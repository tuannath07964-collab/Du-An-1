(function () {
  'use strict';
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
      if (e - p > 64) return null;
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
    if (ver < 2 || ver > 4 || end < 10) return null;
    let p = 10;
    if (b[5] & 64) {
      const es = ver === 4 ? ss(b, p) : u32(b, p);
      p += ver === 4 ? es : es + 4;
    }
    while (p + (ver === 2 ? 6 : 10) <= end) {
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
      if ((id === "APIC" || id === "PIC") && p + hl + sz <= end)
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
      const end = p + len;
      if (end > b.length) return null;
      if (type === 6) {
        if (len < 32) return null;
        let q = p + 4;
        const ml = u32(b, q);
        q += 4;
        if (ml > 64 || q + ml + 4 > end) return null;
        const mime = str(b, q, q + ml);
        q += ml;
        const dl = u32(b, q);
        q += 4 + dl + 16;
        if (q + 4 > end) return null;
        const n = u32(b, q);
        q += 4;
        if (!n || q + n > end) return null;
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
          be = p + sz;
        if (be > e) return null;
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
            if (ds < 16 || q + ds > be) return null;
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
        if (h.length < 16) return null;
        sz = u32(h, 12) + u32(h, 8) * 4294967296;
        hs = 16;
      } else if (sz === 0) sz = blob.size - off;
      if (!Number.isSafeInteger(sz) || sz < hs || off + sz > blob.size) return null;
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
      if (r && /^(?:image\/(?:jpeg|png|gif|webp))$/i.test(r.mime) && r.data?.length > 200)
        return URL.createObjectURL(new Blob([r.data], { type: r.mime }));
    } catch (e) {}
    return null;
  }
  window.AnyenReadCover = readCover;
})();
