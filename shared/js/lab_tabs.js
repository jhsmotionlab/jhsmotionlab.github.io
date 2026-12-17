/* 12-17 랩 탭 줄 (공통) — 모든 랩 페이지·유형·분석 화면이 이 한 곳의 목록을 씀.
   쓰는 법: <nav class="lab-tabs" data-lab-tabs aria-label="랩"></nav> + <script src="/shared/js/lab_tabs.js"></script>
   종목 = nav 의 data-sport 또는 주소 첫 칸 · 분류 사이 = | · 넘치면 옆으로 밀기 (지금 탭이 보이게 자동으로 밀어 둠)
   말 = <html lang> (en / 그 밖 = 한국어), 바뀌면 따라 바뀜
   12-17 위 제목 줄 오른쪽 언어 스위치 왼쪽 '‹ 랩 허브' (로고·제목도 허브 링크 · 하단 종목 링크는 뺌) */
(function () {
  const G = (id, href, ko, en, also) => ({ id, href, ko, en, also: also || [] });
  const MINE = sp => [G('ana', `/${sp}/analysis`, '분석', 'Analysis', [`/${sp}/analysis/*`]), G('types', `/${sp}/types`, '유형', 'Types'), G('self', `/${sp}/lab/self`, '셀프 3D', 'Self 3D')];
  // 분류: 들여다보기 | 놀이 | 내 동작
  const TABS = {
    pitching: [[G('pro', '/pitching/lab/pro', '프로', 'Pro'), G('wrist', '/pitching/lab/wrist', '손목', 'Wrist'), G('turn', '/pitching/lab/turn', '골반·어깨', 'Hips & shoulders'),
                G('model', '/pitching/lab/model', '연동 모델', 'Linked model')],
               [G('tempo', '/pitching', '동작', 'Motion', ['/pitching/lab', '/pitching/lab/tempo'])], MINE('pitching')],
    batting: [[G('pro', '/batting/lab/pro', '프로', 'Pro')], [G('tempo', '/batting', '동작', 'Motion', ['/batting/lab', '/batting/lab/tempo'])], MINE('batting')],
    golf: [[G('imp', '/golf/', '프로 2', 'Pro 2', ['/golf', '/golf/lab', '/golf/lab/impact']), G('pro2', '/golf/lab/pro1', '프로 1', 'Pro 1', ['/golf/lab/pro2']), G('pro', '/golf/lab/pro', '프로', 'Pro')],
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
      + '@media (max-width:380px){.app-header .hub-link{font-size:12px;padding:6px 0}}';   /* 좁은 폰 = 조금 작게 */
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
    if (cur) nav.scrollLeft = Math.max(0, cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2);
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
    window.addEventListener('resize', () => navs.forEach(n => { const c = n.querySelector('a[aria-current]'); if (c) n.scrollLeft = Math.max(0, c.offsetLeft - (n.clientWidth - c.offsetWidth) / 2); }));
  }
  window.JHSLabTabs = { TABS, render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
