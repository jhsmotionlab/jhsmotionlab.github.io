// 11-07 기기 녹화 영상 길이 고침 (세 종목 공통)
// 브라우저 MediaRecorder 가 만든 파일은 머리 부분의 '전체 길이' 칸이 0 / 없음으로 남음
//   MP4 (Chrome·Edge = 조각 MP4): mvhd·tkhd·mdhd 길이 0, mehd 없음 → 삼성·갤러리 플레이어가 0:00 으로 보임
//   WebM: Segment Info 에 Duration 없음 → 길이 모름·탐색 안 됨
// fixRecDuration(blob, 초) → 길이를 써 넣은 새 Blob (실패하면 원래 blob 그대로). 영상 내용은 건드리지 않음
(function () {
  'use strict';

  function fixMp4(b, sec) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const box = (o) => {   // [크기, 종류, 머리 길이]
      let s = dv.getUint32(o), h = 8;
      if (s === 1) { s = Number(dv.getBigUint64(o + 8)); h = 16; }
      else if (s === 0) s = b.length - o;
      return [s, String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]), h];
    };
    const kids = (o, e) => { const r = {}; while (o + 8 <= e) { const [s, t, h] = box(o); if (s < 8) break; (r[t] = r[t] || []).push([o, s, h]); o += s; } return r; };
    const put = (o, v1, val) => { if (v1) dv.setBigUint64(o, BigInt(Math.round(val))); else dv.setUint32(o, Math.min(0xFFFFFFFF, Math.round(val))); };
    const top = kids(0, b.length);
    if (!top.moov) return null;
    const [mo, ms, mh] = top.moov[0];
    const mv = kids(mo + mh, mo + ms);
    if (!mv.mvhd) return null;
    const hv = mv.mvhd[0][0] + 8, v1 = b[hv] === 1;
    const movTs = dv.getUint32(hv + (v1 ? 20 : 12));
    if (!movTs) return null;
    put(hv + (v1 ? 24 : 16), v1, sec * movTs);
    for (const [to, ts, th] of (mv.trak || [])) {
      const tk = kids(to + th, to + ts);
      if (tk.tkhd) { const p = tk.tkhd[0][0] + 8, w = b[p] === 1; put(p + (w ? 28 : 20), w, sec * movTs); }
      if (tk.mdia) {
        const [ao, as, ah] = tk.mdia[0], md = kids(ao + ah, ao + as);
        if (md.mdhd) { const p = md.mdhd[0][0] + 8, w = b[p] === 1, mts = dv.getUint32(p + (w ? 20 : 12)); if (mts) put(p + (w ? 24 : 16), w, sec * mts); }
      }
    }
    if (!mv.mvex || mv.mvex[0][2] !== 8 || mh !== 8) return b;   // 조각 MP4 아님 = 위 세 칸으로 끝
    const [xo, xs] = mv.mvex[0], xk = kids(xo + 8, xo + xs);
    if (xk.mehd) { const p = xk.mehd[0][0] + 8, w = b[p] === 1; put(p + 4, w, sec * movTs); return b; }
    // mehd(조각 전체 길이) 넣기: mvex 맨 앞에 20 바이트. 조각들은 moof 기준 위치(Chrome tfhd 0x020000)라 뒤가 밀려도 안전.
    // 절대 위치(base-data-offset) 를 쓰는 파일이면 넣지 않음
    let o = mo + ms;
    while (o + 8 <= b.length) {
      const [s, t, h] = box(o); if (s < 8) break;
      if (t === 'moof') {
        const tf = kids(o + h, o + s).traf || [];
        for (const [fo, fs, fh] of tf) { const d = kids(fo + fh, fo + fs).tfhd; if (d && (dv.getUint32(d[0][0] + 8) & 1)) return b; }
      }
      o += s;
    }
    const n = new Uint8Array(b.length + 20), nd = new DataView(n.buffer);
    n.set(b.subarray(0, xo + 8), 0);
    nd.setUint32(xo + 8, 20); n.set([109, 101, 104, 100], xo + 12); nd.setUint32(xo + 16, 0x01000000);   // 'mehd' v1
    nd.setBigUint64(xo + 20, BigInt(Math.round(sec * movTs)));
    n.set(b.subarray(xo + 8), xo + 28);
    nd.setUint32(mo, ms + 20); nd.setUint32(xo, xs + 20);
    return n;
  }

  function fixWebm(b, sec) {
    // EBML 가변 길이 정수
    const vlen = (x) => { for (let i = 0; i < 8; i++) if (x & (0x80 >> i)) return i + 1; return 0; };
    const rid = (o) => { const l = vlen(b[o]); return [l, l ? b.slice(o, o + l) : null]; };
    const rsz = (o) => {
      const l = vlen(b[o]); if (!l) return [0, -1];
      let v = b[o] & (0xFF >> l), unk = v === (0xFF >> l);
      for (let i = 1; i < l; i++) { v = v * 256 + b[o + i]; if (b[o + i] !== 0xFF) unk = false; }
      return [l, unk ? -1 : v];
    };
    const eq = (a, h) => a && a.length === h.length && a.every((x, i) => x === h[i]);
    const SEG = [0x18, 0x53, 0x80, 0x67], INFO = [0x15, 0x49, 0xA9, 0x66], DUR = [0x44, 0x89];
    let o = 0;
    while (o < b.length) {   // 맨 위: EBML 머리 → Segment
      const [il, id] = rid(o); if (!il) return null;
      const [sl, sz] = rsz(o + il);
      if (eq(id, SEG)) {
        const segSzAt = o + il, segSzLen = sl, segSz = sz;
        let p = o + il + sl;
        const end = sz < 0 ? b.length : p + sz;
        while (p < end) {
          const [jl, jd] = rid(p); if (!jl) return null;
          const [kl, ks] = rsz(p + jl); if (ks < 0) return null;
          const body = p + jl + kl;
          if (eq(jd, INFO)) {
            let q = body;
            while (q < body + ks) {   // 이미 Duration 이 있으면 값만 바꿈
              const [al, ad] = rid(q); const [bl, bs] = rsz(q + al); if (!al || bs < 0) return null;
              if (eq(ad, DUR)) { const dv = new DataView(b.buffer, b.byteOffset); if (bs === 8) dv.setFloat64(q + al + bl, sec * 1000); else if (bs === 4) dv.setFloat32(q + al + bl, sec * 1000); return b; }
              q += al + bl + bs;
            }
            // 기본 시간 단위 1 ms (TimecodeScale 1e6 ns) — 다른 값이면 그 값으로
            let scale = 1e6; q = body;
            while (q < body + ks) {
              const [al, ad] = rid(q); const [bl, bs] = rsz(q + al);
              if (eq(ad, [0x2A, 0xD7, 0xB1])) { scale = 0; for (let i = 0; i < bs; i++) scale = scale * 256 + b[q + al + bl + i]; }
              q += al + bl + bs;
            }
            const durEl = new Uint8Array(11); durEl.set([0x44, 0x89, 0x88]);
            new DataView(durEl.buffer).setFloat64(3, sec * 1e9 / scale);
            const nsz = ks + 11, szEl = new Uint8Array(8); szEl[0] = 0x01; let v = nsz;
            for (let i = 7; i >= 1; i--) { szEl[i] = v & 0xFF; v = Math.floor(v / 256); }
            const grow = (8 - kl) + 11;
            const n = new Uint8Array(b.length + grow);
            n.set(b.subarray(0, p + jl), 0); n.set(szEl, p + jl);
            n.set(b.subarray(body, body + ks), p + jl + 8); n.set(durEl, p + jl + 8 + ks);
            n.set(b.subarray(body + ks), p + jl + 8 + ks + 11);
            if (segSz >= 0) {   // Segment 크기가 정해져 있으면 늘림 (Chrome 녹화는 '모름' 이라 보통 해당 없음)
              let w = segSz + grow; const bytes = [];
              for (let i = 0; i < segSzLen; i++) { bytes.unshift(w & 0xFF); w = Math.floor(w / 256); }
              bytes[0] |= (0x80 >> (segSzLen - 1));
              n.set(bytes, segSzAt);
            }
            return n;
          }
          p = body + ks;
        }
        return null;
      }
      if (sz < 0) return null;
      o += il + sl + sz;
    }
    return null;
  }

  window.fixRecDuration = async function (blob, sec) {
    try {
      if (!(sec > 0)) return blob;
      const b = new Uint8Array(await blob.arrayBuffer());
      const r = /mp4/.test(blob.type) ? fixMp4(b, sec) : /webm/.test(blob.type) ? fixWebm(b, sec) : null;
      return r ? new Blob([r], { type: blob.type }) : blob;
    } catch (e) { console.warn('fixRecDuration', e); return blob; }
  };
})();
