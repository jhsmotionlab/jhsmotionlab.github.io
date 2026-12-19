/* 12-19 다음 페이지 미리 받기 (허브·랩 탭·카드 링크) — 손가락·마우스가 링크에 닿으면 그 페이지 문서를 미리 받아, 누를 때 바로 열림
   크롬·삼성 인터넷 = speculation rules (moderate: PC 마우스 올림 · 폰 누르기 시작), 그 밖 (파이어폭스 등) = 닿을 때 <link rel=prefetch>
   prerender 는 안 씀: 미리 열린 화면이 방문 수 (/api/lab/visit) 를 보내지 않게 · 같은 사이트 링크만, /api·/admin·새 창 링크 뺌 */
(function () {
  if (window.__jhsPrefetch) return; window.__jhsPrefetch = 1;
  const skip = ['/api/*', '/admin*', '/*/api/*'];
  if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
    const s = document.createElement('script'); s.type = 'speculationrules';
    s.textContent = JSON.stringify({ prefetch: [{ source: 'document', eagerness: 'moderate',
      where: { and: [{ href_matches: '/*' }, { not: { href_matches: skip } }, { not: { selector_matches: '[target=_blank], [download], [rel~=nofollow]' } }] } }] });
    document.head.appendChild(s); return;
  }
  const done = new Set();
  const go = e => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.search || /^\/(api|admin)|\/api\//.test(u.pathname) || u.pathname === location.pathname || done.has(u.pathname)) return;
    done.add(u.pathname); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.appendChild(l);
  };
  addEventListener('pointerover', go, { passive: true }); addEventListener('touchstart', go, { passive: true });
})();
