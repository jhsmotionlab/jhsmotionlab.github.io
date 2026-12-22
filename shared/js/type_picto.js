/* 11-11 유형 픽토그램 3D (캔버스) — 유형 보기 화면용 (세 종목 공통). 몸 모양 = shared/js/body_style.js (분석 3D 뷰어와 같음, 먼저 불러야 함)
   ★ 그리는 방식(바탕·틈·뒤쪽 옅게·잔상·손 빼기·바닥선)은 아래 STYLE 한 곳 → 고치면 피칭·배팅·골프 유형 보기가 함께 바뀜.
     유형 보기 말고 다른 화면도 이 그림체를 쓰려면 TypePicto.view + TypePicto.withTrail 을 그대로 부르면 됨.
   좌표 = x 홈 · y 1루 쪽 · z 위, 키 1 기준 (type_models frames3d). 종목마다 SKEL(뼈대 이름)만 바꿔 씀.
   쓰는 법: const v = TypePicto.view(canvas, {bg}); v.draw([{F:frame(14x3), col:'#38bdf8'}], cam, fit)  */
(function () {
  const STYLE = {
    bg: '#18203a', bgThumb: '#1b2439',    // 큰 그림·유형 버튼 바탕 (11-11 밤: 검정 → 남회색)
    gap: 0,                               // 앞뒤 겹치는 곳 틈 (바탕색 테두리 = 외곽선) — 11-12 0.013 → 0.009 → 0.004 → 0 (분석 3D 와 같게 테두리 없음)
    torso: 0.13,                          // 11-12 분석 3D 와 같게: 몸통 = 유형 색을 이만큼 어둡게 (뷰어 --torso #d3ddf1 / --body #f3f7ff)
    limb: 1.0,                            // 유형 보기만 팔다리 굵기 배율 (11-12 0.78 로 줄였다가 되돌림 — 사용자 뜻은 외곽선)
    dimMix: 0.38,                         // 뒤쪽 팔다리 = 바탕 쪽으로 이만큼 (반대편 팔·다리보다 0.03 넘게 멀 때)
    dimGap: 0.03,
    dimBack: false,                       // 11-12 사용자 '중간중간 어두워지는 효과 빼고' → 뒤쪽 팔다리 옅게 끔 (분석 3D 와 같음)
    ground: 'rgba(170,184,210,.20)',      // 바닥 타원 선
    trail: { n: 4, every: 4, col: [0.25, 0.15], dim: [0.45, 0.12], zoff: 2 },   // 잔상: 앞 순간 n 개 (every 표본 간격, 11-12 3 → 4), 바탕 쪽으로 col[0] + col[1]×k 만큼 옅게
    noHands: ['batting', 'golf'],         // 손 안 그림 (팔은 손목까지) — 배트·클럽 쥔 손이 흔들려 보임 (11-11 사용자)
  };
  const W = { gap: STYLE.gap };   // 몸 모양 숫자는 body_style.js
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit: a => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; },
    mid: (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
  };
  function hull(P) {   // 화면 2D 볼록 외곽 (단조 사슬)
    P = P.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of P.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  // 11-11 밤 사용자: 검은 바탕에서 너무 튐 → 채도 낮춘 연한 색 (유형 기본 색)
  const SOFT = ['#8ec5e6', '#e6c98a', '#93d3b6', '#e3a6c4', '#b7a8e6', '#e8b393', '#8fd0d6', '#c3d98f'];

  const SKEL = {   // 피칭 (type_models roto-types-1 joints)
    pitching: {
      legs: [['rear_hip', 'rear_knee', 'rear_ankle'], ['lead_hip', 'lead_knee', 'lead_ankle']],
      arms: [['shoulder', 'elbow', 'wrist', 'hand'], ['glove_shoulder', 'glove_elbow', 'glove_wrist', 'glove_hand']],
      hips: ['rear_hip', 'lead_hip'], shoulders: ['shoulder', 'glove_shoulder'],
    },
    golf: {   // 골프 (data/types/type_*.json, 뒤 = 오른손 골퍼 오른쪽, 조인트 이름 *_jc)
      legs: [['trail_hip', 'trail_knee_jc', 'trail_ankle_jc'], ['lead_hip', 'lead_knee_jc', 'lead_ankle_jc']],
      arms: [['trail_shoulder_jc', 'trail_elbow_jc', 'trail_wrist_jc', 'trail_hand_jc'], ['lead_shoulder_jc', 'lead_elbow_jc', 'lead_wrist_jc', 'lead_hand_jc']],
      hips: ['trail_hip', 'lead_hip'], shoulders: ['trail_shoulder_jc', 'lead_shoulder_jc'],
    },
    batting: {   // 배팅 (bat-roto-types-1, 뒤 = 우타 오른쪽)
      legs: [['rear_hip', 'rear_knee', 'rear_ankle'], ['lead_hip', 'lead_knee', 'lead_ankle']],
      arms: [['rear_shoulder', 'rear_elbow', 'rear_wrist', 'rear_hand'], ['lead_shoulder', 'lead_elbow', 'lead_wrist', 'lead_hand']],
      hips: ['rear_hip', 'lead_hip'], shoulders: ['rear_shoulder', 'lead_shoulder'],
    },
  };

  /* 카메라: az = 수평 돌림 (0 = 3루 쪽에서 봄, 홈이 오른쪽 · 90 = 투수 뒤에서), el = 내려다보는 각 */
  function basis(az, el) {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    const d = [Math.sin(a), Math.cos(a), 0], r = [Math.cos(a), -Math.sin(a), 0];
    return { r, d, ce: Math.cos(e), se: Math.sin(e) };
  }
  function proj(p, B) {   // → [화면 x, 화면 y(위 +), 깊이(클수록 멀리)]
    const pd = p[0] * B.d[0] + p[1] * B.d[1];
    return [p[0] * B.r[0] + p[1] * B.r[1], p[2] * B.ce + pd * B.se, pd * B.ce - p[2] * B.se];   // 11-11 고침: 위에서 내려다봄 (예전엔 부호가 반대 = 땅 아래에서 올려다봄 → 앞·뒤 보기에서 디딤발 높이가 틀어짐)
  }
  function shade(hex, k) {   // k < 0 = 어둡게(바탕 쪽으로), > 0 = 밝게
    const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
    const t = k < 0 ? 0 : 255, a = Math.abs(k);
    return 'rgb(' + c.map(v => Math.round(v + (t - v) * a)).join(',') + ')';
  }
  function mix(hex, bg, a) {   // 잔상: 바탕색 쪽으로 a 만큼 (불투명 → 겹쳐도 얼룩 없음)
    const p = h => { if (h[0] !== '#') return h.match(/\d+/g).slice(0, 3).map(Number); const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const c = p(hex), b = p(bg);
    return 'rgb(' + c.map((v, i) => Math.round(v + (b[i] - v) * a)).join(',') + ')';
  }

  /* 한 사람 → 그릴 조각 [{z, kind, …}] (z = 평균 깊이)
     11-11 사용자: 몸 모양 = 분석 3D(사용자 3D)와 같게 → shared/js/body_style.js 숫자를 그대로 씀 (모양 바꾸면 세 종목 3D·유형 보기 함께 바뀜)
     이 파일은 그리는 방식만: 유형 색 한 가지, 앞뒤 겹치는 곳 바탕색 틈, 뒤쪽 팔다리 옅게. 키 1 자료 → U = 1/1.8 */
  const BS = window.BodyStyle, U = 1 / 1.8;
  function order(sk) {   // 뷰어 관절 번호 순서 (0 뒤발목 … 5 앞발목, 6–9 팔, 10–13 반대팔)
    return [sk.legs[0][2], sk.legs[0][1], sk.legs[0][0], sk.legs[1][0], sk.legs[1][1], sk.legs[1][2]].concat(sk.arms[0], sk.arms[1]);
  }
  const CHAINS = [[0, 1, 2], [5, 4, 3], [9, 8, 7, 6], [13, 12, 11, 10]];   // 끝 → 몸쪽 (마지막 = 몸통에 붙는 관절)
  const CHAINS_NOHAND = [[0, 1, 2], [5, 4, 3], [8, 7, 6], [12, 11, 10]];   // 손 뺌 (손목까지)
  function radius(a, b, j) {   // 마디 a–b 에서 관절 j 쪽 반지름 (키 1 단위)
    const k = Math.min(a, b) + '-' + Math.max(a, b), c = BS.CONE[k];
    if (c) return (j === c[0] ? c[1] : c[2]) * U * STYLE.limb;
    return (BS.LIMB_W[a] + BS.LIMB_W[b]) / 2 * BS.LIMB_K / 2 * U * STYLE.limb;
  }
  function blob(a, ra, b, rb) {   // 두 원 → 외곽 (화면, 키 1 단위)
    const P = [];
    for (let k = 0; k < 18; k++) { const t = k / 18 * 2 * Math.PI; P.push([a[0] + ra * Math.cos(t), a[1] + ra * Math.sin(t)], [b[0] + rb * Math.cos(t), b[1] + rb * Math.sin(t)]); }
    return hull(P);
  }
  /* 11-12 분석 3D(motion_viewer drawBody)와 같은 순서: 팔다리 마디마다 몸통 축(골반–허리–어깨)의 가장 가까운 점보다
     카메라에 가까우면 몸통 위, 멀면 몸통 아래 → 뒤 마디(먼 것부터) · 몸통 · 앞 마디(먼 것부터) · 머리 */
  function limbFront(F, a, b, B) {
    const hm = V.mid(F[2], F[3]), sm = V.mid(F[6], F[10]), sp = F[14] || V.mid(hm, sm), AX = [[hm, sp], [sp, sm]];
    const near = p => { let bd = Infinity; for (const [u, v] of AX) { const uv = V.sub(v, u), t = Math.min(1, Math.max(0, V.dot(V.sub(p, u), uv) / V.dot(uv, uv))); bd = Math.min(bd, V.len(V.sub(p, V.add(u, V.mul(uv, t))))); } return bd; };
    const [pa, pb] = near(F[a]) < near(F[b]) ? [F[a], F[b]] : [F[b], F[a]], m = V.add(pa, V.mul(V.sub(pb, pa), .75));
    let q = hm, bd = Infinity;
    for (const [u, v] of AX) { const uv = V.sub(v, u), t = Math.min(1, Math.max(0, V.dot(V.sub(m, u), uv) / V.dot(uv, uv))), c = V.add(u, V.mul(uv, t)), d = V.len(V.sub(m, c)); if (d < bd) { bd = d; q = c; } }
    return proj(m, B)[2] < proj(q, B)[2];
  }
  function parts(F, idx, sk, B, col, dim, bg) {
    const F3 = order(sk).map(n => F[idx[n]]), P = F3.map(p => proj(p, B));
    const T = BS.torsoPolys(F3, p => proj(p, B), { u: U, ps: () => 1, zmin: -Infinity });
    // 뒤쪽 팔다리 = 반대편 팔·다리보다 멀 때만 옅게 (11-11: 몸통 깊이와 비교하면 앞으로 숙인 골프·배팅 자세에서 두 다리가 다 옅어짐)
    const CH = STYLE.noHands.includes(sk.sport) ? CHAINS_NOHAND : CHAINS, zc = CH.map(ch => ch.reduce((s, j) => s + P[j][2], 0) / ch.length);
    F3[14] = F3[14] || null;
    const segs = [];
    CH.forEach((ch, ci) => {
      const c = STYLE.dimBack && zc[ci] > zc[ci ^ 1] + STYLE.dimGap ? dim : col;   // 0↔1 다리, 2↔3 팔
      for (let i = 0; i + 1 < ch.length; i++) {
        const a = ch[i], b = ch[i + 1];
        const ra = radius(a, b, a), rb = radius(a, b, b);
        if (Math.min(a, b) + '-' + Math.max(a, b) === '1-2' || Math.min(a, b) + '-' + Math.max(a, b) === '3-4') {   // 허벅지 = 한 마디 (예전 그대로)
          segs.push({ a: P[a], ra, b: P[b], rb, z: (P[a][2] + P[b][2]) / 2, front: limbFront(F3, a, b, B), col: c }); continue; }
        // 12-22 팔·종아리 = 토막마다 앞뒤 (BodyStyle.limbRuns, 앱 3D 뷰어와 같음 — 머리 뒤로 넘어가는 팔이 몸 앞에 그려지던 것)
        for (const r of BS.limbRuns(F3, a, b, p => proj(p, B)[2])) {
          const at = k => proj(V.add(F3[a], V.mul(V.sub(F3[b], F3[a]), k)), B), pa = at(r.k0), pb = at(r.k1);
          segs.push({ a: pa, ra: ra + (rb - ra) * r.k0, b: pb, rb: ra + (rb - ra) * r.k1, z: (pa[2] + pb[2]) / 2, front: r.front, col: c });
        }
      }
    });
    const far = (u, v) => v.z - u.z;
    const head = proj(BS.headPos(F3, U), B), hb = BS.headBehind(F3, p => proj(p, B), { u: U, ps: () => 1 });   // 12-22 앞 어깨에 가리면 머리 = 몸통 뒤
    return { hb, back: segs.filter(s => !s.front).sort(far), front: segs.filter(s => s.front).sort(far),
      torso: T.polys, tcol: mix(col, '#000000', STYLE.torso), head, hr: BS.HEAD_R * U, col };
  }

  function view(canvas, opt) {
    opt = opt || {};
    const ctx = canvas.getContext('2d');
    let dpr = 1, cw = 0, ch = 0;
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const r = canvas.getBoundingClientRect();
      cw = Math.max(1, Math.round(r.width)); ch = Math.max(1, Math.round(r.height));
      if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) { canvas.width = cw * dpr; canvas.height = ch * dpr; }
    }
    /* fit = {x0, x1, y0, y1} (화면 좌표 범위, 키 1 기준) → 칸에 맞춤 */
    function draw(people, cam, fit, extra) {
      size();
      const bg = opt.bg || STYLE.bg;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch);
      const pad = opt.pad != null ? opt.pad : 0.04;   // 12-19 칸 여백 (유형 갤러리 cfg.pad)
      const s = Math.min(cw * (1 - 2 * pad) / (fit.x1 - fit.x0), ch * (1 - 2 * pad) / (fit.y1 - fit.y0));
      const ox = cw / 2 - s * (fit.x0 + fit.x1) / 2, oy = ch / 2 + s * (fit.y0 + fit.y1) / 2;
      const X = p => ox + p[0] * s, Y = p => oy - p[1] * s;
      const B = basis(cam.az, cam.el);
      // 땅: 원점(디딤발) 둘레 얇은 타원 · opt.mound = 마운드 경사 (투수판 앞 0.152 m 부터 1/12 로 내려가 1.981 m 에서 평평, 키 1.8 m 기준) → 디딤발이 경사 위에 놓임
      ctx.strokeStyle = opt.ground || STYLE.ground; ctx.lineWidth = 1;
      const GE = opt.groundE || { cx: 0.5, rx: 0.9, ry: 0.45 };   // 바닥 타원 (가운데 x · 반지름), 종목 설정
      const gz = x => opt.mound ? -Math.min(Math.max(x - 0.152 / 1.8, 0), 1.829 / 1.8) / 12 : 0;
      ctx.beginPath();
      for (let k = 0; k <= 48; k++) {
        const a = k / 48 * 2 * Math.PI, gx = GE.cx + GE.rx * Math.cos(a), g = proj([gx, GE.ry * Math.sin(a), gz(gx)], B);
        k ? ctx.lineTo(X(g), Y(g)) : ctx.moveTo(X(g), Y(g));
      }
      ctx.stroke();
      // 사람마다 통째로 (잔상 = zoff 큰 것 먼저 → 지금 순간이 맨 위), 사람 안은 분석 3D 와 같은 순서
      const people2 = people.map(pp => {
        const sk = pp.sk || SKEL.pitching, col = pp.col, dim = pp.dim || mix(col, bg, STYLE.dimMix);   // 뒤쪽 팔다리 = 바탕 쪽으로 옅게
        return Object.assign(parts(pp.F, pp.idx, sk, B, col, dim, bg), { zo: pp.zoff || 0 });
      }).sort((a, b) => b.zo - a.zo);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const poly = P => { ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))); ctx.closePath(); ctx.fill(); };
      const seg = q => { ctx.fillStyle = q.col; poly(blob(q.a, q.ra, q.b, q.rb)); };
      for (const pp of people2) {
        pp.back.forEach(seg);
        const hd = () => { ctx.fillStyle = BS.mix(pp.col, pp.tcol); ctx.beginPath(); ctx.arc(X(pp.head), Y(pp.head), pp.hr * s, 0, 2 * Math.PI); ctx.fill(); };
        if (pp.hb) hd();
        ctx.fillStyle = pp.tcol; ctx.beginPath(); for (const P of pp.torso) { P.forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))); ctx.closePath(); } ctx.fill('nonzero');
        pp.front.forEach(seg);
        if (!pp.hb) hd();
      }
      if (extra) extra(ctx, { X, Y, s, B, proj, cw, ch });
    }
    /* 동작 전체가 들어가는 화면 범위 (여러 사람 frames 목록) */
    function bounds(framesList, cam) {
      const B = basis(cam.az, cam.el);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      framesList.forEach(FR => FR.forEach(F => F.forEach(p => {
        const q = proj(p, B); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
      })));
      const m = 0.07;   // 팔다리 두께 여유 (머리는 어깨 위 ~0.19 → 위쪽은 최소 1.05)
      return { x0: x0 - m, x1: x1 + m, y0: Math.min(y0 - m, -0.05), y1: Math.max(y1 + m, 1.05 * B.ce) };
    }
    return { draw, bounds, size };
  }

  /* 잔상 포함 사람 목록: frameAt(u) = 표본 위치 u 의 프레임, base = {idx, sk, col, bg} → view.draw 에 그대로 */
  function withTrail(frameAt, u, base, on) {
    const T = STYLE.trail, bg = base.bg || STYLE.bg, out = [];
    if (on !== false) for (let k = T.n; k >= 1; k--) {
      const uk = u - k * T.every; if (uk < 0) continue;
      out.push({ F: frameAt(uk), idx: base.idx, sk: base.sk, col: mix(base.col, bg, T.col[0] + T.col[1] * k), dim: mix(base.col, bg, T.dim[0] + T.dim[1] * k), zoff: T.zoff + k });
    }
    out.push({ F: frameAt(u), idx: base.idx, sk: base.sk, col: base.col });
    return out;
  }
  Object.keys(SKEL).forEach(k => { SKEL[k].sport = k; });
  window.TypePicto = { view, withTrail, STYLE, SKEL, shade, mix, W, SOFT };
})();
