/* 11-11 유형 보기 화면 공통 (피칭·배팅·골프) — 종목은 설정만: TypeGallery({ api, sport, views, texts, colors, metrics, rows })
   화면 = 위 정사각형 유형 버튼 줄 (대표 순간 그림, 많으면 가로 스크롤) + 아래 고른 유형 하나 (움직이는 3D 픽토그램·시점·막대·숫자)
   HTML id (각 앱 types.html): tTitle·tClose·tBack·tLead·tpStrip·tpBody·tHint · 처음 유형 = 주소 ?t=A (결과 화면 링크)
   자료 = /<종목>/api/types: {joints, seg_n, pre_s, post_s, types: [{id, name_ko, name_en, models: [{frames3d, seg_dur_s, ...}]}]} (키 1 기준 3D)
   그림 = shared/js/type_picto.js (쇼츠 픽토그램과 같은 그림체) */
window.TypeGallery = function (cfg) {
  const COLS = cfg.colors || {};
  const EXTRA = TypePicto.SOFT;
  const BG = TypePicto.STYLE.bgThumb, BG2 = TypePicto.STYLE.bg;   // 그리는 방식 설정 = type_picto.js STYLE 한 곳
  const VIEWS = cfg.views, VK = Object.keys(VIEWS);
  const SK = TypePicto.SKEL[cfg.sport];
  let lang = 'ko'; try { lang = localStorage.getItem('jhs_lang') === 'en' ? 'en' : 'ko'; } catch (e) {}
  const T = cfg.texts, t = () => T[lang];
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const st = { sel: 0, model: 0, speed: 1, cam: Object.assign({}, VIEWS[VK[0]]), trail: false };   // 11-12 사용자 '잔상 효과 없애자' → 잔상 끔·버튼 뺌   // 처음 = 실제 속도 1 배 (11-12 사용자), 느리게 버튼 = 0.5 배
  let D = null, IDX = null, view = null, cv = null, t0 = performance.now();

  // ---- 시간: 유형 자기 구간 길이 → 표본 번호 ----
  const segTimes = m => [m.pre_s != null ? m.pre_s : D.pre_s, ...m.seg_dur_s, m.post_s != null ? m.post_s : D.post_s];   // 11-17 골프 = 유형마다 앞·뒤 길이
  function uAt(durs, tt) {
    let c = 0;
    for (let k = 0; k < durs.length; k++) {
      if (tt <= durs[k] || k === durs.length - 1) return c + Math.min(1, tt / Math.max(1e-6, durs[k])) * D.seg_n[k];
      tt -= durs[k]; c += D.seg_n[k];
    }
  }
  function frameAt(F, u) {
    const n = F.length, i0 = Math.max(0, Math.min(n - 1, Math.floor(u))), i1 = Math.min(n - 1, i0 + 1), w = u - i0;
    return F[i0].map((p, j) => [p[0] + (F[i1][j][0] - p[0]) * w, p[1] + (F[i1][j][1] - p[1]) * w, p[2] + (F[i1][j][2] - p[2]) * w]);
  }
  const HOLD = 0.7;   // 끝에서 잠깐 멈춤 (실제 초)
  function uOf(m, now) {
    const durs = segTimes(m), tot = durs.reduce((a, b) => a + b, 0);
    return uAt(durs, Math.min((now * st.speed) % (tot + HOLD), tot));
  }
  const keyIdx = () => D.seg_n.slice(0, -1).reduce((a, b) => a + b, 0);   // 대표 순간 = 마지막 이벤트 (피칭 공 놓음 · 배팅 컨택)

  const colOf = i => COLS[D.types[i].id] || EXTRA[i % EXTRA.length];
  const nameOf = ty => lang === 'en' ? ty.name_en : ty.name_ko;
  const allF = () => D.types.map(ty => ty.models[0].frames3d);

  // ---- 위: 유형 버튼 줄 (정지 그림, 한 번만 그림 · 시점 바뀌면 다시) ----
  let thumbs = [];
  function buildStrip() {
    const box = $('tpStrip'); box.innerHTML = ''; thumbs = [];
    box.setAttribute('aria-label', t().pick);
    D.types.forEach((ty, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tp-sq';
      b.style.color = colOf(i); b.setAttribute('aria-pressed', i === st.sel); b.title = `${ty.id} · ${nameOf(ty)}`;
      const bd = cfg.badge ? cfg.badge(ty, lang) : '';   // 12-15 버튼 아래 작은 표시 (골프 아이언)
      b.innerHTML = `<canvas></canvas><span>${esc(ty.id)}</span>${bd ? `<em class="tp-bd">${esc(bd)}</em>` : ''}`;
      b.onclick = () => select(i, true);
      box.appendChild(b);
      thumbs.push(TypePicto.view(b.querySelector('canvas'), { bg: BG, mound: cfg.mound, groundE: cfg.groundE }));
    });
    drawThumbs(); stripArrows();
  }
  // 11-13 사용자: 유형 버튼이 더 있으면 작은 화살표 (줄 밖 양옆 위에 겹침, 누르면 한 화면씩 밂)
  function stripArrows() {
    const box = $('tpStrip');
    let w = box.parentNode.classList.contains('tp-strip-wrap') ? box.parentNode : null;
    if (!w) {
      w = document.createElement('div'); w.className = 'tp-strip-wrap'; box.parentNode.insertBefore(w, box); w.appendChild(box);
      for (const d of [-1, 1]) {
        const a = document.createElement('button'); a.type = 'button'; a.className = 'tp-arrow ' + (d < 0 ? 'l' : 'r'); a.tabIndex = -1;
        a.setAttribute('aria-hidden', 'true'); a.textContent = d < 0 ? '‹' : '›';
        a.onclick = () => box.scrollBy({ left: d * box.clientWidth * 0.8, behavior: 'smooth' });
        w.appendChild(a);
      }
      const upd = () => {
        const m = box.scrollWidth - box.clientWidth;
        w.querySelector('.tp-arrow.l').hidden = !(m > 2 && box.scrollLeft > 2);
        w.querySelector('.tp-arrow.r').hidden = !(m > 2 && box.scrollLeft < m - 2);
      };
      box.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); w._upd = upd;
    }
    requestAnimationFrame(w._upd);
  }
  function drawThumbs() {
    if (!thumbs.length) return;
    const cam = Object.assign({}, VIEWS[VK[0]]), k = keyIdx();
    const fit = thumbs[0].bounds(allF().map(F => [F[k]]), cam);   // 모두 같은 축척 (대표 순간만)
    thumbs.forEach((v, i) => v.draw([{ F: D.types[i].models[0].frames3d[k], idx: IDX, sk: SK, col: colOf(i) }], cam, fit));
  }

  // ---- 아래: 고른 유형 ----
  function seg(el, labels, cur, onPick) {
    el.innerHTML = labels.map((l, i) => `<button type="button" aria-pressed="${i === cur}">${esc(l)}</button>`).join('');
    [...el.children].forEach((b, i) => b.onclick = () => onPick(i));
  }
  function buildBody() {
    const ty = D.types[st.sel], col = colOf(st.sel), m = ty.models[st.model] || ty.models[0];
    const body = $('tpBody');
    body.innerHTML = `<div class="tp-one">
        <div class="tp-name"><span class="tp-id" style="color:${col}">${esc(ty.id)}</span><span class="tp-nm">${esc(nameOf(ty))}</span></div>
        <canvas id="tpCv"></canvas>
        <div class="tp-bar"><div class="tp-seg" id="segView" role="group"></div><div class="tp-seg" id="segSpeed" role="group"></div></div>
        <div class="tp-models" id="tpModels"></div>
        <div class="tp-ms">${cfg.metrics(m, D, t()).map(([l, k, w]) => `<div class="tp-m"><span>${esc(l)}</span><span class="tp-track"><i style="width:${(12 + 88 * Math.max(0, Math.min(1, k))).toFixed(0)}%;background:${col}"></i></span><span class="tp-w">${esc(w)}</span></div>`).join('')}</div>
        <div class="tp-rows">${cfg.rows(m, ty, t()).map(([a, b]) => `<div class="tp-row"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>
        <p class="tp-note">${esc((ty.models.length > 1 ? t().models(ty.models.length) + ' · ' : '') + t().note)}</p>
      </div>`;
    cv = $('tpCv'); view = TypePicto.view(cv, { bg: BG2, mound: cfg.mound, groundE: cfg.groundE, pad: cfg.pad }); draggable(cv);
    buildControls();
    const mb = $('tpModels');
    mb.innerHTML = ty.models.length > 1 ? `<div class="tp-seg">${ty.models.map((m_, k) => `<button type="button" aria-pressed="${k === st.model}">${esc(m_.label ? (lang === 'en' ? m_.label.en : m_.label.ko) : t().model + ' ' + (k + 1))}</button>`).join('')}</div>` : '';
    [...mb.querySelectorAll('button')].forEach((b, k) => b.onclick = () => { st.model = k; buildBody(); });
  }
  function buildControls() {
    seg($('segView'), t().view, VK.findIndex(k => VIEWS[k].az === st.cam.az && VIEWS[k].el === st.cam.el), i => { st.cam = Object.assign({}, VIEWS[VK[i]]); buildControls(); });
    seg($('segSpeed'), t().speed, st.speed < 1 ? 0 : 1, i => { st.speed = i ? 1 : (cfg.slow || 0.5); buildControls(); });
  }
  function select(i, scroll) {
    if (i === st.sel && view) return;
    st.sel = i; st.model = 0; t0 = performance.now();   // 새 유형은 처음부터
    [...$('tpStrip').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    if (scroll) { const b = $('tpStrip').children[i]; if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
    try { const u = new URL(location.href); u.searchParams.set('t', D.types[i].key || D.types[i].id); history.replaceState(null, '', u); } catch (e) {}
    buildBody();
  }

  // ---- 끌어서 돌리기 (가로 = 돌림, 세로 손가락 = 화면 스크롤) ----
  function draggable(el) {
    let p0 = null;
    el.addEventListener('pointerdown', e => { p0 = { x: e.clientX, y: e.clientY, c: Object.assign({}, st.cam), moved: false }; });
    el.addEventListener('pointermove', e => {
      if (!p0) return;
      const dx = e.clientX - p0.x, dy = e.clientY - p0.y;
      if (!p0.moved && Math.hypot(dx, dy) < 6) return;
      if (!p0.moved && Math.abs(dy) > Math.abs(dx) && e.pointerType === 'touch') { p0 = null; return; }
      p0.moved = true;
      st.cam.az = p0.c.az + dx * 0.5; st.cam.el = Math.max(-10, Math.min(70, p0.c.el + dy * 0.3));
    });
    const end = () => { if (p0 && p0.moved && $('segView')) [...$('segView').children].forEach(b => b.setAttribute('aria-pressed', false)); p0 = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('pointerleave', end);
  }

  // ---- 그리기 ----
  let lastT = -1e9;
  function tick(ms) {
    if (ms - lastT < 32 || document.hidden) { requestAnimationFrame(tick); return; }   // 12-19 가볍게: 초당 30 장 · 숨은 탭 안 그림
    lastT = ms;
    if (D && view) {
      const now = (performance.now() - t0) / 1000, ty = D.types[st.sel], m = ty.models[st.model] || ty.models[0], col = colOf(st.sel);
      const u = uOf(m, now);
      const ppl = TypePicto.withTrail(uu => frameAt(m.frames3d, uu), u, { idx: IDX, sk: SK, col, bg: BG2 }, st.trail);   // 잔상 방식 = type_picto.js STYLE.trail
      view.draw(ppl, st.cam, fitFor(st.cam));   // 축척 = 모든 유형 공통 (유형 바꿔도 크기 비교 가능)
    }
    requestAnimationFrame(tick);
  }
  let fitKey = '', fitVal = null;
  function fitFor(cam) {
    const key = cam.az.toFixed(1) + '|' + cam.el.toFixed(1);
    if (key !== fitKey) { fitVal = view.bounds(allF(), cam); fitKey = key; }
    return fitVal;
  }

  function texts() {
    document.documentElement.lang = lang;
    $('tTitle').textContent = t().title; $('tClose').textContent = t().close; if ($('tBack')) $('tBack').textContent = t().back;   /* 12-17 아래 '랩으로' 링크 뺌 (위 탭 줄·랩 허브) */ $('tLead').textContent = t().lead;
    $('tHint').textContent = t().hint;
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
    document.title = t().title + (t().page ? ' · ' + t().page : '') + ' | JHS Motion Lab';   // 12-17 제목 = 종목 랩 · 유형
  }
  async function init() {
    texts();
    try {
      const r = await fetch(cfg.api); if (!r.ok) throw new Error(r.status);
      D = await r.json();
    } catch (e) { $('tLead').textContent = (lang === 'en' ? 'Could not load types: ' : '유형 자료를 못 불러왔습니다: ') + e.message; return; }
    IDX = {}; D.joints.forEach((n, i) => { IDX[n] = i; });
    let first = 0;
    try { const q = new URL(location.href).searchParams.get('t'); const k = D.types.findIndex(ty => ty.id === q || ty.key === q); if (k >= 0) first = k; } catch (e) {}
    st.sel = first;
    buildStrip(); buildBody();
    { const b = $('tpStrip').children[first]; if (b && first) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    addEventListener('resize', () => { drawThumbs(); });
    requestAnimationFrame(tick);
  }
  document.querySelectorAll('.lang-btn').forEach(b => b.onclick = () => {
    lang = b.dataset.lang; try { localStorage.setItem('jhs_lang', lang); } catch (e) {}
    texts(); if (D) { buildStrip(); buildBody(); }
  });
  if (window.lucide) try { lucide.createIcons(); } catch (e) {}
  init();
};
