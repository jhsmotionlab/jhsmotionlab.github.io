/* 12-17 랩 탭 줄 (공통) — 모든 랩 페이지·유형·분석 화면이 이 한 곳의 목록을 씀.
   쓰는 법: <nav class="lab-tabs" data-lab-tabs aria-label="랩"></nav> + <script src="/shared/js/lab_tabs.js"></script>
   종목 = nav 의 data-sport 또는 주소 첫 칸 · 분류 사이 = | · 넘치면 옆으로 밀기 (지금 탭이 보이게 자동으로 밀어 둠)
   말 = <html lang> (en / 그 밖 = 한국어), 바뀌면 따라 바뀜
   12-17 위 제목 줄 오른쪽 언어 스위치 왼쪽 '‹ 랩 허브' (로고·제목도 허브 링크 · 하단 종목 링크는 뺌) */
(function () {
  // 12-19 다음 페이지 미리 받기 (랩 탭·링크) = shared/js/prefetch.js 한 곳
  if (!document.querySelector('script[src*="/shared/js/prefetch.js"]')) { const p = document.createElement('script'); p.src = '/shared/js/prefetch.js?v=20261219a'; p.async = true; document.head.appendChild(p); }
  const G = (id, href, ko, en, also) => ({ id, href, ko, en, also: also || [] });
  const MINE = sp => [G('ana', `/${sp}/analysis`, '분석', 'Analysis', [`/${sp}/analysis/*`]), G('types', `/${sp}/types`, '유형', 'Types'), G('self', `/${sp}/lab/self`, '셀프 3D', 'Self 3D')];
  // 분류: 들여다보기 | 놀이 | 내 동작
  const TABS = {
    pitching: [[G('pro', '/pitching/lab/pro', '프로', 'Pro', ['/pitching', '/pitching/lab']), G('wrist', '/pitching/lab/wrist', '손목', 'Wrist'), G('turn', '/pitching/lab/turn', '골반·어깨', 'Hips & shoulders'), G('com', '/pitching/lab/com', '무게중심', 'Center of mass'), G('trunk', '/pitching/lab/trunk', '몸통 숙임·젖힘', 'Trunk tilt'), G('stride', '/pitching/lab/stride', '보폭', 'Stride'), G('leg', '/pitching/lab/lead-leg', '앞다리', 'Front leg'), G('elbow', '/pitching/lab/elbow', '팔꿈치', 'Elbow'),
                G('model', '/pitching/lab/model', '연동 모델', 'Linked model'), G('cmp', '/pitching/lab/compare', '비교', 'Compare'), G('chain', '/pitching/lab/chain', '가속 순서', 'Kinetic chain')],
               [G('tempo', '/pitching/lab/tempo', '동작', 'Motion')], MINE('pitching')],
    batting: [[G('path', '/batting/lab/path', '궤적', 'Path', ['/batting', '/batting/lab']), G('turn', '/batting/lab/turn', '회전', 'Rotation'), G('com', '/batting/lab/com', '무게중심', 'Center of mass'), G('model', '/batting/lab/model', '연동 모델', 'Linked model')], [G('tempo', '/batting/lab/tempo', '동작', 'Motion')], MINE('batting')],
    golf: [[G('imp', '/golf/', '프로 2', 'Pro 2', ['/golf', '/golf/lab', '/golf/lab/impact']), G('pro2', '/golf/lab/pro1', '프로 1', 'Pro 1', ['/golf/lab/pro2']), G('pro', '/golf/lab/pro', '프로', 'Pro'), G('com', '/golf/lab/com', '무게중심', 'Center of mass'), G('hip', '/golf/lab/early-extension', '배치기', 'Early extension')],
           [G('tempo', '/golf/lab/tempo', '동작', 'Motion')], MINE('golf')],
    tennis: [[G('serve', '/tennis/lab/serve', '서브', 'Serve', ['/tennis', '/tennis/lab'])]],
  };
  const norm = p => (p.replace(/\/+$/, '') || '/');
  function isCur(t, path) {
    return [t.href, ...t.also].some(h => h.endsWith('/*') ? path.startsWith(h.slice(0, -1)) : norm(h) === path);
  }
  function css() {
    if (document.getElementById('labTabsCss')) return;
    const s = document.createElement('style'); s.id = 'labTabsCss';
    s.textContent = '.lab-tabs{position:relative;display:flex;align-items:stretch;gap:6px;margin:0 0 12px;border-bottom:1px solid var(--v3-line,#263048);overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}'
      + '.lab-tabs::-webkit-scrollbar{display:none}'
      + '.lab-tabs a{flex:none;white-space:nowrap;padding:9px 14px;font-size:14px;font-weight:600;color:var(--v3-mut,#8b94a8);text-decoration:none;border-bottom:2px solid transparent;margin-bottom:-1px}'
      + '.lab-tabs a[aria-current="page"]{color:var(--v3-tx,#eef2f8);border-bottom-color:var(--v3-acc,#38bdf8)}'
      + '.lab-tabs a:focus-visible{outline:2px solid var(--v3-acc,#38bdf8);outline-offset:2px}'
      + '.lab-tabs .lab-sep{flex:none;align-self:center;color:var(--v3-line2,#3a4560);font-size:13px;padding:0 1px;user-select:none}'
      + '.app-header .hub-link{flex:none;align-self:center;font-size:13px;font-weight:600;color:var(--v3-mut,#8b94a8);text-decoration:none;white-space:nowrap;padding:6px 4px}'
      + '.app-header .hub-link{display:inline-flex;align-items:center;gap:3px}'
      + '.app-header .hub-link .hub-arr{width:17px;height:17px;flex:none;margin-left:-3px}'
      + '.app-header .hub-link:hover{color:var(--v3-acc,#38bdf8)}'
      + '.lab-tabs-wrap{position:relative;margin:0 0 12px}.lab-tabs-wrap .lab-tabs{margin:0}'
      + '.lab-tabs-wrap .lt-arr{position:absolute;top:0;bottom:1px;width:34px;border:0;padding:0;cursor:pointer;color:var(--v3-tx,#eef2f8);font-size:20px;line-height:1;display:none;z-index:2}'
      + '.lab-tabs-wrap .lt-arr.l{left:0;background:linear-gradient(to right,var(--v3-bg,#0b1120) 55%,transparent);text-align:left;padding-left:4px}'
      + '.lab-tabs-wrap .lt-arr.r{right:0;background:linear-gradient(to left,var(--v3-bg,#0b1120) 55%,transparent);text-align:right;padding-right:4px}'
      + '.lab-tabs-wrap .lt-arr.on{display:block}.lab-tabs-wrap .lt-arr:hover{color:var(--v3-acc,#38bdf8)}'
      + '@media (max-width:380px){.app-header .hub-link{font-size:12px;padding:6px 0}}';   /* 12-17 넘치면 양 끝 화살표 (PC 좁은 창 = 터치 밀기 없음, 사용자) */   /* 좁은 폰 = 조금 작게 */
    document.head.appendChild(s);
  }
  function render(nav) {
    const sp = nav.dataset.sport || (location.pathname.match(/^\/(pitching|batting|golf|tennis)(\/|$)/) || [, 'pitching'])[1];
    const groups = TABS[sp] || TABS.pitching, en = (document.documentElement.lang || '').startsWith('en');
    const path = norm(location.pathname); let cur = null;
    nav.textContent = '';
    groups.forEach((g, gi) => {
      if (gi) { const s = document.createElement('span'); s.className = 'lab-sep'; s.setAttribute('aria-hidden', 'true'); s.textContent = '|'; nav.appendChild(s); }
      g.forEach(t => {
        const a = document.createElement('a'); a.href = t.href; a.textContent = en ? t.en : t.ko; a.dataset.tab = t.id;
        if (!cur && isCur(t, path)) { a.setAttribute('aria-current', 'page'); cur = a; } else a.setAttribute('data-jhs-same-tab', '');
        nav.appendChild(a);
      });
    });
    arrows(nav);   // 12-24 먼저: 처음 한 번 nav 를 감싸며 옮기면 밀어 둔 자리가 0 으로 돌아감 (폰에서 지금 탭이 끝에 잘림)
    if (cur) nav.scrollLeft = Math.max(0, cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2);
  }
  // 12-17 넘칠 때 양 끝 화살표 (누르면 한 화면의 70 % 밀기) · 마우스 휠 = 옆으로
  function arrows(nav) {
    let w = nav.parentElement;
    if (!w || !w.classList.contains('lab-tabs-wrap')) {
      w = document.createElement('div'); w.className = 'lab-tabs-wrap'; nav.parentNode.insertBefore(w, nav); w.appendChild(nav);
      ['l', 'r'].forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.className = 'lt-arr ' + k; b.textContent = k === 'l' ? '‹' : '›'; b.setAttribute('aria-label', k === 'l' ? '앞 탭' : '뒤 탭');
        b.onclick = () => nav.scrollBy({ left: (k === 'l' ? -1 : 1) * nav.clientWidth * .7, behavior: 'smooth' }); w.appendChild(b); });
      nav.addEventListener('scroll', () => upd(nav), { passive: true });
      nav.addEventListener('wheel', e => { if (nav.scrollWidth > nav.clientWidth + 1 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); nav.scrollLeft += e.deltaY; } }, { passive: false });
    }
    upd(nav);
  }
  function upd(nav) {
    const w = nav.parentElement; if (!w || !w.classList.contains('lab-tabs-wrap')) return;
    const x = nav.scrollLeft, mx = nav.scrollWidth - nav.clientWidth;
    w.querySelector('.lt-arr.l').classList.toggle('on', x > 2); w.querySelector('.lt-arr.r').classList.toggle('on', x < mx - 2);
  }
  function hub() {   // 12-17 사용자: 언어 스위치 왼쪽
    const box = document.querySelector('.app-header .header-right-actions'); if (!box) return;
    let h = box.querySelector('.hub-link');
    if (!h) { h = document.createElement('a'); h.className = 'hub-link'; h.href = '/'; h.setAttribute('data-jhs-same-tab', ''); box.insertBefore(h, box.firstChild); }
    h.innerHTML = '<svg class="hub-arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' + ((document.documentElement.lang || '').startsWith('en') ? 'Lab Hub' : '랩 허브');   // 12-17 화살표 크게
  }
  function init() {
    css(); hub();
    new MutationObserver(hub).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    const navs = document.querySelectorAll('nav[data-lab-tabs]'); if (!navs.length) return;
    const all = () => navs.forEach(render); all();
    new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    window.addEventListener('resize', () => navs.forEach(n => { const c = n.querySelector('a[aria-current]'); if (c) n.scrollLeft = Math.max(0, c.offsetLeft - (n.clientWidth - c.offsetWidth) / 2); upd(n); }));
  }
  window.JHSLabTabs = { TABS, render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
