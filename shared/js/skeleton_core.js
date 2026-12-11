// 기기 안 관절 추출 공통 모듈 (2026-11-04, 피칭·배팅·골프 공통): 영상은 휴대폰 밖으로 나가지 않고 관절 좌표만 서버로.
// 출처: 운영 피칭 static/js/skeleton_extract.js (v2.2.2) 의 같은 함수를 그대로 옮김 — 세 종목 추출기를 맞대 보니
// 모델 준비·CPU 전환·fps 재기·관절 추적(위치 이동/재생)·전송 형식이 이미 똑같았음 (_tools/crosscheck_extractors.py).
// 종목마다 다른 것 = 설정 (createExtractor(profile)): 모델 경로·보낼 관절·길이 제한·구간 찾기 판단·사전 검사 문구·추가 작업.
// 서버 영상 경로와 같게 맞춘 규칙 (종목 공통):
//   구간 찾기 표본 = 긴 영상만, 초당 10 장·긴 변 480px·IMAGE 모드 (서버 smart_*_detector 와 같음) → 판단은 종목 profile.findWindow
//   관절 추적 = pose_landmarker_full, VIDEO 모드 새 인스턴스, 긴 변 640px, 타임스탬프 = 프레임 번호 / fps
//   전송 = 쓰는 관절만 [x, y, visibility] 소수 5·2 자리 + lm_idx (11-04 효율), 사전 검사는 비열거 속성 _p 로 33 개 전부
import { FilesetResolver, PoseLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
import { openTrack, trackFps, drawFrame, decodeFrames } from './video_decode.js?v=20261126a';
// 11-26 영상 풀기 = WebCodecs 먼저 (decode: 장을 순서대로 직접 풂, 재생·멈춤 대기 없음) → 안 되면 재생(play) → 위치 이동(seek)

const WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
let MODEL_URL = '';
const MAX_DIM = 640;
export const PRESCAN_FPS = 10.0;
const PRESCAN_MAX_SEC = 12.0, PRESCAN_DIM = 480;
const COMMON_FPS = [24, 25, 30, 48, 50, 60, 90, 120, 240];
const WORLD_IDX = [11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28];   // 사용자 3D 깊이에 쓰는 MediaPipe 3D 14 개 (mm)
let SEND_WORLD = true, SEND_IDX = [];                                          // extract 마다 profile 로 정함
let ON_POSE = null;                                                            // 11-21 골프 정면: 프레임마다 (번호, 그 화면 canvas, MediaPipe 33 점, fps) → RTMPose 자르기 (opts.onPose)

let filesetP = null;
const delegateUsed = {};                                  // 시험 기록용: runningMode → 'GPU' | 'CPU'
const fileset = () => (filesetP ||= FilesetResolver.forVisionTasks(WASM_ROOT));

// 12-11 모델 = github.io 에서 먼저 (한국 = 서울 Fastly, 도메인 경로는 Cloudflare 무료 = 미국 LA 경유로 9 MB 1.7 s vs 0.15 s)
//   안 되면 우리 도메인 /shared/models. 받은 바이트는 한 번만 받아 모든 인스턴스가 같이 씀
//   (github.io = 운영 Pages 빌드 → dev 에서 모델 파일을 바꿔 시험할 땐 MODEL_V 바꿔도 운영 반영 전까지 옛 파일일 수 있음)
const MODEL_HOSTS = ['https://jhsmotionlab.github.io', ''];
const modelBytesP = {};
function modelBytes(path) {
  return (modelBytesP[path] ||= (async () => {
    let last = null;
    for (const host of (path.startsWith('/') ? MODEL_HOSTS : [''])) {
      try {
        const r = await fetch(host + path);
        if (r.ok) return new Uint8Array(await r.arrayBuffer());
        last = new Error('HTTP ' + r.status + ' ' + host + path);
      } catch (e) { last = e; console.warn('model fetch failed:', host + path, e); }
    }
    delete modelBytesP[path];
    throw last;
  })());
}

async function makeLandmarker(runningMode, cpuOnly = false, url = null) {   // url = 다른 모델 (11-04: 구간 찾기만 lite 시험)
  const fs = await fileset();
  const bytes = await modelBytes(url || MODEL_URL);
  const make = (delegate) => PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetBuffer: bytes.slice(), delegate }, runningMode, numPoses: 1 });
  if (!cpuOnly) {
    try { const r = await make('GPU'); delegateUsed[runningMode] = 'GPU'; return r; }
    catch (e) { console.warn('GPU delegate failed, CPU:', e); }
  }
  delegateUsed[runningMode] = 'CPU';
  return await make('CPU');
}

// 11-02: PC Chrome(실제 GPU)에서 아이폰 HDR(HLG) HEVC 영상이 GPU 경로에서 'ROI width and height must be > 0' 로 실패
//   → 프레임 처리 중 오류가 나면 그 모델을 닫고 CPU 모델로 바꿔 같은 프레임을 다시 (한 번만). 바뀐 사실은 diag 에 남김
const fallbackLog = [];
async function detectSafe(holder, runningMode, run) {
  try { return run(holder.lm); } catch (e) {
    if (holder.cpu) throw e;
    fallbackLog.push({ mode: runningMode, error: String(e && e.message || e).slice(0, 300) });
    try { holder.lm.close(); } catch (e2) {}
    holder.lm = await makeLandmarker(runningMode, true, holder.url || null);
    holder.cpu = true;
    return run(holder.lm);
  }
}
// 11-02: 모델은 분석마다 새로 만들고 끝나면 닫음 (예전엔 IMAGE 모델을 재사용 → 한 번 실패하면 그래프가 망가져 다음 영상도 실패)

// 사용자에게 보일 오류 (원래 오류는 cause 로 남김 → 시험 기록)
class ExtractError extends Error {
  constructor(msgKo, msgEn, cause) { super(msgKo); this.name = 'ExtractError'; this.msgEn = msgEn; if (cause) this.cause = cause; }
}

function once(el, ev) {
  return new Promise((resolve, reject) => {
    const ok = () => { el.removeEventListener('error', bad); resolve(); };
    const bad = () => { el.removeEventListener(ev, ok); reject(new Error('video ' + ev + ' failed')); };
    el.addEventListener(ev, ok, { once: true });
    el.addEventListener('error', bad, { once: true });
  });
}

// 11-27 파일 기본 점검 (사용자): 크기·길이·fps 를 분석 모델 받기 전에 → 넘으면 바로 안내하고 멈춤.
//   G = 종목 설정 gate { maxMB, maxSec, fps: [최소, 최대] | undefined } · fps 는 트랙(moov)으로만 셈 (못 읽으면 건너뜀 — 뒤 사전 검사가 봄)
//   → 읽은 트랙 (직접 풀기에 다시 씀) 또는 null
async function gateFile(file, video, G) {
  const mb = file.size / 1048576;
  if (G.maxMB && mb > G.maxMB) throw new ExtractError(
    `파일이 너무 큽니다 (${mb.toFixed(0)} MB). 동작 1회만 담기게 잘라서 ${G.maxMB} MB 이하로 올려 주세요.`,
    `The file is too large (${mb.toFixed(0)} MB). Trim it to a single motion, ${G.maxMB} MB or less.`);
  let dur = NaN;
  try { if (video.readyState < 1) await once(video, 'loadedmetadata'); dur = video.duration; } catch (e) {}
  if (G.maxSec && isFinite(dur) && dur > G.maxSec + 0.05) throw new ExtractError(
    `영상이 너무 깁니다 (${dur.toFixed(1)}초). 동작 1회만 담기게 ${G.maxSec}초 이내로 잘라서 올려 주세요.`,
    `The video is too long (${dur.toFixed(1)} s). Trim it to a single motion within ${G.maxSec} s.`);
  if (!G.fps) return null;
  let tk = null;
  try { tk = await openTrack(file); } catch (e) { return null; }
  const fps = trackFps(tk);
  if (fps && (fps < G.fps[0] || fps > G.fps[1])) throw new ExtractError(
    `${Math.round(fps)}fps 영상입니다. 60fps 로, 실제 속도 (슬로모션 아님) 로 찍은 영상만 분석할 수 있습니다.`,
    `This video is ${Math.round(fps)} fps. Only 60 fps videos at real speed (not slow motion) can be analyzed.`);
  return tk;
}

function seek(video, t) {
  return new Promise((resolve) => {
    const done = () => { video.removeEventListener('seeked', done); resolve(); };
    video.addEventListener('seeked', done);
    video.currentTime = t;
  });
}

// fps: 0.2 배속으로 재생하며 표시된 프레임 mediaTime 간격 중 가장 작은 값 (브라우저는 fps 를 알려 주지 않음)
async function measureFps(video) {
  if (!('requestVideoFrameCallback' in HTMLVideoElement.prototype)) return 30;
  const times = [];
  video.muted = true;
  video.playbackRate = 0.2;
  await new Promise((resolve) => {
    let n = 0;
    const cb = (now, meta) => { times.push(meta.mediaTime); if (++n < 14 && !video.ended) video.requestVideoFrameCallback(cb); else resolve(); };
    video.requestVideoFrameCallback(cb);
    video.play().catch(resolve);
    setTimeout(resolve, 4000);
  });
  video.pause();
  const d = [];
  for (let i = 1; i < times.length; i++) { const x = times[i] - times[i - 1]; if (x > 1e-4) d.push(x); }
  if (!d.length) return 30;
  const raw = 1 / Math.min(...d);
  const near = COMMON_FPS.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
  return Math.abs(near - raw) / near < 0.05 ? near : Math.round(raw * 100) / 100;
}

// scipy.signal.find_peaks(x, prominence, distance) 와 같은 규칙 (작은 배열용)
export function findPeaks(x, minProm, minDist) {
  const cand = [];
  for (let i = 1; i < x.length - 1; i++) if (x[i] > x[i - 1] && x[i] >= x[i + 1]) cand.push(i);
  const prom = (i) => {
    let l = x[i], r = x[i];
    for (let j = i - 1; j >= 0 && x[j] <= x[i]; j--) l = Math.min(l, x[j]);
    for (let j = i + 1; j < x.length && x[j] <= x[i]; j++) r = Math.min(r, x[j]);
    return x[i] - Math.max(l, r);
  };
  let pk = cand.filter(i => prom(i) >= minProm);
  const keep = new Set(pk);
  for (const i of [...pk].sort((a, b) => x[b] - x[a])) {     // 높은 봉우리부터, 가까운 낮은 봉우리 지움
    if (!keep.has(i)) continue;
    for (const j of pk) if (j !== i && keep.has(j) && Math.abs(j - i) < minDist && x[j] <= x[i]) keep.delete(j);
  }
  return pk.filter(i => keep.has(i));
}

// 구간 찾기 표본 (세 종목 같음): 처음부터 재생하며 0.1 s 칸마다 처음 보이는 프레임을 IMAGE 모드로 (11-02: 위치 이동보다 빠름)
//   mode 'seek' = 0.1 s 마다 위치 이동. → { S: [{ t, p: [{x, y, visibility} × 33] }], n: 훑은 칸 수 }
async function sampleScan(holder, video, W, H, duration, onProgress, mode, sfps = PRESCAN_FPS, stop = null) {
  const s = Math.min(1, PRESCAN_DIM / Math.max(W, H));
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * s); cv.height = Math.round(H * s);
  const ctx = cv.getContext('2d');
  const n = Math.floor(Math.min(duration, PRESCAN_MAX_SEC) * sfps);
  const S = [];
  let seen = 0, found = null;
  const take = async (t) => {
    ctx.drawImage(video, 0, 0, cv.width, cv.height);
    const r = await detectSafe(holder, 'IMAGE', (lm) => lm.detect(cv));
    const p = r.landmarks && r.landmarks[0];
    if (p) S.push({ t, p });
    seen++;
    if (p && stop && !found) found = stop(S, duration);
  };
  if (mode === 'play') {
    await seek(video, 0);
    video.muted = true; video.playbackRate = 1;
    let nextK = 0;
    await new Promise((resolve) => {
      let watchdog = null;
      const finish = () => { clearTimeout(watchdog); video.pause(); resolve(); };
      const arm = () => { clearTimeout(watchdog); watchdog = setTimeout(finish, 4000); };
      const cb = async (now, meta) => {
        const k = Math.floor(meta.mediaTime * sfps + 1e-6);
        if (k >= n || found) { finish(); return; }
        if (k >= nextK) {
          video.pause();
          await take(meta.mediaTime);
          nextK = k + 1;
          if (found) { finish(); return; }
          if (k % 5 === 0) onProgress({ stage: 'clip', ratio: (k + 1) / n, done: k + 1, total: n });
          if (!video.ended) video.play().catch(finish);
        }
        if (video.ended) { finish(); return; }
        arm();
        video.requestVideoFrameCallback(cb);
      };
      arm();
      video.requestVideoFrameCallback(cb);
      video.play().catch(finish);
    });
  } else {
    for (let i = 0; i < n && !found; i++) {
      const t = i / sfps;
      await seek(video, t);
      await take(t);
      if (i % 5 === 0) onProgress({ stage: 'clip', ratio: (i + 1) / n });
    }
  }
  return { S, n: found ? seen : n, found };
}

// 11-26 구간 찾기 표본 · WebCodecs: 0.1 s 칸마다 그 칸 첫 장을 IMAGE 모드로 (재생 방식과 같은 장)
//   sfps = 초당 장 수 (종목 설정 prescanFps, 기본 10) · stop(S) = 찾았으면 구간 (거기서 멈춤, 11-26 골프 어드레스) → { S, n: 본 칸 수, found }
async function sampleScanDecode(holder, file, tk, fps, W, H, duration, onProgress, sfps = PRESCAN_FPS, stop = null) {
  const s = Math.min(1, PRESCAN_DIM / Math.max(W, H));
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * s); cv.height = Math.round(H * s);
  const ctx = cv.getContext('2d');
  const n = Math.floor(Math.min(duration, PRESCAN_MAX_SEC) * sfps);
  const want = [], kOf = new Map();
  for (let k = 0; k < n; k++) { const i = Math.ceil(k * fps / sfps - 1e-6); if (!kOf.has(i)) { want.push(i); kOf.set(i, k); } }
  const S = [];
  let seen = 0, found = null;
  await decodeFrames(file, tk, fps, want, async (idx, f) => {
    const k = kOf.get(idx); seen = k + 1;
    drawFrame(ctx, cv.width, cv.height, f, tk.rotation);
    const r = await detectSafe(holder, 'IMAGE', (lm) => lm.detect(cv));
    const p = r.landmarks && r.landmarks[0];
    if (p) S.push({ t: idx / fps, p });
    if (k % 5 === 0) onProgress({ stage: 'clip', ratio: (k + 1) / n, done: k + 1, total: n });
    if (p && stop && (found = stop(S, duration))) return false;
  });
  return { S, n: found ? seen : n, found };
}

// 11-26 관절 추적 · WebCodecs: first..first+n−1 장을 순서대로 → 놓친 장은 null 로 남김 (부른 쪽이 재생 방식으로 채움)
//   k = 11-26 솎기 (종목 설정 maxFps): fps = 솎은 뒤 장 속도, first·n 도 솎은 장 단위 → 원본 장 번호 = (first + i) × k
async function poseByDecode(file, tk, vlm, first, n, fps, canvas, ctx, frames, onProgress, tm, k = 1) {
  const frameMs = 1000 / fps;
  const want = Array.from({ length: n }, (_, i) => (first + i) * k);
  let done = 0;
  await decodeFrames(file, tk, fps * k, want, async (idx, f) => {
    const i = Math.round(idx / k) - first;
    const b = performance.now();
    drawFrame(ctx, canvas.width, canvas.height, f, tk.rotation);
    const r = await detectSafe(vlm, 'VIDEO', (lm) => lm.detectForVideo(canvas, Math.round(i * frameMs)));
    tm.detect += performance.now() - b;
    frames[i] = toFrame(r); done++;
    if (ON_POSE && frames[i]._p) { try { ON_POSE(i, canvas, frames[i]._p, fps); } catch (e) {} }
    if (done % 5 === 1) onProgress({ stage: 'pose', ratio: done / n, done, total: n });
  });
}

// 기기 사전 검사 (11-02, 기준값 세 종목 같음): 오래 걸리는 관절 추적 전에 훑어본 표본으로 '쓸 수 있는 영상인지'
//   fail = 분석 멈추고 다시 찍기 안내 (ExtractError) · warn = 계속하되 서버·화면에 같이 알림. 문구·종목 검사 = profile.check
//   win = [시작, 끝] 초 (동작 구간, 없으면 전체)
function precheck(S, nTotal, fps, W, H, win, found, longVideo, C) {
  const items = [], add = (id, status, value, ko, en) => items.push({ id, status, value, ko, en });
  const seen = nTotal ? S.length / nTotal : 1;
  const inWin = S.filter(q => q.t >= win[0] - 1e-6 && q.t <= win[1] + 1e-6);
  const med = (a) => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
  // 몸 높이 = 코 ~ 낮은 발목 (화면 높이 비)
  const span = med(S.map(q => Math.max(q.p[27].y, q.p[28].y) - q.p[0].y));
  // 발 잘림 = 발목·발끝이 화면 아래 끝(98.5 %)에 닿거나 발목이 거의 안 보임
  const cut = inWin.length ? inWin.filter(q => Math.max(q.p[27].y, q.p[28].y, q.p[31].y, q.p[32].y) > 0.985 || Math.min(q.p[27].visibility ?? 1, q.p[28].visibility ?? 1) < 0.3).length / inWin.length : 0;
  // 촬영 방향 = 동작 구간 최대 보폭(두 발목 가로 거리) / 몸 높이 (피칭 정측면·배팅 가슴 쪽에서 크고, 앞·뒤에서 찍으면 발이 겹쳐 작게 보임)
  const stride = inWin.length ? Math.max(...inWin.map(q => Math.abs(q.p[27].x - q.p[28].x) * W / Math.max(1e-3, (Math.max(q.p[27].y, q.p[28].y) - q.p[0].y) * H))) : NaN;
  const N = C.noun;
  if (seen < 0.3) add('person', 'fail', +seen.toFixed(2), `${N.ko}가 거의 인식되지 않았습니다. ${N.ko} 전신이 화면에 크게 나오게 다시 찍어 주세요.`, `The ${N.en} was hardly detected. Record again with the whole body clearly in frame.`);
  else if (seen < 0.7) add('person', 'warn', +seen.toFixed(2), `${N.ko}가 인식되지 않는 장면이 많습니다. 전신이 계속 보이게 찍으면 더 정확합니다.`, `The ${N.en} is missing in many frames. Keep the whole body in view.`);
  if (span < 0.15) add('size', 'fail', +span.toFixed(2), `${N.ko}가 너무 작게 찍혔습니다. 더 가까이에서 (${N.ko} 키가 화면 높이의 절반 이상) 찍어 주세요.`, `The ${N.en} is too small. Move closer (${N.en} at least half the frame height).`);
  else if (span < 0.3) add('size', 'warn', +span.toFixed(2), `${N.ko}가 작게 찍혔습니다. 더 가까이서 찍으면 관절 위치가 정확해집니다.`, `The ${N.en} is small in frame. Closer recording gives more accurate joints.`);
  if (cut > 0.2) add('feet', 'warn', +cut.toFixed(2), '발이 화면 아래에서 잘립니다. 발끝까지 나오게 찍어 주세요.', 'Feet are cut off at the bottom. Include the feet in the frame.');
  if (fps < 50) add('fps', 'warn', fps, `${fps}fps 영상입니다. ${C.fps.ko}`, `This video is ${fps} fps. ${C.fps.en}`);
  if (!found && longVideo) add(C.motion.id, 'warn', 0, C.motion.ko, C.motion.en);
  if (C.side) {
    if (isFinite(stride) && stride < 0.25) add('side', 'fail', +stride.toFixed(2), C.side.fail.ko, C.side.fail.en);
    else if (isFinite(stride) && stride < 0.35) add('side', 'warn', +stride.toFixed(2), C.side.warn.ko, C.side.warn.en);
  }
  if (C.portrait && H > W) add('portrait', 'warn', 0, C.portrait.ko, C.portrait.en);
  const fail = items.some(i => i.status === 'fail');
  return { ok: !fail, grade: fail ? 'retake' : items.length ? 'caution' : 'good', items, stats: { seen: +seen.toFixed(2), span: +(+span).toFixed(3), feet_cut: +cut.toFixed(2), stride: isFinite(stride) ? +stride.toFixed(2) : null, fps } };
}
const failOf = (pc) => {
  const f = pc.items.filter(i => i.status === 'fail');
  return new ExtractError(f.map(i => i.ko).join('\n'), f.map(i => i.en).join('\n'));
};

// 11-02 추출 방식 두 가지 (폰 시험: 안드로이드 1.1 s/프레임, 거의 전부 관절 추적 단계)
//   seek = 프레임마다 위치 이동 (예전, 정확하지만 이동마다 키프레임부터 다시 풀어 HEVC·HDR 에서 느림)
//   play = 한 번 이동 뒤 느리게 재생, 새 프레임이 보일 때마다(requestVideoFrameCallback) 멈추고 추적 → 순서대로 풀어 빠름.
//          놓친 프레임은 빈 프레임(서버가 보간). 놓친 수는 diag 에
async function poseBySeek(video, vlm, first, n, fps, dur, canvas, ctx, frames, onProgress, tm) {
  for (let i = 0; i < n; i++) {
    const a = performance.now();
    await seek(video, Math.min(dur - 1e-3, (first + i + 0.5) / fps));        // 프레임 가운데
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const b = performance.now();
    const r = await detectSafe(vlm, 'VIDEO', (lm) => lm.detectForVideo(canvas, Math.round(i * 1000 / fps)));
    tm.seek += b - a; tm.detect += performance.now() - b;
    frames[i] = toFrame(r);
    if (ON_POSE && frames[i]._p) { try { ON_POSE(i, canvas, frames[i]._p, fps); } catch (e) {} }
    if (i % 5 === 0) onProgress({ stage: 'pose', ratio: (i + 1) / n, done: i + 1, total: n });
  }
}

// 11-02 밤 폰 시험: 안드로이드는 인식이 프레임당 약 320 ms 라 멈춤(pause)이 듣지 않고 영상이 넘어가 147 중 117 놓침
//   → ① 건너뛴 프레임이 보이면 재생 속도를 절반으로 (최저 0.0625 = 브라우저 한계), 15 프레임 연속 안 건너뛰면 1.1 배
//        (PC 처럼 멈춤이 듣는 기기는 그대로 opts_rate. 처음부터 인식 시간에 맞춰 늦추면 PC 300 ms 흉내에서 78 s 로 느려짐)
//     ② 놓친 프레임만 다시 재생하며 채움 (최대 3 번) ③ 그래도 남으면 위치 이동으로 채움
//   VIDEO 모드는 시각이 늘 커져야 함 → 회차마다 큰 값(1e6 ms)을 더함. opts.slowMs = 시험용 인식 지연 (PC 에서 폰 흉내)
async function poseByPlay(video, vlm, first, n, fps, dur, canvas, ctx, frames, onProgress, tm, opts_rate = 1, slowMs = 0) {
  const frameMs = 1000 / fps;
  let ema = 0, done = 0;
  const detectAt = async (idx, ts) => {
    const b = performance.now();
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    if (slowMs) await new Promise(r => setTimeout(r, slowMs));
    const r = await detectSafe(vlm, 'VIDEO', (lm) => lm.detectForVideo(canvas, ts));
    const d = performance.now() - b;
    tm.detect += d; ema = ema ? ema * 0.7 + d * 0.3 : d;
    frames[idx] = toFrame(r); done++;
    if (ON_POSE && frames[idx]._p) { try { ON_POSE(idx, canvas, frames[idx]._p, fps); } catch (e) {} }
    if (done % 5 === 1) onProgress({ stage: 'pose', ratio: done / n, done, total: n });
  };
  let rate = opts_rate, streak = 0;
  const adapt = (jumped) => {
    if (jumped) { rate = Math.max(0.0625, rate * 0.5); streak = 0; }
    else if (++streak >= 15) { rate = Math.min(opts_rate, rate * 1.1); streak = 0; }
    video.playbackRate = rate;
  };
  tm.passes = [];
  for (let pass = 0; pass < 3; pass++) {
    const todo = []; for (let i = 0; i < n; i++) if (!frames[i]) todo.push(i);
    if (!todo.length) break;
    const lastTodo = todo[todo.length - 1], before = todo.length;
    const a0 = performance.now();
    await seek(video, Math.max(0, (first + todo[0] - 0.5) / fps));      // 첫 빈 프레임 바로 앞에서 시작
    tm.seek += performance.now() - a0;
    video.muted = true;
    video.playbackRate = rate;
    let last = todo[0] - 1;
    await new Promise((resolve) => {
      // 11-04: 감시 타이머가 회차를 끝낸 뒤 늦게 온 프레임 알림이 지난 시각으로 추적하면 MediaPipe 가 멈춤 (timestamp mismatch) → 끝난 회차는 무시
      let watchdog = null, closed = false;
      const arm = () => { clearTimeout(watchdog); watchdog = setTimeout(finish, 4000); };
      const finish = () => { closed = true; clearTimeout(watchdog); video.pause(); resolve(); };
      const cb = async (now, meta) => {
        if (closed) return;
        video.pause();
        // 11-02 밤: 멈춤이 늦게 들면 화면은 이미 다음 프레임 → 번호는 알림 시각(meta.mediaTime)이 아니라 멈춘 위치(currentTime)로
        //   (4 배속 시험: mediaTime 번호로는 그린 화면과 어긋나 릴리스가 0.6 s 밀림)
        const idx = Math.max(Math.round(meta.mediaTime * fps), Math.floor(video.currentTime * fps + 0.01)) - first;
        if (idx > lastTodo) { finish(); return; }
        if (idx > last && idx >= 0) {
          let jumped = false;
          for (let j = last + 1; j < idx; j++) if (!frames[j]) jumped = true;   // 사이에 빈 프레임을 건너뜀
          if (!frames[idx]) await detectAt(idx, Math.round(pass * 1e6 + idx * frameMs));
          if (closed) return;
          last = idx;
          adapt(jumped);
          if (idx >= lastTodo) { finish(); return; }
        }
        if (video.ended) { finish(); return; }
        arm();
        video.requestVideoFrameCallback(cb);
        video.play().catch(finish);
      };
      arm();
      video.requestVideoFrameCallback(cb);
      video.play().catch(finish);
    });
    const after = frames.filter(f => !f).length;
    tm.passes.push({ todo: before, filled: before - after, rate: +rate.toFixed(3), ema_ms: Math.round(ema) });
    if (after === before) break;                                          // 이번 회차에 하나도 못 채우면 그만
  }
  const rest = []; for (let i = 0; i < n; i++) if (!frames[i]) rest.push(i);
  tm.seek_fill = rest.length;
  for (const idx of rest) {                                               // 남은 것 = 위치 이동 (느리지만 몇 개)
    const a = performance.now();
    await seek(video, Math.min(dur - 1e-3, (first + idx + 0.5) / fps));
    tm.seek += performance.now() - a;
    await detectAt(idx, Math.round(9e6 + idx * frameMs));
  }
  video.playbackRate = 1;
}

const toFrame = (r) => {
  const p = r.landmarks && r.landmarks[0], w = SEND_WORLD && r.worldLandmarks && r.worldLandmarks[0];
  const f = { landmarks: p ? SEND_IDX.map(i => [+p[i].x.toFixed(5), +p[i].y.toFixed(5), +(p[i].visibility ?? 1).toFixed(2)]) : [] };
  if (p) Object.defineProperty(f, '_p', { value: p, enumerable: false });
  if (p && w && w.length === 33) f.w = WORLD_IDX.map(i => [+w[i].x.toFixed(3), +w[i].y.toFixed(3), +w[i].z.toFixed(3)]);   // 3D 에 쓰는 14 개만, mm
  return f;
};

// 종목 설정 → { extract, SEND_IDX }
//   profile = { sendIdx: [...], maxSec: 8, maxFrames: 450 | undefined, prescanMinSec: 3,
//               findWindow(S, duration) → { inSec, outSec, ... } | null,   window(clip) → [시작, 끝] (사전 검사 동작 구간),
//               check: { noun, fps, motion, side?, portrait? } (문구), onFile?(file) → Promise<{...}> (골프 임팩트 소리 등, 결과에 합침) }
export function createExtractor(P) {
  // 11-08 모델 한 곳 (/shared/models) · 11-26 추적·구간 찾기 = full 하나 (heavy·lite 뺌 — 3D 회전은 유형 사전이 보완)
  // 11-08 효율: ?v= = 모델 판 → 서버가 1 년 저장 허용 (모델 파일을 바꾸면 MODEL_V 도 바꿀 것) · 12-11 받는 곳 = modelBytes (github.io 먼저)
  const MODEL_V = '?v=mp0.10.14';
  const MODEL_URLS = { full: '/shared/models/pose_landmarker_full.task' + MODEL_V };   // 11-25 한 곳 · 11-26 heavy·lite 뺌 (세 종목 추적·구간 찾기 = full)
  // file → { fps, lmIdx, width, height, clipStart, clipEnd, clip, frames: [{ landmarks: [[x, y, visibility] × sendIdx] 또는 [], w? }], ... }
  async function extract(file, onProgress = () => {}, opts = {}) {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.preload = 'auto'; video.src = url;
    let vlm = null, ilm = null, vlmP = null, ilmP = null;
    fallbackLog.length = 0;
    SEND_WORLD = opts.world !== false;
    SEND_IDX = P.sendIdx;
    ON_POSE = typeof opts.onPose === 'function' ? opts.onPose : null;
    MODEL_URL = MODEL_URLS[opts.model || P.model] || MODEL_URLS.full;   // 11-26 종목 설정 model (골프 = full)
    const extraP = P.onFile ? P.onFile(file) : null;
    try {
      const tkGate = (P.gate && !opts.skipGate) ? await gateFile(file, video, P.gate) : null;   // 11-27 크기·길이·fps
      onProgress({ stage: 'model', ratio: 0 });
      const tA = performance.now(), sec = (a, b) => +((b - a) / 1000).toFixed(2);
      vlmP = makeLandmarker('VIDEO');                       // 서버처럼 영상마다 새 VIDEO 인스턴스
      try { if (video.readyState < 2) await once(video, 'loadeddata'); } catch (e) {
        throw new ExtractError('이 브라우저에서 영상을 열 수 없습니다. 다른 형식(mp4)으로 저장하거나 다른 브라우저로 시도해 주세요.',
          'This browser cannot open the video. Try saving it as mp4 or use another browser.', e);
      }
      let W = video.videoWidth, H = video.videoHeight; const dur = video.duration;
      if (!W || !H || !isFinite(dur) || dur <= 0) {        // 소리만 열리고 화면은 못 푼 경우 (예: PC Chrome 의 아이폰 HEVC .MOV)
        throw new ExtractError('이 브라우저가 영상 화면을 풀지 못합니다 (아이폰 HEVC 영상 등). 휴대폰에서 바로 하거나, 카메라 설정을 "높은 호환성"으로 찍은 영상을 써 주세요.',
          'This browser cannot decode the video picture (e.g. iPhone HEVC). Try on the phone itself, or record with the "Most Compatible" camera format.');
      }
      if (dur > P.prescanMinSec) ilmP = makeLandmarker('IMAGE', false, MODEL_URLS[opts.prescanModel || 'full']).catch(() => null);   // 11-26 구간 찾기 모델을 fps 재기·트랙 읽기와 같이 준비
      const usePlay = (opts.mode || 'play') !== 'seek' && 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
      // 11-26 WebCodecs (종목 설정 decode, opts.mode = 'decode' 면 강제 · 'play'·'seek' 이면 안 씀 = 예전 방식 시험용)
      let tk = null, decodeErr = null;
      const tB = performance.now();
      if ((!opts.mode && P.decode) || opts.mode === 'decode') {   // 종목 설정 decode: true 일 때만 (11-26 골프 먼저, 피칭·배팅은 나중에 — 사용자)
        try { tk = tkGate || await openTrack(file); } catch (e) { decodeErr = 'open: ' + String(e && e.message || e).slice(0, 120); }
      }
      const fps = (tk && trackFps(tk)) || await measureFps(video);
      // 11-26 화면 비율 고침: 골프존 나스모는 1280×960 장에 '16:9 로 늘려 보여 줘라' 표시 정보가 붙어 있음 → 브라우저가 1707×960 으로 늘려 사람이 옆으로 1.33 배
      //   → 서버 3D 어긋남 8.1 cm (2D 만) · 저장된 장 비율 (정사각 화소) 로 풀면 2.7 cm (01_research/app_rnd/decode_1126/case_server.py). 폰 영상은 원래 같은 비율이라 그대로
      let sarFix = null;
      if (tk && tk.config.codedWidth && tk.config.codedHeight) {
        const rot = Math.abs(tk.rotation) === 90, cw = rot ? tk.config.codedHeight : tk.config.codedWidth, ch = rot ? tk.config.codedWidth : tk.config.codedHeight;
        if (Math.abs(cw / ch - W / H) / (W / H) > 0.02) { sarFix = [W, H]; W = Math.round(H * cw / ch); }
      }
      const tC = performance.now();
      let clip = null, pc = null, scanMode = null, scanInfo = null, scanModelWait = null;
      if (dur > P.prescanMinSec) {
        const scanUrl = MODEL_URLS[opts.prescanModel || 'full'];   // 11-08 구간 찾기(초당 10 장, 대강의 움직임) = full 그대로 (heavy 는 추적만)          // 11-04 속도 시험: 구간 찾기(초당 10 장, 대강의 움직임)만 lite (기본 = 추적과 같은 모델)
        const tM = performance.now();
        ilm = { lm: (await ilmP) || await makeLandmarker('IMAGE', false, scanUrl), cpu: false, url: scanUrl }; ilmP = null;
        scanModelWait = +((performance.now() - tM) / 1000).toFixed(2);
        let sc = null;
        const sfps = P.prescanFps || PRESCAN_FPS, stop = opts.noScanStop ? null : (P.scanStop || null);   // 11-26 골프 = 초당 5 장 · 어드레스 찾으면 멈춤
        if (tk) {
          try { sc = await sampleScanDecode(ilm, file, tk, fps, W, H, dur, onProgress, sfps, stop); scanMode = 'decode'; }
          catch (e) { decodeErr = 'scan: ' + String(e && e.message || e).slice(0, 120); tk = null; }
        }
        if (!sc) { sc = await sampleScan(ilm, video, W, H, dur, onProgress, usePlay ? 'play' : 'seek', sfps, stop); scanMode = usePlay ? 'play' : 'seek'; }
        ilm.lm.close(); ilm = null;
        scanInfo = { fps: sfps, seen: sc.n, found_by: sc.found ? (sc.found.by || 'stop') : null };
        if (opts.keepScan) scanInfo.S = sc.S.map(q => ({ t: +q.t.toFixed(3), p: q.p.map(v => [+v.x.toFixed(4), +v.y.toFixed(4), +(v.visibility ?? 1).toFixed(2)]) }));   // 시험용 (연구 기준값 맞추기)
        clip = sc.found || (sc.S.length >= 5 ? P.findWindow(sc.S, dur) : null);
        if (typeof opts.onClip === 'function') { try { opts.onClip(clip, sc.S, W, H); } catch (e) {} }   // 11-26 구간이 정해진 때 (골프: 정면이면 RTMPose 미리 받기)
        pc = precheck(sc.S, sc.n, fps, W, H, clip ? P.window(clip) : [0, dur], !!clip, true, P.check);
        if (!pc.ok && !opts.skipPrecheck) throw failOf(pc);     // 오래 걸리는 관절 추적 전에 멈춤
      }
      if (ilmP) { ilmP.then(x => { try { x && x.close(); } catch (e) {} }); ilmP = null; }
      const tD = performance.now();
      const start = clip ? clip.inSec : 0;
      const end = clip ? clip.outSec : dur;
      vlm = { lm: await vlmP, cpu: false };
      const tE = performance.now();
      // 11-26 솎기 (사용자 "피칭·배팅 가볍게"): 종목 설정 maxFps 보다 1.25 배 넘게 빠른 영상(120·240 fps)은 k 장마다 한 장만 추적 → 추적 장 수 1/k.
      //   3D 는 60 fps 이하로 풂 (no-high-fps-3d), 서버에는 솎은 fps 로 보냄. 직접 풀기(WebCodecs) 가 있을 때만 (재생 방식은 장을 고를 수 없음)
      const kStep = (tk && P.maxFps && fps > P.maxFps * 1.25) ? Math.round(fps / P.maxFps) : 1;
      const fpsT = fps / kStep;
      const first = Math.round(start * fpsT);
      const n = Math.max(0, Math.min(Math.floor((end - start) * fpsT + 1e-6), Math.ceil(P.maxSec * fpsT), P.maxFrames || Infinity, Math.floor(dur * fpsT) - first));
      const s = Math.min(1, MAX_DIM / Math.max(W, H));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(W * s); canvas.height = Math.round(H * s);
      const ctx = canvas.getContext('2d');
      const frames = new Array(n).fill(null);
      const tm = { seek: 0, detect: 0 };
      const t0 = performance.now();
      let poseMode = usePlay ? 'play' : 'seek', decStats = null, decMissed = null;
      if (tk && n > 0) {
        try {
          await poseByDecode(file, tk, vlm, first, n, fpsT, canvas, ctx, frames, onProgress, tm, kStep);
          poseMode = 'decode'; decStats = { ...tk.stats, hw: tk.hw, codec: tk.codec, rot: tk.rotation };
        } catch (e) { decodeErr = 'pose: ' + String(e && e.message || e).slice(0, 120); }
        decMissed = frames.filter(f => !f).length;
        if (decMissed) {                                    // 풀다 빠진 장·실패 = 새 VIDEO 인식기로 재생 방식 (시각이 앞섰으니 새로)
          if (decMissed < n) { try { vlm.lm.close(); } catch (e) {} vlm = { lm: await makeLandmarker('VIDEO'), cpu: false }; }
          if (usePlay && kStep === 1) await poseByPlay(video, vlm, first, n, fpsT, dur, canvas, ctx, frames, onProgress, tm, opts.rate || 0.5, opts.slowMs || 0);
          else await poseBySeek(video, vlm, first, n, fpsT, dur, canvas, ctx, frames, onProgress, tm);   // 솎은 장은 위치 이동으로 채움
        }
      } else if (usePlay) await poseByPlay(video, vlm, first, n, fps, dur, canvas, ctx, frames, onProgress, tm, opts.rate || 0.5, opts.slowMs || 0);
      else await poseBySeek(video, vlm, first, n, fps, dur, canvas, ctx, frames, onProgress, tm);
      const missed = frames.filter(f => !f).length;
      for (let i = 0; i < n; i++) if (!frames[i]) frames[i] = { landmarks: [] };
      if (clip && P.afterPose) { try { Object.assign(clip, P.afterPose(frames, fpsT, first, clip) || {}); } catch (e) {} }   // 11-26 골프: 어드레스 구간이면 추적한 장으로 임팩트 추정
      if (!pc) {                                             // 짧은 영상(훑기 없음): 추적한 프레임으로 같은 검사
        const S2 = []; const st = Math.max(1, Math.round(fpsT / PRESCAN_FPS));
        for (let i = 0; i < n; i += st) if (frames[i]._p) S2.push({ t: i / fpsT, p: frames[i]._p });
        pc = precheck(S2, Math.ceil(n / st), fps, W, H, [0, n / fpsT], true, false, P.check);
        if (!pc.ok && !opts.skipPrecheck) throw failOf(pc);
      }
      onProgress({ stage: 'pose', ratio: 1, done: n, total: n });
      const tF = performance.now();
      const diag = {                                         // 시험 기록용 (폰 속도·fps 판정 확인)
        load_sec: sec(tA, tB), fps_sec: sec(tB, tC), clip_sec: sec(tC, tD), model_wait_sec: sec(tD, tE), pose_sec: sec(t0, tF),
        pose_ms_per_frame: n ? +((tF - t0) / n).toFixed(1) : null, total_sec: sec(tA, tF),
        mode: poseMode, sar_fix: sarFix, scan_mode: scanMode, scan: scanInfo, scan_model_wait: scanModelWait, decode_err: decodeErr, dec: decStats, fps_src: fps, stride: kStep, dec_missed: decMissed, passes: tm.passes, seek_fill: tm.seek_fill, seek_sec: +(tm.seek / 1000).toFixed(2), detect_sec: +(tm.detect / 1000).toFixed(2), missed,
        model: Object.keys(MODEL_URLS).find(k => MODEL_URLS[k] === MODEL_URL) || 'custom', delegate: { ...delegateUsed }, fallback: fallbackLog.slice(), duration: +dur.toFixed(3), n_frames: n, n_detected: frames.filter(f => f.landmarks.length).length
      };
      const out = { fps: fpsT, lmIdx: P.sendIdx, width: W, height: H, clipStart: first / fpsT, clipEnd: (first + n) / fpsT, clip, frames, extractSec: (tF - t0) / 1000, diag, precheck: pc };
      if (extraP) Object.assign(out, await extraP);
      return out;
    } catch (e) {
      if (e && typeof e === 'object') e.fallback = fallbackLog.slice();
      if (e instanceof ExtractError) throw e;
      // 11-04 밤: 업로드 분석은 꺼져 있음 → 지금 할 수 있는 길 (새로고침 · 다른 브라우저 · 다른 기기)
      throw new ExtractError('기기에서 자세 인식 중 오류가 났습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요. 계속되면 다른 브라우저(크롬·사파리)나 다른 기기에서 해 보세요.',
        'Pose tracking failed on this device. Reload the page and try again. If it keeps failing, try another browser (Chrome or Safari) or another device.', e);
    } finally {
      URL.revokeObjectURL(url);
      try { ilm && ilm.lm.close(); } catch (e) {}
      if (ilmP) ilmP.then(x => { try { x && x.close(); } catch (e) {} });
      try { (vlm ? vlm.lm : (vlmP && await vlmP.catch(() => null)))?.close(); } catch (e) {}
      video.removeAttribute('src'); video.load();
    }
  }
  return { extract, SEND_IDX: P.sendIdx };
}
