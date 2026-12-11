/* 11-08 효율: 외부 아이콘 라이브러리(Lucide CDN 74 KB) 대신 쓰는 13 개만 (lucide-static 0.344.0, ISC 라이선스)
   기존 코드의 <i data-lucide="이름"> · lucide.createIcons() 를 그대로 받음. 아이콘 추가 = 아래 표에 한 줄 */
(function () {
  const I = {"activity": "<path d=\"M22 12h-4l-3 9L9 3l-3 9H2\"/>","alert-triangle": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z\"/> <path d=\"M12 9v4\"/> <path d=\"M12 17h.01\"/>","box": "<path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\"/> <path d=\"m3.3 7 8.7 5 8.7-5\"/> <path d=\"M12 22V12\"/>","file-text": "<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/> <path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/> <path d=\"M10 9H8\"/> <path d=\"M16 13H8\"/> <path d=\"M16 17H8\"/>","flag-triangle-right": "<path d=\"M7 22V2l10 5-10 5\"/>","images": "<path d=\"M18 22H4a2 2 0 0 1-2-2V6\"/> <path d=\"m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18\"/> <circle cx=\"12\" cy=\"8\" r=\"2\"/> <rect width=\"16\" height=\"16\" x=\"6\" y=\"2\" rx=\"2\"/>","info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M12 16v-4\"/> <path d=\"M12 8h.01\"/>","mouse-pointer-click": "<path d=\"m9 9 5 12 1.8-5.2L21 14Z\"/> <path d=\"M7.2 2.2 8 5.1\"/> <path d=\"m5.1 8-2.9-.8\"/> <path d=\"M14 4.1 12 6\"/> <path d=\"m6 12-1.9 2\"/>","shield-check": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/> <path d=\"m9 12 2 2 4-4\"/>","sparkles": "<path d=\"m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z\"/> <path d=\"M5 3v4\"/> <path d=\"M19 17v4\"/> <path d=\"M3 5h4\"/> <path d=\"M17 19h4\"/>","video": "<path d=\"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5\"/> <rect x=\"2\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\"/>","user": "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/> <circle cx=\"12\" cy=\"7\" r=\"4\"/>","x": "<path d=\"M18 6 6 18\"/> <path d=\"m6 6 12 12\"/>","zap": "<polygon points=\"13 2 3 14 12 14 11 22 21 10 12 10 13 2\"/>"};
  function createIcons() {
    document.querySelectorAll('i[data-lucide]').forEach((el) => {
      const n = el.getAttribute('data-lucide'), body = I[n];
      if (!body) return;
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [k, v] of Object.entries({ xmlns: 'http://www.w3.org/2000/svg', width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v);
      s.setAttribute('class', ('lucide lucide-' + n + ' ' + (el.getAttribute('class') || '')).trim());
      for (const a of el.attributes) if (a.name !== 'class' && a.name !== 'data-lucide') s.setAttribute(a.name, a.value);
      s.innerHTML = body;
      el.replaceWith(s);
    });
  }
  window.lucide = { createIcons, icons: I };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', createIcons); else createIcons();
})();
