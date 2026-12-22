/* 11-11 몸 모양 공통 (세 종목 3D 뷰어 motion_viewer.html · 유형 보기 type_picto.js 가 같이 씀)
   ★ 몸 모양(몸통 단면·어깨·팔다리 굵기·머리)을 바꿀 땐 이 파일만 고치면 피칭·배팅·골프 3D 와 유형 보기가 함께 바뀜.
     (그리는 방식 — 색·틈·원근 — 은 각 화면 몫. 사용자가 그린 모양을 받으면 RINGS·CAP·CONE·LIMB_W 숫자로 옮겨 넣음)
   단위 = 미터 (키 ~1.8 m 사람). 키 1 로 맞춘 자료(유형 모델)는 opt.u = 1 / 1.8 로 줄여 씀.
   관절 번호 = 뷰어 순서: 0 뒤발목 1 뒤무릎 2 뒤엉덩이 3 앞엉덩이 4 앞무릎 5 앞발목 6 어깨 7 팔꿈치 8 손목 9 손 10–13 반대팔 14 허리(없으면 가운데) */
(function () {
  const S = {
    ver: '20261111',
    // 몸통 단면 아래→위: [기준('hm' 골반 가운데 · 'sp' 허리 · 'sm' 어깨 가운데 · [a,b,k] 두 점 사이), 위로 옮김(m), 좌우축('h' 골반 · 's' 어깨 · 'm' 둘 평균), 반너비 {hw 배수 | sw 배수 | 둘 중 큰 값}, 반두께(m)]
    RINGS: [
      ['hm', -.10, 'h', { hw: .6 }, .06], ['hm', -.065, 'h', { hw: 1.1 }, .09], ['hm', -.025, 'h', { hw: 1.35 }, .105],
      ['hm', 0, 'h', { hw: 1.4 }, .11], [['hm', 'sp', .6], 0, 'h', { hw: 1.25 }, .10], ['sp', 0, 'm', { hw: 1.1, sw: .62 }, .10],
      [['sp', 'sm', .55], 0, 's', { sw: .92 }, .125], [['sp', 'sm', .85], 0, 's', { sw: .95 }, .11], ['sm', .01, 's', { sw: .92 }, .095],
      ['sm', .04, 's', { sw: .78 }, .08], ['sm', .065, 's', { sw: .5 }, .06]],
    LIFT: .03,          // 덩어리 전체를 올림 (엉덩이 처져 보이지 않게)
    RING_N: 18,         // 단면 점 수
    TOP: 7,             // 이 단면부터 위는 어깨 끝 원과 한 덩어리 (어깨를 감쌈)
    CAP: { r: .062, up: .015, n: 16 },   // 어깨 끝 원 (위팔 콘 몸쪽 끝과 같은 크기)
    CONE: { '1-2': [2, .09, .062], '3-4': [3, .09, .062], '6-7': [6, .062, .04], '10-11': [10, .062, .04] },   // 허벅지·위팔 = 잘린 콘 [몸쪽 관절, 몸쪽 반지름, 끝 반지름]
    LIMB_W: { 0: .085, 1: .09, 2: .11, 3: .11, 4: .09, 5: .075, 6: .07, 7: .06, 8: .05, 9: .045, 10: .07, 11: .06, 12: .05, 13: .045, 14: .12 },   // 나머지 팔다리 굵기 = 두 관절 평균 × LIMB_K
    LIMB_K: 1.5,
    HEAD_R: .105, HEAD_UP: .25, HEAD_DZ: .04,          // 머리 = 어깨 가운데에서 허리→어깨 방향 HEAD_UP, 반지름 HEAD_R
    // 11-11 사용자 "3D 뷰어 분석 선분이 강함 → 가늘게": 뷰어 위 덧그림 선 굵기 (화면 px, 유형 뼈대·점은 몸 크기 배율 kz 를 곱함)
    LINE: { ghost: 1.0, ghostDot: 2.3, ghostHead: 1.4, diff: 1.2, diffDot: 3.2, rel: 1.2 },   // diffDot = 차이 표시 내 관절 점 반지름 (11-11: 번호·고리 대신)
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
  function hull(P) {
    P = P.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of P.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  /* 몸통 → 화면 다각형 여러 개 (nonzero 로 한 번에 채움)
     F = 관절 배열 (뷰어 번호) · proj(p) → [화면 x, 화면 y, 깊이, …] · opt = { u: 크기 배율(기본 1), ps(p): 화면 단위/미터 (어깨 원), zmin: 이보다 가까운 점은 버림 (기본 .1) } */
  function torsoPolys(F, proj, opt) {
    opt = opt || {};
    const u = opt.u || 1, ps = opt.ps || (p => p[3]), zmin = opt.zmin === undefined ? .1 : opt.zmin;
    const hm = mul(add(F[2], F[3]), .5), sm = mul(add(F[6], F[10]), .5), sp = F[14] || mul(add(hm, sm), .5);
    const upv = unit(sub(sm, hm));
    const flat = v => unit(sub(v, mul(upv, dot(v, upv))));
    const X = { h: flat(sub(F[3], F[2])), s: flat(sub(F[10], F[6])) }; X.m = unit(add(X.h, X.s));
    const hw = Math.hypot(...sub(F[3], F[2])) / 2, sw = Math.hypot(...sub(F[10], F[6])) / 2;
    const P = { hm, sm, sp }, at = (a, b, k) => add(a, mul(sub(b, a), k));
    const base = b => Array.isArray(b) ? at(P[b[0]], P[b[1]], b[2]) : P[b];
    const ringPts = S.RINGS.map(([b, dz, ax, w, d]) => {
      const c = add(base(b), mul(upv, (dz + S.LIFT) * u)), x = X[ax], y = unit(cross(upv, x));
      const rw = Math.max(w.hw ? hw * w.hw : 0, w.sw ? sw * w.sw : 0), rd = d * u, pts = [];
      for (let k = 0; k < S.RING_N; k++) { const a = k / S.RING_N * 2 * Math.PI; const p = proj(add(c, add(mul(x, rw * Math.cos(a)), mul(y, rd * Math.sin(a))))); if (p[2] > zmin) pts.push(p); }
      return pts;
    });
    const polys = [];
    for (let r = 0; r + 1 <= S.TOP; r++) polys.push(hull(ringPts[r].concat(ringPts[r + 1])));   // 이웃 단면끼리 → 허리 잘록함 유지
    const cap = [6, 10].flatMap(j => { const p = proj(add(F[j], mul(upv, S.CAP.up * u))), r = S.CAP.r * u * ps(p);
      return p[2] > zmin ? Array.from({ length: S.CAP.n }, (_, k) => [p[0] + r * Math.cos(k * 2 * Math.PI / S.CAP.n), p[1] + r * Math.sin(k * 2 * Math.PI / S.CAP.n)]) : []; });
    polys.push(hull(ringPts.slice(S.TOP).flat().concat(cap)));
    return { polys, caps: [], z: proj(sp)[2] };
  }
  /* 머리 가운데 (3D) */
  function headPos(F, u) {
    if (F.head) return F.head;   // 12-22 자료에 머리 자리가 있으면 그대로 (골프 무게중심: 센서 허리점이 가슴 중간이라 규칙 머리가 크게 흔들림)
    const sh = mul(add(F[6], F[10]), .5), hp = F[14] || mul(add(F[2], F[3]), .5);
    const d = sub(sh, hp), l = Math.hypot(...d) || 1; return add(sh, mul(d, S.HEAD_UP * (u || 1) / l));
  }
  /* 12-22 머리가 몸통 판 뒤인지 (사용자: 머리·몸통 그리는 순서) — 어느 어깨가 머리보다 카메라에 HEAD_DZ 넘게 가깝고 화면에서 머리와 겹치면 뒤
     proj(p) → [x, y, 깊이(클수록 멂), (1 m 당 px)] · o.u = 몸 단위 배율 (headPos 와 같음) · o.ps(p) = 1 m 당 px (없으면 p[3]) */
  function headBehind(F, proj, o) {
    o = o || {}; const u = o.u || 1, h = proj(headPos(F, o.u)), ps = o.ps ? o.ps(h) : h[3];
    for (const j of [6, 10]) { if (!F[j]) continue; const s = proj(F[j]);
      if (s[2] < h[2] - S.HEAD_DZ * u && Math.hypot(s[0] - h[0], s[1] - h[1]) < (S.HEAD_R + S.CAP.r) * u * ps) return true; }
    return false;
  }
  /* 12-22 머리 색 = 팔다리 색과 몸통 색의 가운데 (사용자) · #rrggbb 아니면 a 그대로 */
  function mix(a, b, t) {
    const P = c => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const x = P(a), y = P(b); if (!x || !y) return a; t = t == null ? .5 : t;
    return '#' + x.map((v, k) => Math.round(v + (y[k] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  /* 화면 콘 (허벅지·위팔): j0 몸쪽 [x,y], r0, j1 끝, r1 → ctx 경로 */
  function conePath(ctx, j0, r0, j1, r1) {
    const dx = j1[0] - j0[0], dy = j1[1] - j0[1], d = Math.hypot(dx, dy);
    ctx.beginPath();
    if (d <= Math.abs(r0 - r1)) ctx.arc(j0[0], j0[1], Math.max(r0, r1), 0, 7);
    else { const an = Math.atan2(dy, dx), f = Math.acos((r0 - r1) / d);
      ctx.arc(j1[0], j1[1], r1, an - f, an + f); ctx.arc(j0[0], j0[1], r0, an + f, an - f + 2 * Math.PI); ctx.closePath(); }
  }
  /* 12-22 팔다리 앞뒤 (사용자 '몸통에 가려져야 하는데 몸 앞에'): 마디 a–b 를 n 토막으로 나눠 토막 가운데가 몸통 축 (골반 가운데–허리–어깨 가운데) 의
     가장 가까운 점보다 카메라에 가까우면 앞 → 이웃한 같은 판정끼리 묶어 [{ k0, k1, front }] (k = a 에서 b 쪽 비율)
     depth(p) = 깊이 (클수록 멂) · 대부분 한 묶음 [0, 1] 이라 예전처럼 한 번에 그려짐, 골프 피니시 뒷위팔처럼 머리 뒤로 넘어가는 마디만 나뉨 */
  function axisNear(F, m) {
    const hm = mul(add(F[2], F[3]), .5), sm = mul(add(F[6], F[10]), .5), sp = F[14] || mul(add(hm, sm), .5);
    let q = hm, bd = Infinity;
    for (const [u, v] of [[hm, sp], [sp, sm]]) { const uv = sub(v, u), t = Math.min(1, Math.max(0, dot(sub(m, u), uv) / (dot(uv, uv) || 1))), c = add(u, mul(uv, t)), d = Math.hypot(...sub(m, c)); if (d < bd) { bd = d; q = c; } }
    return q;
  }
  function limbRuns(F, a, b, depth, n) {
    n = n || 3; const runs = [], fl = [];
    for (let i = 0; i < n; i++) { const m = add(F[a], mul(sub(F[b], F[a]), (i + .5) / n)); fl.push(depth(m) < depth(axisNear(F, m))); }
    // 12-22 사용자 '어깨가 계속 나오네': 어깨에 붙은 토막은 옆 토막 판정을 따름 (어깨 근처는 몸통 축과 깊이가 비슷해 혼자 앞으로 나와 혹처럼 보임)
    if (n > 1) { if (a === 6 || a === 10) fl[0] = fl[1]; if (b === 6 || b === 10) fl[n - 1] = fl[n - 2]; }
    for (let i = 0; i < n; i++) { const last = runs[runs.length - 1];
      if (last && last.front === fl[i]) last.k1 = (i + 1) / n; else runs.push({ k0: i / n, k1: (i + 1) / n, front: fl[i] }); }
    return runs;
  }
  S.axisNear = axisNear; S.limbRuns = limbRuns;
  S.torsoPolys = torsoPolys; S.headPos = headPos; S.headBehind = headBehind; S.mix = mix; S.conePath = conePath; S.hull = hull;
  window.BodyStyle = S;
})();
