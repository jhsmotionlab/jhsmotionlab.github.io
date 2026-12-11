/* 11-13 유형 색 공통 — 유형 보기(type_gallery) · 분석 화면(영상 겹쳐 보기·범례·비교 유형 버튼) · 3D 뷰어가 같은 색을 씀
   사용자 11-13: "유형 보기에 각기 색상이 부여되니 선택된 유형이 분석 시 반영되는 게 좋겠다 (노란색 고정 말고)"
   유형이 늘면 MAP 에 한 줄 (없으면 글자 순서로 SOFT 에서 고름 = 유형 보기 기본과 같음) */
(function () {
  const SOFT = ['#8ec5e6', '#e6c98a', '#93d3b6', '#e3a6c4', '#b7a8e6', '#e8b393', '#8fd0d6', '#c3d98f'];   // = type_picto.js SOFT
  const MAP = {
    pitching: { A: '#8ec5e6', B: '#e6c98a', C: '#93d3b6', D: '#e3a6c4', E: '#b7a8e6', F: '#7486c8', G: '#e8b393' },   // 11-16 G = 주황 (기본 청록은 C 민트와 비슷)
    batting: { P: '#e6c98a', C: '#8ec5e6' },
    golf: { A: '#8ec5e6', B: '#e6c98a', C: '#93d3b6', D: '#e3a6c4', E: '#b7a8e6', F: '#7486c8' },   // 11-17 유형 C·D·E·F
  };
  function of(sport, id) {
    const m = MAP[sport] || {}, s = String(id == null ? '' : id).toUpperCase();
    if (m[s]) return m[s];
    const i = s ? s.charCodeAt(0) - 65 : 0;
    return SOFT[((i % SOFT.length) + SOFT.length) % SOFT.length];
  }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rgba = (h, a) => `rgba(${rgb(h).join(', ')}, ${a})`;
  function mix(h, to, k) {   // to = '#ffffff' 밝게 · '#000000' 어둡게
    const a = rgb(h), b = rgb(to);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  /* 11-13 사용자 "겹침 이미지 유형 쪽 선 굵기 문제 → 뷰어 쪽 투명 렌더링 그대로": 영상·정지 사진 위 유형 = 반투명 몸 (2D)
     P(i) → {x, y} | null (MediaPipe 번호 11·12 어깨 13·14 팔꿈치 15·16 손목 23·24 엉덩이 25·26 무릎 27·28 발목)
     opt = { alpha (기본 .45 ≈ 뷰어 GHOST_ALPHA), head: {x, y, r} } · 굵기 = 몸통 길이로 잰 m 단위 (body_style.js 와 비슷한 비율)
     겹친 곳이 진해지지 않게 따로 불투명하게 그린 뒤 한 번에 반투명으로 얹음 */
  let OFF = null;
  const W_M = { torso: .20, ua: .095, fa: .075, th: .15, sh: .11 };
  function body2d(ctx, P, col, opt) {
    opt = opt || {};
    const s1 = P(11), s2 = P(12), h1 = P(23), h2 = P(24);
    if (!s1 || !s2 || !h1 || !h2) return false;
    const sm = { x: (s1.x + s2.x) / 2, y: (s1.y + s2.y) / 2 }, hm = { x: (h1.x + h2.x) / 2, y: (h1.y + h2.y) / 2 };
    const ppm = Math.hypot(sm.x - hm.x, sm.y - hm.y) / 0.5;   // 어깨 가운데–엉덩이 가운데 ≈ 0.5 m
    if (!(ppm > 1)) return false;
    const c = ctx.canvas;
    if (!OFF) OFF = document.createElement('canvas');
    if (OFF.width !== c.width || OFF.height !== c.height) { OFF.width = c.width; OFF.height = c.height; }
    const o = OFF.getContext('2d');
    o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, OFF.width, OFF.height); o.setTransform(ctx.getTransform());
    o.lineCap = 'round'; o.lineJoin = 'round';
    const seg = (a, b, w, cc) => { const p = P(a), q = P(b); if (!p || !q) return; o.strokeStyle = cc; o.lineWidth = w * ppm; o.beginPath(); o.moveTo(p.x, p.y); o.lineTo(q.x, q.y); o.stroke(); };
    const limb = col, torso = mix(col, '#ffffff', .2);
    for (const [a, b, w] of [[23, 25, 'th'], [25, 27, 'sh'], [24, 26, 'th'], [26, 28, 'sh']]) seg(a, b, W_M[w], limb);
    o.fillStyle = torso; o.strokeStyle = torso; o.lineWidth = W_M.torso * ppm;   // 몸통 = 두 어깨·두 엉덩이 사각형 + 두께
    o.beginPath(); o.moveTo(s1.x, s1.y); o.lineTo(s2.x, s2.y); o.lineTo(h2.x, h2.y); o.lineTo(h1.x, h1.y); o.closePath(); o.fill(); o.stroke();
    for (const [a, b, w] of [[11, 13, 'ua'], [13, 15, 'fa'], [12, 14, 'ua'], [14, 16, 'fa']]) seg(a, b, W_M[w], limb);
    const hd = opt.head;
    if (hd && hd.r > 0) { o.fillStyle = limb; o.beginPath(); o.arc(hd.x, hd.y, hd.r, 0, 2 * Math.PI); o.fill(); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = opt.alpha == null ? .45 : opt.alpha; ctx.shadowBlur = 0;
    ctx.drawImage(OFF, 0, 0); ctx.restore();
    return true;
  }
  // 11-13 사용자: 영상·정지 사진 위 유형은 '나' 하늘색(#00f2fe)과 대비되는 색 하나로 고정 (유형별 연한 색은 사진 위에서 안 보임) — 3D 뷰어·버튼은 유형 색
  const PHOTO = '#ff7a1a';
  window.TypeColors = { of, rgba, mix, MAP, SOFT, body2d, PHOTO };
})();
