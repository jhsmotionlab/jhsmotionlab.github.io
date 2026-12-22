/* 12-19 랩 비교 (피칭 /pitching/lab/compare · 12-23 골프는 뺌 — 센서 옷 자료 못 믿음) — 연동 모델 슬라이더 지표 ↔ 속도 원자료
   종목 = 주소 (LabUI.sport) → CFG[종목] 에 이름·문장·그룹·속도 단위만 다르고, 카드·산점도·표 그리기는 같음
   자료: compare_pitching.json (obp_compare.py, 그룹 fast·slow, 체중 뺀 r, 함께 바뀌는 값 = 하나) */
(function () {
  const $ = id => document.getElementById(id);
  const SP = 'pitching';
  let lang = LabUI.lang();
  const r2 = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);

  // ── 종목 설정 ──
  const CFG = {
    pitching: {
      G: ['fast', 'slow'], C: { fast: '#7cc4ff', slow: '#ff9e8a' }, coSeg: false, showOk: false, kg: true,
      kmh: p => p.mph * 1.609,
      // sep = 연동 모델 오른쪽 위 그래프 값 · 시간 = 구간 (ms)
      LB: { flex: ['°', '앞 굽힘', 'Trunk flex'], arch: ['°', '허리 젖힘', 'Spine arch'], tilt: ['°', '옆 기울기', 'Side tilt'], srot: ['°', '어깨선 회전', 'Shoulder turn'], stilt: ['°', '어깨선 기울기', 'Shoulder tilt'],
        prot: ['°', '골반선 회전', 'Hip turn'], lknee: ['°', '앞무릎 각', 'Lead knee'], rknee: ['°', '뒷무릎 각', 'Back knee'], kneeH: ['cm', '앞무릎 높이', 'Knee height'], stride: ['cm', '보폭', 'Stride'],
        w1: ['cm', '손목 앞', 'Wrist forward'], w2: ['cm', '손목 위', 'Wrist up'], abd: ['°', '팔꿈치 높이', 'Elbow height'], hab: ['°', '팔꿈치 앞뒤', 'Elbow fwd/back'], sep: ['°', '골반선−어깨선', 'Hip−shoulder line'],
        lift: ['ms', '다리 들기 → 최고점', 'Leg lift → peak knee'], stride_t: ['ms', '최고점 → 착지', 'Peak knee → foot plant'], cock: ['ms', '착지 → 최대 외회전', 'Foot plant → MER'],
        accel: ['ms', '최대 외회전 → 공 놓기', 'MER → release'], decel: ['ms', '공 놓기 → 팔로스루', 'Release → follow-through'], fpbr: ['ms', '착지 → 공 놓기', 'Foot plant → release'] },
      EVN: { ko: { PKH: '다리 최고점', FP: '착지', MER: '최대 외회전', BR: '공 놓기', FT: '팔로스루', T: '시간' }, en: { PKH: 'Peak knee', FP: 'Foot plant', MER: 'Max ext. rotation', BR: 'Release', FT: 'Follow-through', T: 'Timing' } },
      SAY: {
        'FP.prot': ['빠른 투수는 앞발이 닿을 때 골반이 홈 쪽으로 더 돌아가 있었습니다. 빠른 절반·느린 절반 안에서도 같은 방향입니다.', 'Faster pitchers had the hips turned further toward home at foot plant — the same direction within both the faster and slower halves.'],
        'MER.hab': ['빠른 투수는 최대 외회전 때 팔꿈치가 가슴 앞으로 덜 나와 있었습니다 (어깨선에 더 가까움). 두 절반 안에서도 같은 방향입니다.', 'At max external rotation, faster pitchers kept the elbow less in front of the chest (closer to the shoulder line) — same direction in both halves.'],
        'BR.srot': ['공 놓을 때 어깨선이 더 돌아가 있던 투수가 빨랐습니다. 다만 빠른 절반 안에서는 관계가 없습니다.', 'Pitchers whose shoulders were turned further at release threw harder — but not within the faster half.'],
        'MER.srot': ['최대 외회전 때 어깨선이 더 돌아가 있던 투수가 빨랐습니다. 느린 절반 안에서만 같은 방향입니다.', 'More shoulder turn at max external rotation went with more velocity — only within the slower half.'],
        'MER.w2': ['빠른 투수는 최대 외회전 때 손목이 어깨보다 덜 높았습니다 (몸통 축 기준). 빠른 절반 안에서 특히 뚜렷합니다.', 'At max external rotation, faster pitchers had the wrist less high above the shoulder (along the trunk axis) — clearest within the faster half.'],
        'MER.prot': ['최대 외회전 때 골반이 더 돌아가 있던 투수가 빨랐습니다. 빠른 절반 안에서만 같은 방향입니다.', 'More hip turn at max external rotation went with more velocity — only within the faster half.'],
        'BR.w1': ['빠른 투수는 공 놓을 때 손목이 어깨보다 덜 앞에 있었습니다 (몸통 기준, 어깨선이 더 돌아간 것과 함께). 두 절반 안에서는 약합니다.', 'At release, faster pitchers had the wrist less far in front of the shoulder (trunk frame, along with more shoulder turn) — weak within the halves.'],
        'BR.abd': ['빠른 투수는 공 놓을 때 팔꿈치가 조금 낮았습니다 (90° = 어깨선 높이). 빠른 절반 안에서만 같은 방향입니다.', 'At release, faster pitchers had a slightly lower elbow (90° = shoulder line) — only within the faster half.'],
        'FP.hab': ['빠른 투수는 앞발이 닿을 때 팔꿈치가 등 쪽으로 더 뒤에 있었습니다 (− = 등 쪽).', 'At foot plant, faster pitchers had the elbow further back behind the shoulder line (− = toward the back).'],
        'BR.w2': ['빠른 투수는 공 놓을 때 손목이 어깨보다 덜 높았습니다 (몸통 축 기준). 빠른 절반 안에서만 같은 방향입니다.', 'At release, faster pitchers had the wrist less high above the shoulder (trunk axis) — only within the faster half.'],
        'BR.hab': ['빠른 투수는 공 놓을 때 팔꿈치가 가슴 앞으로 덜 나와 있었습니다. 빠른 절반 안에서만 같은 방향입니다.', 'At release, faster pitchers kept the elbow less in front of the chest — only within the faster half.'] },
      link: o => (o.e === 'T' || o.k === 'sep') ? null : [`/pitching/lab/model?key=${o.e}&pin=${o.e}.${o.k}:${Math.round(o.med.fast)}`, o.med.fast],
      T: {
        ko: { title: '피칭 랩', page: '비교',
          lead: D => `<b>연동 모델의 값을 원자료에 대 봤습니다.</b> 연동 모델 막대에 있는 값과 구간 시간을 공개 모션캡처 투수 ${D.people} 명 (${D.n} 투구) 에서 다시 재고, <b>구속이 빠른 투수에게 함께 나타난 값</b>을 골랐습니다. 투수를 구속 가운데값 (${(D.cut * 1.609).toFixed(0)} km/h) 으로 빠른 절반·느린 절반으로 나눠, 두 절반 안에서도 같은 방향인지 같이 봤습니다.`,
          warn: D => `같은 투수의 투구끼리는 어느 값도 구속과 뚜렷한 관계가 없었습니다 (같은 투수 안 r ≈ 0). 체중으로도 설명되지 않습니다 (이 자료에서 체중 ↔ 구속 r ${r2(D.r_kg)}). 그래서 아래는 <b>“빠른 투수의 투구는 이렇다”</b>는 관찰이지 <b>“이것을 바꾸면 빨라진다”</b>는 근거는 아닙니다. 바꿔 보려면 연동 모델에서 그 값과 <b>함께 바뀌는 부위</b>까지 같이 보는 것이 좋습니다.`,
          leg: ['빠른 절반 (투수 가운데값)', '느린 절반 (투수 가운데값)', '점선 = 전체 추세선'],
          hA: '근거 A', sA: '전체 |r| ≥ 0.4 · 체중 빼도 같음 · 두 절반 같은 방향', hB: '근거 B', sB: '전체 |r| ≥ 0.3 · 한 절반만 같은 방향이거나 절반 안 관계 약함', hAll: '모든 값', sAll: '구속과의 관계가 큰 순서',
          num: ['빠른 절반 가운데', '느린 절반 가운데', 'r 전체 · 빠른 · 느린'], within: '같은 투수 안', kg: '체중 뺌',
          co: (sd, u) => `이 값이 투수 사이 차이만큼 (1 SD = ${sd}${u}) 커질 때 함께 바뀌는 값 · 굵은 글씨 = 연동 모델, 옅은 글씨 = 원자료 투구`,
          coH: ['함께 바뀌는 값', '모델', '원자료'],
          link: v => `연동 모델: 빠른 절반 값 ${v} 고정`,
          axY: '구속', th: ['값', '등급', 'r 전체', 'r 빠른 절반', 'r 느린 절반', 'r 체중 뺌', 'r 같은 투수 안', '빠른 가운데', '느린 가운데'],
          lim: { title: '제약사항', items: D => [`자료 = ${D.src} 모션캡처 ${D.people} 명 · ${D.n} 투구 (대학 ${D.levels.college || 0} · 독립 ${D.levels.independent || 0} · 마이너 ${D.levels.milb || 0} · 고교 ${D.levels.high_school || 0} 명, 좌투는 뒤집음) · 연동 모델을 만든 바로 그 투구들`,
            `구속 = 투수마다 가운데값 (${(D.people_pts.reduce((a, p) => Math.min(a, p.mph), 1e9) * 1.609).toFixed(0)}–${(D.people_pts.reduce((a, p) => Math.max(a, p.mph), 0) * 1.609).toFixed(0)} km/h, 범위 좁음) · 다른 값 = 투수마다 투구 가운데값 · 투수 ${D.people} 명이라 r 은 ±0.3 쯤 흔들릴 수 있고, 절반 (각 ${D.people / 2} 명) 안 r 은 더 흔들림`,
            '연동 모델이 이 투구들로 만들어져, 함께 바뀌는 값은 모델과 원자료가 거의 같음 (모델 = 주성분 45 개로 줄인 몫만 다름) → 골프처럼 다른 자료로 모델을 확인한 것은 아님',
            '회전 = 땅 기준 (홈 방향 0°, 클수록 더 돌아감) · 골반선−어깨선 = 두 선 사이 각 · 팔꿈치 앞뒤 + = 가슴 앞 · 팔꿈치 높이 90° = 어깨선 높이 · 손목 = 던지는 어깨 기준 몸통 좌표',
            '관계 = 함께 나타난 경향이지 원인이 아님 · 이벤트·처리 = 연동 모델과 같음 · OBP 는 공 놓기 뒤 촬영이 곧 끝나 뒷발 착지 없음'] } },
        en: { title: 'Pitching Lab', page: 'Compare',
          lead: D => `<b>The linked model's values, checked against the raw data.</b> Each slider value and the phase timing were re-measured in ${D.people} public motion-capture pitchers (${D.n} pitches), and the values that <b>came with higher velocity</b> are listed. Pitchers were split at the median velocity (${D.cut.toFixed(1)} mph) into faster and slower halves to check the direction holds inside each half too.`,
          warn: D => `Within the same pitcher, no value clearly tracked velocity (within-pitcher r ≈ 0), and body mass doesn't explain it (mass ↔ velocity r ${r2(D.r_kg)} here). So these are observations — <b>“faster pitchers look like this”</b> — not evidence that <b>“changing this adds velocity”</b>. If you try a change, look at what <b>moves along with it</b> in the linked model too.`,
          leg: ['Faster half (pitcher median)', 'Slower half (pitcher median)', 'dashed = overall trend'],
          hA: 'Evidence A', sA: 'overall |r| ≥ 0.4 · holds after mass · same direction in both halves', hB: 'Evidence B', sB: 'overall |r| ≥ 0.3 · one half only, or weak within halves', hAll: 'All values', sAll: 'sorted by link to velocity',
          num: ['Faster median', 'Slower median', 'r all · fast · slow'], within: 'within-pitcher', kg: 'mass removed',
          co: (sd, u) => `When this value grows by one between-pitcher SD (${sd}${u}), these change with it · bold = linked model, faint = raw pitches`,
          coH: ['Changes with it', 'Model', 'Raw'],
          link: v => `Linked model: pin the faster-half value ${v}`,
          axY: 'Velocity', th: ['Value', 'Grade', 'r all', 'r fast half', 'r slow half', 'r mass removed', 'r within', 'Fast median', 'Slow median'],
          lim: { title: 'Limitations', items: D => [`Data = ${D.src} motion capture, ${D.people} pitchers · ${D.n} pitches (college ${D.levels.college || 0} · independent ${D.levels.independent || 0} · MiLB ${D.levels.milb || 0} · high school ${D.levels.high_school || 0}, lefties mirrored) · the same pitches the linked model is built from`,
            `Velocity = each pitcher's median (${D.people_pts.reduce((a, p) => Math.min(a, p.mph), 1e9).toFixed(0)}–${D.people_pts.reduce((a, p) => Math.max(a, p.mph), 0).toFixed(0)} mph, a narrow range) · other values = each pitcher's median pitch · with ${D.people} pitchers r can move by about ±0.3, and more within each half (${D.people / 2} each)`,
            'The linked model is built from these pitches, so what changes along with a value is nearly the same in model and raw data (only the part dropped by keeping 45 components differs) → unlike golf, this is not a check on separate data',
            'Turns = ground frame (home = 0°, larger = turned further) · hip−shoulder line = angle between the two lines · elbow fwd/back + = in front of chest · elbow height 90° = shoulder line · wrist = from throwing shoulder in trunk frame',
            'A link is a co-occurring tendency, not a cause · events and processing = same as the linked model · OBP capture ends soon after release, so no back-foot landing'] } } } },
  };
  const S = CFG[SP], G = S.G, C = S.C;
  const t = () => S.T[lang];
  let D = null, coG = G[1];

  // ── 값 표시 (단위: ° · cm · s · ms (자료는 초) · '' = 단위 없음) ──
  const lab = o => `${S.EVN[lang][o.e]} · ${S.LB[o.k][lang === 'en' ? 2 : 1]}`;
  const unit = k => S.LB[k][0];
  const val = (k, v) => unit(k) === 'ms' ? v * 1000 : v;
  const uTxt = u => u === '°' ? '°' : u ? ' ' + u : '';
  const fmt = (k, v) => { const u = unit(k); v = val(k, v); if (u === 's') return v.toFixed(2) + ' s'; if (u === 'ms') return v.toFixed(0) + ' ms'; if (u === '') return v.toFixed(2); return (Math.abs(v) < 10 ? v.toFixed(1) : v.toFixed(0)) + uTxt(u); };
  const fd = (k, v) => { const u = unit(k); v = val(k, v); const s = v >= 0 ? '+' : '−', a = Math.abs(v); if (u === 's') return s + a.toFixed(3) + ' s'; if (u === 'ms') return s + a.toFixed(0) + ' ms'; if (u === '') return s + a.toFixed(2); return s + a.toFixed(1) + uTxt(u); };
  const spd = p => lang === 'en' ? S.kmh(p) / 1.609 : S.kmh(p);   // 한글 km/h · 영어 mph
  const spdU = () => lang === 'en' ? 'mph' : 'km/h';

  function scatter(o) {
    const key = o.e + '.' + o.k, P = D.people_pts, W = 320, H = 170, ml = 34, mr = 8, mt = 8, mb = 30;
    const xs = P.map(p => val(o.k, p.f[key])), ys = P.map(spd);
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const px = (x1 - x0) * .08 || 1, py = (y1 - y0) * .08 || 1; x0 -= px; x1 += px; y0 -= py; y1 += py;
    const X = v => ml + (v - x0) / (x1 - x0) * (W - ml - mr), Y = v => mt + (1 - (v - y0) / (y1 - y0)) * (H - mt - mb);
    const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n; let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; }); const b = sxy / sxx;
    const ticks = (a, c) => [a + (c - a) * .15, (a + c) / 2, a + (c - a) * .85];
    const tl = v => { const u = unit(o.k); if (u === 'ms') return v.toFixed(0); if (u === 's') return v.toFixed(2) + 's'; if (u === '') return v.toFixed(2); return (Math.abs(v) < 10 ? v.toFixed(1) : v.toFixed(0)) + u; };
    const cid = 'cp_' + key.replace('.', '_');
    let g = `<svg class="c-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${lab(o)} – ${t().axY}"><clipPath id="${cid}"><rect x="${ml}" y="${mt}" width="${W - ml - mr}" height="${H - mt - mb}"/></clipPath>`;
    g += `<rect x="${ml}" y="${mt}" width="${W - ml - mr}" height="${H - mt - mb}" fill="none" stroke="#2a3350"/>`;
    ticks(y0, y1).forEach(v => { g += `<text x="${ml - 4}" y="${Y(v) + 3}" fill="#8b94a8" font-size="9.5" text-anchor="end">${v.toFixed(0)}</text>`; });
    ticks(x0, x1).forEach(v => { g += `<text x="${X(v)}" y="${H - mb + 12}" fill="#8b94a8" font-size="9.5" text-anchor="middle">${tl(v)}</text>`; });
    g += `<text x="${(ml + W - mr) / 2}" y="${H - 4}" fill="#aab3c7" font-size="10" text-anchor="middle">${lab(o)}${unit(o.k) === 'ms' ? ' (ms)' : ''} →</text>`;
    g += `<text x="10" y="${(mt + H - mb) / 2}" fill="#aab3c7" font-size="10" text-anchor="middle" transform="rotate(-90 10 ${(mt + H - mb) / 2})">${t().axY} (${spdU()}) →</text>`;
    g += `<line x1="${X(x0)}" y1="${Y(my + b * (x0 - mx))}" x2="${X(x1)}" y2="${Y(my + b * (x1 - mx))}" stroke="#c7cfdf" stroke-opacity=".55" stroke-dasharray="4 3" clip-path="url(#${cid})"/>`;
    P.forEach((p, i) => { g += `<circle cx="${X(xs[i]).toFixed(1)}" cy="${Y(ys[i]).toFixed(1)}" r="4" fill="${C[p.g]}" fill-opacity=".85" stroke="#0b1120" stroke-width=".8"/>`; });
    return g + '</svg>';
  }
  function coTable(o) {
    if (!o.co || S.noCo) return '';
    const L = (Array.isArray(o.co) ? o.co : o.co[coG]).slice(0, 4), u0 = unit(o.k);
    const sd = u0 === 'ms' ? (o.sd * 1000).toFixed(0) : (u0 === 's' || u0 === '') ? o.sd.toFixed(2) : o.sd.toFixed(1);
    const grp = S.coSeg ? ` · ${t().grpB[coG]}` : '';
    let h = `<div class="c-co"><p class="c-cap">${t().co(sd, uTxt(u0))}</p><table><tr><th>${t().coH[0]}${grp}</th><th style="text-align:right">${t().coH[1]}</th><th style="text-align:right">${t().coH[2]}</th></tr>`;
    L.forEach(c => { h += `<tr><td>${lab(c)}</td><td class="n"><b>${fd(c.k, c.m)}</b></td><td class="n raw">${fd(c.k, c.raw)}</td></tr>`; });
    return h + '</table></div>';
  }
  function links(o) {
    const l = S.link(o); if (!l) return '';
    return `<div class="c-link"><a href="${l[0]}" data-jhs-same-tab>${t().link(fmt(o.k, l[1]))}</a></div>`;
  }
  const okOf = o => S.showOk && o.model_ok && G.every(g => o.model_ok[g]);
  function card(o) {
    const s = S.SAY[o.e + '.' + o.k];
    const rs = G.map(g => r2(o['r_' + g])).concat(S.kg ? [`${t().kg} ${r2(o.r_kg)}`] : []).concat([`${t().within} ${r2(o.r_in)}`]).join(' · ');
    return `<article class="c-card"><h3>${lab(o)} <span class="c-badge ${o.grade}">${o.grade}</span>${okOf(o) ? `<span class="c-badge ok">${t().ok}</span>` : ''}</h3>`
      + (s ? `<p class="c-say">${s[lang === 'en' ? 1 : 0]}</p>` : '')
      + G.map((g, i) => `<div class="c-num">${t().num[i]}<b style="color:${C[g]}">${fmt(o.k, o.med[g])}</b></div>`).reduce((a, b) => a + b, '<div class="c-nums">')
      + `<div class="c-num">${t().num[2]}<b>${r2(o.r)}</b>${rs}</div></div>`
      + scatter(o) + coTable(o) + links(o) + '</article>';
  }
  function bar(r) { const w = Math.min(1, Math.abs(r)) * 32; return `<span class="c-bar"><i style="left:${r >= 0 ? 32 : 32 - w}px;width:${w}px;background:${r >= 0 ? '#7cc4ff' : '#ff9e8a'}"></i></span>`; }
  function render() {
    if (!D) return;
    const M = D.metrics.slice().sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
    let h = '';
    for (const gr of ['A', 'B']) {
      const L = M.filter(o => o.grade === gr); if (!L.length) continue;
      const seg = S.coSeg && gr === 'A' ? `<span style="margin-left:auto" class="lab-seg" role="group" id="segCo">${G.slice().reverse().map(g => `<button type="button" data-g="${g}" aria-pressed="${coG === g}">${t().grpB[g]}</button>`).join('')}</span>` : '';
      h += `<h2 class="c-h">${t()['h' + gr]} <small>${t()['s' + gr]}</small>${seg}</h2><div class="c-grid">${L.map(card).join('')}</div>`;
    }
    $('cards').innerHTML = h;
    document.querySelectorAll('#segCo button').forEach(b => b.onclick = () => { coG = b.dataset.g; render(); });
    $('hAll').innerHTML = `${t().hAll} <small>${t().sAll}</small>`;
    const th = t().th, nR = G.length + (S.kg ? 1 : 0) + 1;   // r 칸: 그룹마다 · 체중 뺌 · 같은 사람 안
    let tb = `<tr><th>${th[0]}</th><th>${th[1]}</th><th>${th[2]}</th>${th.slice(3, 3 + nR + G.length).map(x => `<th class="n">${x}</th>`).join('')}${S.showOk ? `<th>${th[th.length - 1]}</th>` : ''}</tr>`;
    M.forEach(o => {
      const rc = G.map(g => o['r_' + g]).concat(S.kg ? [o.r_kg] : []).concat([o.r_in]);
      tb += `<tr class="${o.grade}"><td>${lab(o)}</td><td>${o.grade}</td><td>${bar(o.r)}${r2(o.r)}</td>${rc.map(v => `<td class="n">${r2(v)}</td>`).join('')}`
        + G.map(g => `<td class="n" style="color:${C[g]}">${fmt(o.k, o.med[g])}</td>`).join('') + (S.showOk ? `<td>${okOf(o) ? '✓' : '–'}</td>` : '') + '</tr>';
    });
    $('tbl').innerHTML = tb;
    relSec();
    $('limits').innerHTML = `<b>${t().lim.title}</b><ul>${t().lim.items(D).map(x => `<li>${x}</li>`).join('')}</ul>`;
  }
  // ── 12-22 지표 ↔ 결과 관계 (골프만, 자료 rel) ──
  const cm = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + ' cm';
  function relGet(R, k) {
    if (k === 'o') return { txt: S.RT[lang].ord(R.o.armFirst, R.o.n) };
    const a = k.split('.');
    if (a[0] === 'c') { const o = D.metrics.find(m => m.e === a[1] && m.k === a[2]); return { r: o.r, ra: o.r_am }; }
    if (a[0] === 'm') return { r: R.m[a[1]][a[2]], dag: true };
    const v = a[0] === 'e' ? R.e[a[1]] : R.s[a[1]][a[2]]; return { r: v.r, ra: v.ra, star: v.pa < .05 };
  }
  function relSec() {
    const el = $('rel'); if (!el) return;
    if (!S.REL || !D || !D.rel) { el.innerHTML = ''; return; }
    const R = D.rel, T = S.RT[lang], L = lang === 'en' ? 1 : 0, th = T.th(R);
    const tx = x => typeof x === 'function' ? x(R) : x;
    let h = `<h2 class="c-h" id="relH">${T.h} <small>${T.s}</small></h2><p class="lab-lead">${T.lead(R)}</p>`;
    for (const G0 of S.REL) {
      h += `<h3 class="r-g ${G0.g}">${T.grp[G0.g]}</h3><div class="c-wrap"><table class="c-tbl r-tbl"><tr><th>${th[0]}</th><th>${th[1]}</th><th class="n">${th[2]}</th><th class="n">${th[3]}</th></tr>`;
      for (const it of G0.items) {
        const nt = it.note ? tx(it.note[L]) : '', lk = it.href ? `<a href="${it.href}" data-jhs-same-tab>${nt}</a>` : nt;
        it.rows.forEach((rw, i) => {
          const v = relGet(R, rw[1]);
          const all = v.txt ? v.txt : `${bar(v.r)}${r2(v.r)}${v.dag ? '<sup>†</sup>' : ''}`;
          const am = v.txt || v.ra === undefined ? '–' : `${r2(v.ra)}${v.star ? '<b>*</b>' : ''}`;
          h += `<tr>${i ? '' : `<td class="r-lb" rowspan="${it.rows.length}"><b>${it.lb[L]}</b>${nt ? `<span>${lk}</span>` : ''}</td>`}<td class="r-out">${rw[0][L]}</td><td class="n">${all}</td><td class="n">${am}</td></tr>`;
        });
      }
      h += '</table></div>';
    }
    h += `<ul class="r-notes">${T.notes(R).map(x => `<li>${x}</li>`).join('')}</ul>`;
    el.innerHTML = h;
  }
  function texts() {
    document.documentElement.lang = lang; document.title = `${t().title} · ${t().page} | JHS Motion Lab`; $('tTitle').textContent = t().title;
    $('leg').innerHTML = t().leg.map((s, i) => i < 2 ? `<span><i style="background:${C[G[i]]}"></i>${s}</span>` : `<span>${s}</span>`).join('');
    if (D) { $('tLead').innerHTML = t().lead(D); $('tWarn').innerHTML = t().warn(D); }
    LabUI.mark(lang);
    render();
  }
  $('labBadge').src = `/shared/img/badge_${SP}.svg?v=20261112`;
  LabUI.onLang(l => { lang = l; texts(); });
  texts();
  fetch(document.getElementById('preD').href).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => { D = d; texts(); })
    .catch(e => { $('tLead').textContent = (lang === 'en' ? 'Could not load the data: ' : '자료를 못 불러왔습니다: ') + e.message; console.error(e); });
})();
