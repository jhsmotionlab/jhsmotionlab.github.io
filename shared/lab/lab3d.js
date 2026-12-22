/* 12-02 랩 게임 공통 3D (캔버스 2D 투영) — lab.html 의 방·몸 그리기를 게임 페이지가 같이 쓰려고 옮겨 놓은 것
   좌표: x = 던지는/거울 쪽, y = 옆, z = 위 · 원점 = 거울 아래 가운데 (mirror_*.json 과 같음)
   lab.html 은 아직 자기 코드를 그대로 씀 (운영 화면이라 건드리지 않음) — 고칠 때 둘 다 볼 것
   몸 모양 = shared/js/body_style.js (BodyStyle) 필요 */
(function () {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const C = { body: '#f3f7ff', arm: '#ffd23f', torso: '#d3ddf1', grid: '#2c4a86', axis: '#ffb000', w1: '#3fa9c4', w2: '#4f7dff', mir: '#ff5ad2', cam: '#ff5050' };
  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 14], [3, 14], [14, 6], [14, 10], [6, 10], [10, 11], [11, 12], [6, 7], [7, 8]];
  const TORSO_BONES = new Set(['2-3', '2-14', '3-14', '14-6', '14-10', '6-10']), THIGH = new Set(['1-2', '3-4']);
  const BW = { '1-2': .15, '3-4': .15, '0-1': .15, '4-5': .15, '6-7': .10, '10-11': .10, '7-8': .10, '11-12': .10 };

  function create(cv, opt) {
    opt = opt || {};
    const ctx = cv.getContext('2d');
    const V = { yaw: 1.57, pitch: .12, dist: 5.2, target: [0, 0, .85], FK: 1.3, CAM: null, W: 0, H: 0, ORTHO: !!opt.ortho };   // 12-09 ORTHO = 원근 없이 (크기 = 과녁 거리 기준 고정, 깊이는 순서용)
    const ARM = opt.arm ? new Set(['6-7', '7-8']) : new Set();
    function size() { const d = devicePixelRatio || 1; cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); V.W = cv.clientWidth; V.H = cv.clientHeight; }
    function camPos() { const cp = Math.cos(V.pitch); return [V.target[0] + V.dist * cp * Math.cos(V.yaw + Math.PI), V.target[1] + V.dist * cp * Math.sin(V.yaw + Math.PI), V.target[2] + V.dist * Math.sin(V.pitch)]; }
    function lookFrom(cam) { const d = sub(cam, V.target); V.dist = Math.hypot(...d); V.yaw = Math.atan2(d[1], d[0]) - Math.PI; V.pitch = Math.asin(d[2] / V.dist); }
    function setCam() {
      const cam = camPos(), fwd = sub(V.target, cam), fl = Math.hypot(...fwd); fwd[0] /= fl; fwd[1] /= fl; fwd[2] /= fl;
      let right = [fwd[1], -fwd[0], 0]; const rl = Math.hypot(...right); right = rl < 1e-6 ? [0, -1, 0] : right.map(v => v / rl);
      const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
      V.CAM = { cam, fwd, right, up, w: cv.clientWidth, h: cv.clientHeight, f: Math.min(cv.clientWidth, cv.clientHeight) * V.FK };
    }
    function proj(p) {   // → [화면 x, 화면 y, 깊이, 1 m 당 픽셀]
      const C_ = V.CAM, v = sub(p, C_.cam), z = dot(v, C_.fwd);
      if (V.ORTHO) { const s = C_.f / V.dist; return [C_.w / 2 + s * dot(v, C_.right), C_.h * .5 - s * dot(v, C_.up), z + 50, s]; }   // 깊이 +50 = 잘림 없음 (순서는 그대로)
      return [C_.w / 2 + C_.f * dot(v, C_.right) / z, C_.h * .5 - C_.f * dot(v, C_.up) / z, z, C_.f / z];
    }
    function ray(sx, sy) {   // 화면 점 → 카메라에서 나가는 방향 (단위 벡터)
      const C_ = V.CAM, a = (sx - C_.w / 2) / C_.f, b = -(sy - C_.h * .5) / C_.f;
      const d = add(C_.fwd, add(mul(C_.right, a), mul(C_.up, b))), l = Math.hypot(...d); return d.map(v => v / l);
    }
    function line(a, b) {
      let p = proj(a), q = proj(b); if (p[2] <= .1 && q[2] <= .1) return;
      if (p[2] <= .1 || q[2] <= .1) { const s = (.12 - p[2]) / (q[2] - p[2]), m = proj(a.map((v, c) => v + (b[c] - v) * s)); if (p[2] <= .1) p = m; else q = m; }
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    function poly(P, fill, stroke, lw) {   // 3D 다각형 (모든 점이 카메라 앞일 때만)
      const q = P.map(proj); if (q.some(p => p[2] <= .1)) return false;
      ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); } return true;
    }
    function wall(a, b, col) {
      ctx.strokeStyle = col; ctx.globalAlpha = .35; ctx.lineWidth = 1; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / .5);
      for (let hh = 0; hh <= 2.501; hh += .5) line([a[0], a[1], hh], [b[0], b[1], hh]);
      for (let i = 0; i <= n; i++) { const s = i / n, p = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]; line([p[0], p[1], 0], [p[0], p[1], 2.5]); }
      ctx.globalAlpha = 1;
    }
    // ---- 거울 방 (mirror_*.json 의 room · mirror_wh) ----
    let R = null, MWH = null;
    function setRoom(room, mirror_wh) { R = room; MWH = mirror_wh; }
    function mirrorQuad() { const m0 = R.mirror[0], m1 = R.mirror[1], H = MWH[1]; return [[m0[0], m0[1], 0], [m1[0], m1[1], 0], [m1[0], m1[1], H], [m0[0], m0[1], H]]; }
    function mirrorN() { const m0 = R.mirror[0], m1 = R.mirror[1]; const n = [-(m1[1] - m0[1]), m1[0] - m0[0], 0], l = Math.hypot(...n); return n.map(v => v / l); }
    function reflect(F) { const m0 = R.mirror[0], n = mirrorN(); return F.map(p => sub(p, mul(n, 2 * dot(sub(p, m0), n)))); }
    function sameSide(a, b) { const m0 = R.mirror[0], n = mirrorN(); return dot(sub(a, m0), n) * dot(sub(b, m0), n) > 0; }
    function drawRoom(F, showMirror, bodyOpt) {
      for (let k = -4; k <= 1.001; k += .5) { ctx.strokeStyle = Math.abs(k) < 1e-6 ? C.axis : C.grid; ctx.lineWidth = Math.abs(k) < 1e-6 ? 2 : 1; line([k, -1.5, 0], [k, 1.5, 0]); }
      for (let k = -1.5; k <= 1.501; k += .5) { ctx.strokeStyle = Math.abs(k) < 1e-6 ? C.axis : C.grid; ctx.lineWidth = Math.abs(k) < 1e-6 ? 2 : 1; line([-4, k, 0], [1, k, 0]); }
      if (R.far) wall(R.far[0], R.far[1], C.w1); if (R.right) wall(R.right[0], R.right[1], C.w2);
      const q = mirrorQuad().map(proj);
      if (q.every(p => p[2] > .1)) {
        ctx.fillStyle = 'rgba(170,200,255,.10)'; ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
        if (showMirror && F && sameSide(V.CAM.cam, mul(add(F[2], F[3]), .5))) { ctx.save(); ctx.clip(); ctx.globalAlpha = .55; drawBody(reflect(F), bodyOpt); ctx.restore(); }
        ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.strokeStyle = C.mir; ctx.lineWidth = 2; ctx.stroke();
      }
      const c = proj(R.cam); if (c[2] > .1) { ctx.fillStyle = C.cam; const s = Math.max(4, .08 * c[3]); ctx.fillRect(c[0] - s / 2, c[1] - s, s, s * 2); }
    }
    // ---- 몸 (앱 3D 뷰어와 같은 모양). 관절: 0 뒤발목 1 뒤무릎 2·3 엉덩이 4 앞무릎 5 앞발목 6–9 던지는 팔 10–13 반대팔 14 허리 ----
    function axisNear(F, m) {   // 몸통 축 (골반 가운데 → 허리 → 어깨 가운데) 에서 m 에 가장 가까운 점
      const hm = mul(add(F[2], F[3]), .5), sm = mul(add(F[6], F[10]), .5), sp = F[14] || mul(add(hm, sm), .5);
      let q = hm, bd = 1e9; for (const [u, v] of [[hm, sp], [sp, sm]]) { const uv = sub(v, u), s = Math.min(1, Math.max(0, dot(sub(m, u), uv) / dot(uv, uv))), c = add(u, mul(uv, s)), d = Math.hypot(...sub(m, c)); if (d < bd) { bd = d; q = c; } }
      return { q, d: bd };
    }
    function limbFront(F, a, b) {
      const [pa, pb] = axisNear(F, F[a]).d < axisNear(F, F[b]).d ? [F[a], F[b]] : [F[b], F[a]], m = add(pa, mul(sub(pb, pa), .75));
      return proj(m)[2] < proj(axisNear(F, m).q)[2];
    }
    // 12-03 앞뒤 가림 고침: 머리도 깊이 순서에 넣음 (전엔 맨 마지막 → 머리 앞 팔을 덮음) · o.extra = 몸과 같이 깊이로 그릴 것
    //   [{ p: 3D 가운데 점, draw: () => {} }] (채·배트를 몇 토막으로) — 몸통 뒤/앞은 팔다리와 같은 기준 (몸통 축 가장 가까운 점보다 먼지)
    function drawBody(F, o) {   // o.color · o.arm (색 바꾼 유령 몸) · o.extra
      o = o || {};
      const body = o.color || C.body, torso = o.torso || C.torso, arm = o.arm || C.arm;
      const SC = proj(mul(add(F[2], F[3]), .5))[3];
      ctx.lineCap = 'round';
      // 12-22 사용자 '몸통에 가려져야 하는데 몸 앞에': 팔·종아리 등은 세 토막마다 앞뒤 따로 (BodyStyle.limbRuns, 같은 판정끼리 묶음) (골프 피니시 뒷위팔 = 어깨 쪽만 앞, 머리 뒤로 넘어간 쪽은 뒤) · 허벅지는 그대로 한 마디
      const segs = BONES.filter(([a, b]) => !TORSO_BONES.has(a + '-' + b)).flatMap(([a, b]) => {
        if (THIGH.has(a + '-' + b)) { const pa = proj(F[a]), pb = proj(F[b]); return [{ a, b, pa, pb, z: (pa[2] + pb[2]) / 2, front: limbFront(F, a, b) }]; }
        const P = k => add(F[a], mul(sub(F[b], F[a]), k));
        return BodyStyle.limbRuns(F, a, b, p => proj(p)[2]).map(r => { const pa = proj(P(r.k0)), pb = proj(P(r.k1)); return { a, b, pa, pb, z: (pa[2] + pb[2]) / 2, front: r.front }; }); });
      const limb = s => { const key = s.a + '-' + s.b; ctx.strokeStyle = ARM.has(key) ? arm : body;
        ctx.lineWidth = Math.max(2, (BW[key] || (BodyStyle.LIMB_W[s.a] + BodyStyle.LIMB_W[s.b]) / 2 * BodyStyle.LIMB_K) * SC);
        ctx.beginPath(); ctx.moveTo(s.pa[0], s.pa[1]); ctx.lineTo(s.pb[0], s.pb[1]); ctx.stroke(); };
      const far = (u, v) => v.z - u.z;
      const back = segs.filter(s => !s.front || THIGH.has(s.a + '-' + s.b));
      const ex = (o.extra || []).map(e => { const z = proj(e.p)[2]; return { z, front: z < proj(axisNear(F, e.p).q)[2], draw: e.draw }; });
      const h = proj(BodyStyle.headPos(F)), hb = BodyStyle.headBehind(F, proj), hcol = BodyStyle.mix(body, torso);   // 12-22 머리 = 앞 어깨에 가리면 몸통 뒤 · 색 = 팔다리·몸통 가운데
      const HD = { z: h[2], draw: () => { ctx.fillStyle = hcol; ctx.beginPath(); ctx.arc(h[0], h[1], BodyStyle.HEAD_R * SC, 0, 7); ctx.fill(); } };
      back.map(s => ({ z: s.z, draw: () => limb(s) })).concat(ex.filter(e => !e.front), hb ? [HD] : []).sort(far).forEach(e => e.draw());
      const TP = BodyStyle.torsoPolys(F, proj, { ps: () => SC });
      ctx.beginPath(); for (const P of TP.polys) { P.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
      ctx.lineJoin = 'round'; ctx.fillStyle = torso; ctx.fill('nonzero');
      const FR = segs.filter(s => s.front && !back.includes(s)).map(s => ({ z: s.z, draw: () => limb(s) }));
      for (const s of segs.filter(s => s.front && THIGH.has(s.a + '-' + s.b))) { const [hp, kn] = s.a === 2 || s.a === 3 ? [F[s.a], F[s.b]] : [F[s.b], F[s.a]];
        FR.push({ z: s.z, draw: () => { const m = proj(add(hp, mul(sub(kn, hp), .35))), q = proj(kn); ctx.strokeStyle = body; ctx.lineWidth = Math.max(2, BW['1-2'] * SC); ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } }); }
      if (!hb) FR.push(HD);
      FR.concat(ex.filter(e => e.front)).sort(far).forEach(e => e.draw());
    }
    function drawFloor(c, r, u) {   // 방이 없는 모델 (유형) = 바닥 격자만, 몸 가운데 c 둘레 r m · 12-09 u = 격자 한 축 방향 (수평 단위, 없으면 세계 축)
      ctx.lineWidth = 1; ctx.strokeStyle = C.grid; ctx.globalAlpha = .8;
      if (u) { const v = [-u[1], u[0], 0], P_ = (a, b) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, 0];
        for (let k = -2 * r; k <= 2 * r + 1e-6; k++) { const a = k * .5; line(P_(a, -r), P_(a, r)); line(P_(-r, a), P_(r, a)); }
        ctx.globalAlpha = 1; return; }
      const x0 = Math.floor((c[0] - r) * 2) / 2, y0 = Math.floor((c[1] - r) * 2) / 2;
      for (let k = 0; k <= 4 * r + 1e-6; k++) { const x = x0 + k * .5, y = y0 + k * .5;
        line([x, y0, 0], [x, y0 + 2 * r, 0]); line([x0, y, 0], [x0 + 2 * r, y, 0]); }
      ctx.globalAlpha = 1;
    }
    return { ctx, V, C, size, setCam, lookFrom, proj, ray, line, poly, wall, setRoom, drawRoom, drawFloor, drawBody, reflect };
  }
  // 12-22 궤적 곡선 = 중심(centripetal) 캣멀-롬: 점 간격이 빠르게 바뀌는 구간(빠른 손·배트 끝)에서 꺾임·고리 없이 (p1→p2 사이 u = 0..1)
  function crc(p0, p1, p2, p3, u) {
    const d = (a, b) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) || 1e-4;
    const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), t = t1 + (t2 - t1) * u;
    return p1.map((v, c) => { const A1 = ((t1 - t) * p0[c] + t * v) / t1, A2 = ((t2 - t) * v + (t - t1) * p2[c]) / (t2 - t1), A3 = ((t3 - t) * p2[c] + (t - t2) * p3[c]) / (t3 - t2);
      const B1 = ((t2 - t) * A1 + t * A2) / t2, B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1); return ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1); }); }
  window.Lab3D = { create, sub, add, mul, dot, crc };
})();
