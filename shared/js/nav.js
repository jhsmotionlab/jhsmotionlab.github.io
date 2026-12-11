/* 11-08 열기·닫기·뒤로 가기 공통 규칙 (허브·세 종목 앱·뷰어·처리방침·이용 안내)
   - 허브 → 앱·뷰어 = 같은 탭 (뒤로 가기·닫기 = 허브)
   - 앱 안의 링크(처리방침·이용 안내·엘리트 뷰어·다른 종목·허브·유튜브) = 새 탭 → 분석 결과가 남음
   - 닫기 = 새 탭으로 열렸으면 탭 닫기 · 이 사이트에서 같은 탭으로 왔으면 뒤로 · 아니면 fallback 주소
   쓰는 법: <button data-jhs-close="/golf/">닫기</button> (fallback 기본 = 허브 /) · 앱 = JHSNav.appLinks() */
(function () {
  function sameSiteReferrer() {
    try { return !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { return false; }
  }
  function close(fallback) {
    fallback = fallback || '/';
    const here = location.href;
    // 11-28 사용자 '닫기 안 되는 경우': 새 탭 닫기·뒤로 가기가 브라우저에서 막히거나 아무 일도 안 하면 (폰 Chrome 새 탭 = 뒤로 갈 곳 없음 등)
    //   잠시 뒤에도 이 화면 그대로면 fallback 주소로 이동
    const guard = () => setTimeout(() => { if (!document.hidden && location.href === here) location.href = fallback; }, 350);
    if (window.opener || history.length <= 1 || !sameSiteReferrer()) {   // 새 탭(target=_blank·window.open) 또는 바깥에서 온 페이지
      try { window.close(); } catch (e) {}
      guard(); return;
    }
    history.back(); guard();
  }
  // 앱 안의 링크 → 새 탭 (같은 페이지 안 #·메일·자바스크립트·내려받기는 그대로)
  function appLinks(root) {
    (root || document).querySelectorAll('a[href]').forEach((a) => {
      const h = a.getAttribute('href') || '';
      if (!h || h.startsWith('#') || h.startsWith('mailto:') || h.startsWith('javascript:') || a.hasAttribute('download') || a.dataset.jhsSameTab != null) return;
      a.target = '_blank';
      const rel = new Set((a.rel || '').split(/\s+/).filter(Boolean)); rel.add('noopener'); a.rel = [...rel].join(' ');
    });
  }
  function bind(root) {
    (root || document).querySelectorAll('[data-jhs-close]').forEach((b) => {
      if (b.__jhsNav) return; b.__jhsNav = true;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); close(b.getAttribute('data-jhs-close') || '/'); });
    });
  }
  window.JHSNav = { close, appLinks, bind };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => bind()); else bind();
})();
