/* 12-19 랩 페이지 공통 (shared/lab/*.html 이 머리에서 불러옴) — 언어 고르기·버튼 · 랩 방문 1 회 (Pages 에서도 셈)
   LabUI.lang() = 저장된 말 (ko/en) · LabUI.onLang(cb) = KR/EN 버튼 누르면 저장 후 cb(lang) · LabUI.mark(lang) = 버튼 켜짐 표시 */
(function () {
  const sport = (location.pathname.match(/^\/(pitching|batting|golf|tennis)(\/|$)/) || [])[1];
  window.LabUI = {
    sport,
    lang() { try { return localStorage.getItem('jhs_lang') === 'en' ? 'en' : 'ko'; } catch (e) { return 'ko'; } },
    onLang(cb) { document.querySelectorAll('.lang-btn').forEach(b => b.onclick = () => { try { localStorage.setItem('jhs_lang', b.dataset.lang); } catch (e) {} cb(b.dataset.lang); }); },
    mark(lang) { document.querySelectorAll('.lang-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === lang)); },
  };
  if (sport) try { fetch('/api/lab/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sport }), keepalive: true }).catch(() => {}); } catch (e) {}
})();
