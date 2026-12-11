// 영상 장을 순서대로 직접 풀기 (WebCodecs) — 11-26 카피 모션 연구(01_research/app_rnd/copy_motion/js/decode.js, cm-0.2.1)에서 옮김
//   지금 앱(재생 + requestVideoFrameCallback)은 장마다 멈춤·재생 대기가 있어 폰에서 느림 (카피 모션 실측: 37 s 중 재생 대기 ~15 s)
//   상자 풀기 = mp4box.js (CDN, moov 만 읽음) · 장 데이터 = 파일에서 8 MB 씩 잘라 읽음 · 회전 = 트랙 행렬
//   안 되는 기기·코덱이면 throw → skeleton_core 가 재생 방식으로
const MP4BOX_URL = 'https://cdn.jsdelivr.net/npm/mp4box@0.5.2/dist/mp4box.all.min.js';   // 카피 모션 vendor 사본과 같은 파일 (md5 확인)
const COMMON_FPS = [24, 25, 30, 48, 50, 60, 90, 120, 240];
let libP = null;
function loadLib() {
  libP ||= new Promise((res, rej) => {
    if (window.MP4Box) return res();
    const s = document.createElement('script'); s.src = MP4BOX_URL; s.crossOrigin = 'anonymous';
    s.onload = () => res(); s.onerror = () => { libP = null; rej(new Error('mp4box load')); }; document.head.appendChild(s);
  });
  return libP;
}

async function topBoxes(file) {
  const out = []; let o = 0;
  while (o + 8 <= file.size) {
    const h = new DataView(await file.slice(o, o + 16).arrayBuffer());
    let size = h.getUint32(0); const t = String.fromCharCode(h.getUint8(4), h.getUint8(5), h.getUint8(6), h.getUint8(7));
    if (size === 1) size = Number(h.getBigUint64(8)); else if (size === 0) size = file.size - o;
    if (size < 8) break;
    out.push({ t, o, size }); o += size;
  }
  return out;
}

/** file → { config, rotation(도), samples(디코드 순), timescale, minCts, codec, hw } */
export async function openTrack(file) {
  if (!('VideoDecoder' in window) || !('EncodedVideoChunk' in window)) throw new Error('no VideoDecoder');
  await loadLib();
  const mp = window.MP4Box.createFile(false);              // mdat 내용은 안 담음
  let info = null, perr = null;
  mp.onReady = (i) => { info = i; }; mp.onError = (e) => { perr = e; };
  for (const b of await topBoxes(file)) {
    const len = b.t === 'moov' || b.size <= (1 << 20) ? b.size : Math.min(b.size, 16);
    const buf = await file.slice(b.o, b.o + len).arrayBuffer(); buf.fileStart = b.o;
    mp.appendBuffer(buf);
    if (info) break;
  }
  if (perr || !info || !info.videoTracks.length) throw new Error('mp4 parse');
  const tr = info.videoTracks[0], trak = mp.getTrackById(tr.id);
  let description = null;
  for (const e of trak.mdia.minf.stbl.stsd.entries) {
    const box = e.avcC || e.hvcC || e.vpcC || e.av1C;
    if (box) { const st = new window.DataStream(undefined, 0, window.DataStream.BIG_ENDIAN); box.write(st); description = new Uint8Array(st.buffer, 8); break; }
  }
  const samples = trak.samples;
  if (!samples || !samples.length) throw new Error('no samples');
  const m = tr.matrix || [65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000];
  const rotation = Math.round(Math.atan2(m[1], m[0]) * 180 / Math.PI / 90) * 90;   // 0 · 90 · 180 · −90
  let minCts = Infinity; for (const s of samples) minCts = Math.min(minCts, s.cts);
  // 11-27 편집 목록 (elst) 을 재생 요소처럼 따름: 0 초 = 첫 편집의 media_time (폰 사진첩에서 자른 영상은 앞부분이 파일에 남음 —
  //   IMG_7659 0.35 s 앞이 남아 관절과 정지 사진이 21 장 어긋남). 빈 편집 (media_time −1) = 그만큼 늦게 시작
  const el = trak.edts && trak.edts.elst && trak.edts.elst.entries;
  if (el && el.length) {
    let empty = 0;
    for (const e of el) {
      if (e.media_time < 0) { empty += e.segment_duration / (info.timescale || 1000); continue; }
      minCts = e.media_time - Math.round(empty * tr.timescale); break;
    }
  }
  let config = { codec: tr.codec, codedWidth: tr.video.width, codedHeight: tr.video.height, description, hardwareAcceleration: 'prefer-hardware' };
  let sup = await VideoDecoder.isConfigSupported(config).catch(() => ({ supported: false }));
  if (!sup.supported) { config = { ...config }; delete config.hardwareAcceleration; sup = await VideoDecoder.isConfigSupported(config).catch(() => ({ supported: false })); }
  if (!sup.supported) throw new Error('codec not supported: ' + tr.codec);
  return { config, rotation, samples, timescale: tr.timescale, minCts, codec: tr.codec, hw: !!config.hardwareAcceleration };
}

/** 트랙 장 시각 간격 중앙값 → fps (흔한 값 5 % 안이면 그 값) — 재생으로 재는 것(~1–4 s)보다 빠르고 정확 */
export function trackFps(tk) {
  const c = tk.samples.map(s => s.cts).sort((a, b) => a - b), d = [];
  for (let i = 1; i < c.length; i++) if (c[i] > c[i - 1]) d.push((c[i] - c[i - 1]) / tk.timescale);
  if (!d.length) return null;
  d.sort((a, b) => a - b);
  const raw = 1 / d[d.length >> 1];
  const near = COMMON_FPS.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
  return Math.abs(near - raw) / near < 0.05 ? near : Math.round(raw * 100) / 100;
}

/** VideoFrame 을 화면 방향으로 돌려 canvas 에 (cw×ch = 화면 방향 크기) */
export function drawFrame(ctx, cw, ch, f, rot) {
  if (!rot) { ctx.drawImage(f, 0, 0, cw, ch); return; }
  ctx.save(); ctx.translate(cw / 2, ch / 2); ctx.rotate(rot * Math.PI / 180);
  if (Math.abs(rot) === 90) ctx.drawImage(f, -ch / 2, -cw / 2, ch, cw); else ctx.drawImage(f, -cw / 2, -ch / 2, cw, ch);
  ctx.restore();
}

/** 원본 장 번호(보이는 순) 목록 want 의 장만 onFrame(idx, VideoFrame) — 순서대로 (await) · VideoFrame 은 여기서 닫음
 *  onFrame 이 false 를 돌려주면 거기서 멈춤 (11-26 구간 찾기 일찍 끝내기) */
export async function decodeFrames(file, tk, fps, want, onFrame) {
  try { return await decodeOnce(file, tk, fps, want, onFrame); }
  catch (e) {                                   // 하드웨어 설정으로 장이 하나도 안 나오면 설정 없이 한 번 더
    if (!(e && e.noOutput && tk.config.hardwareAcceleration)) throw e;
    tk.config = { ...tk.config }; delete tk.config.hardwareAcceleration; tk.hw = false;
    return await decodeOnce(file, tk, fps, want, onFrame);
  }
}
async function decodeOnce(file, tk, fps, want, onFrame) {
  const wantSet = new Set(want), lo = Math.min(...want), hi = Math.max(...want);
  const pidx = (s) => Math.round((s.cts - tk.minCts) / tk.timescale * fps);
  const S = tk.samples;
  let start = 0;                                // lo 보다 앞(보이는 순)인 마지막 키 장 · 끝 = hi 뒤 장이 몇 개 나올 때까지 (B 장 여유)
  for (let i = 0; i < S.length; i++) if (S[i].is_sync && pidx(S[i]) <= lo) start = i;
  let end = S.length - 1, after = 0;
  for (let i = start; i < S.length; i++) if (pidx(S[i]) > hi && ++after >= 6) { end = i; break; }
  const queue = []; let err = null, wake = null;
  const poke = () => { if (wake) { const w = wake; wake = null; w(); } };
  let outs = 0;
  const dec = new VideoDecoder({ output: (f) => { outs++; queue.push(f); poke(); }, error: (e) => { err = e; poke(); } });
  dec.addEventListener && dec.addEventListener('dequeue', poke);
  dec.configure(tk.config);
  const st = { fed: end - start + 1, pre: 0, ms_read: 0, ms_wait: 0, ms_det: 0, bytes: 0 };
  for (let i = start; i <= end; i++) if (pidx(S[i]) < lo) st.pre++;
  let last = -1, n = 0, stopped = false;
  const handle = async () => {
    const f = queue.shift();
    try {
      const idx = Math.round(f.timestamp / 1e6 * fps);
      if (!stopped && wantSet.has(idx) && idx > last) { last = idx; n++; const t = performance.now(); if ((await onFrame(idx, f)) === false) stopped = true; st.ms_det += performance.now() - t; }
    } finally { f.close(); }
  };
  const waitSome = async () => { const t = performance.now(); await new Promise((r) => { wake = r; setTimeout(r, 20); }); st.ms_wait += performance.now() - t; };
  let bufLo = 0, bufHi = 0, buf = null;
  const readSample = async (s, i) => {
    if (!buf || s.offset < bufLo || s.offset + s.size > bufHi) {
      const t = performance.now();
      let hiOff = s.offset + s.size;
      for (let k = i; k <= end && S[k].offset + S[k].size - s.offset < 8e6; k++) hiOff = Math.max(hiOff, S[k].offset + S[k].size);
      bufLo = s.offset; bufHi = hiOff; buf = new Uint8Array(await file.slice(bufLo, bufHi).arrayBuffer());
      st.ms_read += performance.now() - t; st.bytes += bufHi - bufLo;
    }
    return buf.subarray(s.offset - bufLo, s.offset - bufLo + s.size);
  };
  try {
    for (let i = start; i <= end && !stopped; i++) {
      if (err) throw err;
      const s = S[i];
      dec.decode(new EncodedVideoChunk({ type: s.is_sync ? 'key' : 'delta', timestamp: Math.round((s.cts - tk.minCts) / tk.timescale * 1e6),
                                         duration: Math.round(s.duration / tk.timescale * 1e6), data: await readSample(s, i) }));
      while (queue.length) await handle();        // 나온 장은 바로 처리 (오래 쥐면 하드웨어 디코더가 멈춤)
      if (outs === 0 && i - start >= 40) { const e = new Error('decoder no output'); e.noOutput = true; throw e; }
      let tw = 0;
      while (dec.decodeQueueSize > 8 && !err) {
        await waitSome(); while (queue.length) await handle();
        if ((tw += 20) > 3000) throw new Error('decoder stall (queue ' + dec.decodeQueueSize + ', hw ' + !!tk.config.hardwareAcceleration + ')');
      }
    }
    let flushed = stopped, ferr = null;           // 끝내기 동안에도 나온 장을 계속 처리·닫음 (멈췄으면 끝내기 없이 닫음)
    if (!stopped) dec.flush().then(() => { flushed = true; poke(); }, (e) => { ferr = e; flushed = true; poke(); });
    const tf = performance.now();
    while (!flushed || queue.length) {
      if (queue.length) { await handle(); continue; }
      await waitSome();
      if (performance.now() - tf > 8000) { const e = new Error('decoder flush timeout'); e.noOutput = outs === 0; throw e; }
    }
    if (ferr) throw ferr;
    if (err) throw err;
  } finally {
    while (queue.length) queue.shift().close();
    if (dec.state !== 'closed') dec.close();
  }
  st.stopped = stopped;
  tk.stats = { ...st, ms_read: Math.round(st.ms_read), ms_wait: Math.round(st.ms_wait), ms_det: Math.round(st.ms_det) };
  return n;
}
