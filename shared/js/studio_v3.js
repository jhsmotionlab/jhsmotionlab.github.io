/* 11-08 세 종목 공통 화면 v3: 결과 화면과 내려받는 리포트가 같은 HTML 조각을 씀 (/shared/css/studio_v3.css)
   window.StudioV3 = { esc, stamp, reportName, show, fileLine, kpi, stills, bars, fix, compare, reportDoc, scores } */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = (n) => String(n).padStart(2, '0');
  // 분석한 때 → 20261108_1849
  const stamp = (d) => { d = d instanceof Date ? d : new Date(d || Date.now()); return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}`; };
  const when = (d) => { d = d instanceof Date ? d : new Date(d || Date.now()); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  // 파일 이름에 못 쓰는 글자 → _ , 확장자 뺌
  const baseName = (name) => String(name || 'video').replace(/\.[^/.]+$/, '').replace(/[\\/:*?"<>|\s]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 60) || 'video';
  // 종목_영상이름_분석날짜_시각_리포트 (KR) / sport_video_date_report (EN)
  const SPORT = { pitching: ['피칭', 'pitching'], batting: ['배팅', 'batting'], golf: ['골프', 'golf'] };
  const reportName = (sport, fileName, at, en, ext = 'html') => `${(SPORT[sport] || [sport, sport])[en ? 1 : 0]}_${baseName(fileName)}_${stamp(at)}_${en ? 'report' : '리포트'}.${ext}`;

  const show = (el, on) => { if (typeof el === 'string') el = document.getElementById(el); if (el) el.hidden = !on; };
  const GRADE = { good: ['#34d399', '데이터 좋음', 'Data good'], caution: ['#fbbf24', '데이터 주의', 'Use with care'], retake: ['#f87171', '다시 찍기 권장', 'Re-record advised'] };
  // 파일 줄: ● 파일 이름 · 분석 시각 · 데이터 상태 · (덧붙임)
  function fileLine({ name, at, grade, extra, en, again }) {
    const g = GRADE[grade];
    return (g ? `<span class="v3-dot" style="background:${g[0]}"></span>` : '') + `<b>${esc(name || '')}</b>`
      + `<span>· ${esc(when(at))}</span>` + (g ? `<span>· ${esc(en ? g[2] : g[1])}</span>` : '') + (extra ? `<span>· ${esc(extra)}</span>` : '')
      + (again ? `<button type="button" class="v3-again" data-v3-again>${en ? 'New video' : '다른 영상'}</button>` : '');
  }
  // 핵심 숫자 카드: { label, value, unit, sub, subMut, meter (0–100), labelExtra (html) }
  function kpi(o) {
    return `<div class="v3-card v3-kpi"><div class="lab"><span>${esc(o.label)}</span>${o.labelExtra || ''}</div>`
      + `<div class="val">${esc(o.value)}${o.unit ? `<small>${esc(o.unit)}</small>` : ''}</div>`
      + (o.sub ? `<div class="sub${o.subMut ? ' mut' : ''}">${esc(o.sub)}</div>` : '')
      + (o.meter != null ? `<div class="v3-meter"><i style="width:${Math.max(0, Math.min(100, +o.meter || 0))}%"></i></div>` : '') + `</div>`;
  }
  // 주요 순간: list = [{ img, ko, en, t }], keyIdx = 강조 칸, play = 6 번째 칸 '3D 로 재생' (화면만)
  function stills(list, { en, keyIdx = -1, play = false } = {}) {
    return list.map((it, i) => `<button type="button" class="v3-still${i === keyIdx ? ' key' : ''}" data-v3-still="${i}"${it.ev ? ` data-ev="${esc(it.ev)}" data-dt="${+it.dt || 0}"` : ''}><img src="${it.img}" alt="">`
      + `<span><b>${i + 1}</b> ${esc(en ? it.en : it.ko)}</span></button>`).join('')
      + (play ? `<button type="button" class="v3-still play" data-v3-play><div>▶</div><span>${en ? 'Play in 3D' : '3D 로 재생'}</span></button>` : '');
  }
  const color = (v) => v >= 75 ? 'var(--v3-good)' : (v >= 50 ? 'var(--v3-warn)' : 'var(--v3-bad)');
  // 점수 막대: [{ name, v }]
  const bars = (rows) => `<div class="v3-bars">${rows.map(r => `<div class="row"><span>${esc(r.name)}</span><div class="v3-meter"><i style="width:${Math.max(0, Math.min(100, +r.v || 0))}%;background:${color(+r.v || 0)}"></i></div><b>${Math.round(+r.v || 0)}</b></div>`).join('')}</div>`;
  // 고칠 점: { title, gain, problem, solution, drillName, drillGuide, labels: { problem, solution, drill } }
  function fix(o) {
    const L = o.labels || {};
    return `<div class="v3-card v3-fix"><div class="t"><h3>${esc(o.title)}</h3>${o.gain ? `<span class="gain">${esc(o.gain)}</span>` : ''}</div>`
      + (o.problem ? `<p>${L.problem ? `<b>${esc(L.problem)}</b>` : ''}${esc(o.problem)}</p>` : '')
      + (o.solution ? `<p>${L.solution ? `<b>${esc(L.solution)}</b>` : ''}${esc(o.solution)}</p>` : '')
      + (o.drillName || o.drillGuide ? `<div class="drill"><b>${esc(L.drill || '드릴')}</b>${esc(o.drillName || '')}${o.drillGuide ? ' — ' + esc(o.drillGuide) : ''}</div>` : '') + `</div>`;
  }
  // 비교표: [{ name, user, ref, status, cls (good|warn|bad|''), refLabel, userLabel }]
  const compare = (rows, { userLabel = '나', refLabel = '엘리트' } = {}) => rows.map(r => `<div class="v3-cmp"><div class="cn"><span>${esc(r.name)}</span>${r.status ? `<span class="v3-tag ${r.cls || ''}">${esc(r.status)}</span>` : ''}</div>`
    + `<div class="cv"><span>${esc(userLabel)} <b>${esc(r.user)}</b></span><span class="v3-mut">${esc(refLabel)} ${esc(r.ref)}</span></div></div>`).join('');
  const fold = (title, body, open) => `<details class="v3-fold"${open ? ' open' : ''}><summary>${esc(title)}</summary><div class="v3-fold-body">${body}</div></details>`;

  // 내려받는 리포트 = 화면과 같은 CSS (공통 파일을 읽어 넣음)
  let cssCache = null;
  async function css() {
    if (cssCache) return cssCache;
    try { const r = await fetch('/shared/css/studio_v3.css', { cache: 'no-cache' }); if (r.ok) cssCache = await r.text(); } catch (e) {}
    return cssCache || '';
  }
  // sections = [{ title?, html }] (title 있으면 .v3-sec 머리)
  async function reportDoc({ en, title, version, fileLineHtml, sections, footer }) {
    const body = sections.filter(s => s && s.html).map(s => (s.title ? `<div class="v3-sec">${esc(s.title)}</div>` : '') + s.html).join('\n');
    return `<!DOCTYPE html><html lang="${en ? 'en' : 'ko'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
      + `<title>${esc(title)}</title><style>${await css()}</style></head><body class="v3"><div class="v3-report">`
      + `<header><h1>${esc(title)}</h1>${version ? `<span class="ver">${esc(version)}</span>` : ''}</header>`
      + `<div class="v3-fileline">${fileLineHtml || ''}</div>${body}<footer>${footer || ''}</footer></div>`
      + `<script>(function(){var f=function(){return document.getElementById('m3dFrame')};`
      + `addEventListener('message',function(e){var x=f();if(x&&e.source===x.contentWindow&&e.data&&e.data.type==='mv-height'){x.style.height=Math.max(300,Math.min(4000,e.data.h))+'px';var h=document.getElementById('m3dHint');if(h)h.style.display='none';}});`
      + `document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-v3-still]');var x=f();if(!b||!x||!b.dataset.ev)return;x.contentWindow.postMessage({type:'mv-seek',ev:b.dataset.ev,dt:+b.dataset.dt||0},'*');x.scrollIntoView({behavior:'smooth',block:'start'});});})();<\/script></body></html>`;
  }

  // 11-08 사용자: 사진 크롭 = 여유 있게 (큰 동작·유형 모델·손 궤적까지 담는 상자 + 여백). pts = [{x,y}], 몸 높이 기준 여백
  function cropBox(pts, W, H, pad = 0.1) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of pts) if (q && isFinite(q.x) && isFinite(q.y)) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    if (!isFinite(x0) || x1 - x0 < 10 || y1 - y0 < 10) return [0, 0, W, H];
    const bh = y1 - y0, p = bh * pad;
    let w = Math.min(W, x1 - x0 + 2 * p), h = Math.min(H, bh + 2.4 * p);   // 위(머리 위) 여백 조금 더
    if (w < h * 0.75) w = Math.min(W, h * 0.75);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 0.2 * p;
    return [Math.max(0, Math.min(W - w, cx - w / 2)), Math.max(0, Math.min(H - h, cy - h / 2)), w, h];
  }
  // 11-10 주요 지표 점수: 50 = 문헌 프로 평균, 표준편차 1 = 20 점 (0–100). 좋고 나쁨이 아니라 평균에서 어느 쪽인지 — 양 끝 말로
  //   items = [{ name, when, me, sd, mu, ty|null, lo, hi, fmt(v) }] · opt = { meL, tyL, avgL, en }
  const zs = (v, it) => Math.max(0, Math.min(100, 50 + 20 * (v - it.mu) / it.sd));
  const scores = (items, opt) => {
    const o = opt || {}, rows = (items || []).filter(it => it && isFinite(it.me) && isFinite(it.mu) && it.sd > 0);
    if (!rows.length) return '';
    const leg = `<div class="v3-sc-leg"><span><i class="me"></i>${esc(o.meL || '나')}</span>${rows.some(r => isFinite(r.ty)) ? `<span><i class="ty"></i>${esc(o.tyL || '유형')}</span>` : ''}<span><i class="av"></i>${esc(o.avgL || '프로 평균')} (50)</span></div>`;
    return `<div class="v3-card v3-sc">${leg}${rows.map(it => {
      const s = Math.round(zs(it.me, it)), st = isFinite(it.ty) ? zs(it.ty, it) : null, f = it.fmt || (v => String(v));
      return `<div class="v3-sc-row"><div class="v3-sc-top"><span class="nm">${esc(it.name)}${it.when ? ` <small>${esc(it.when)}</small>` : ''}</span><b>${s}</b></div>`
        + `<div class="v3-sc-track" role="img" aria-label="${esc(it.name)} ${s}"><i class="fill" style="left:${Math.min(50, s)}%;width:${Math.abs(s - 50)}%"></i><i class="mid"></i>`
        + (st !== null ? `<i class="tick" style="left:${st}%"></i>` : '') + `<i class="dot" style="left:${s}%"></i></div>`
        + `<div class="v3-sc-ends"><span>← ${esc(it.lo)}</span><span>${esc(it.hi)} →</span></div>`
        + `<div class="v3-sc-val">${esc(o.meL || '나')} <b>${esc(f(it.me))}</b>${st !== null ? ` · ${esc(o.tyL || '유형')} ${esc(f(it.ty))}` : ''} · ${esc(o.avgL || '프로 평균')} ${esc(f(it.mu))}</div></div>`;
    }).join('')}${o.note ? `<div class="v3-sc-note">${esc(o.note)}</div>` : ''}</div>`;
  };
  // 11-27 사용자: '다른 영상' = 머리줄 오른쪽 끝 (결과 화면에서만 보임 — v3Stage 가 headerAgainShow) · 12-06 머리(.app-header) 안 따로 (폰 = 다음 줄 오른쪽, 첫 줄 = 제목·언어·×)
  function headerAgain(en, onClick) {
    const box = document.querySelector('.app-header') || document.querySelector('.header-right-actions'); if (!box) return null;
    let b = document.getElementById('v3HeaderAgain');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'v3HeaderAgain'; b.className = 'v3-again v3-again-hd'; box.appendChild(b); }
    b.textContent = en ? 'New video' : '다른 영상'; if (onClick) b.onclick = onClick;
    const res = document.getElementById('v3Result'); b.hidden = !res || res.hidden;
    return b;
  }
  const headerAgainShow = (on) => { const b = document.getElementById('v3HeaderAgain'); if (b) b.hidden = !on; };
  window.StudioV3 = { cropBox, esc, stamp, when, baseName, reportName, show, fileLine, kpi, stills, bars, fix, compare, fold, reportDoc, scores, headerAgain, headerAgainShow };
})();
