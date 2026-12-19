/**
 * JHS Motion Lab Main Portal - Application Script
 * AI Motion Analysis Platform
 */

// Global Configuration (Auto-detect jhsmotionlab.com vs Localhost)
const isProduction = window.location.hostname.includes('jhsmotionlab.com');
const defaultHost = isProduction ? window.location.origin : ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http://localhost' : `http://${window.location.hostname}`);

window.JHS_CONFIG = {
  apiBase: localStorage.getItem('jhs_api_base') || (isProduction ? window.location.origin : `${defaultHost}:8000`),
  battingBase: localStorage.getItem('jhs_batting_base') || (isProduction ? window.location.origin : `${defaultHost}:8001`),
  youtubeChannelUrl: 'https://www.youtube.com/@JHSmotionlab',
};

document.addEventListener('DOMContentLoaded', () => {
  initSportsFilter();
  if (window.lucide) {
    lucide.createIcons();
  }
});

/**
 * Filter Sports Catalog by category tabs
 */
function initSportsFilter() {
  const tabs = document.querySelectorAll('.tab-btn');
  const cards = document.querySelectorAll('.sport-card');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const filter = tab.getAttribute('data-filter');

      cards.forEach(card => {
        const category = card.getAttribute('data-category');
        if (filter === 'all' || category.includes(filter)) {
          card.style.display = 'flex';
          card.style.opacity = '0';
          setTimeout(() => {
            card.style.opacity = '1';
            card.style.transition = 'opacity 0.25s ease';
          }, 10);
        } else {
          card.style.display = 'none';
        }
      });
    });
  });
}

/**
 * Launch service module
 */
function launchModule(modulePath) {
  window.open(`https://www.jhsmotionlab.com${modulePath}`, '_blank');
}



/**
 * Main Portal I18n Multilingual Manager (KR ⇄ EN)
 */
function getInitialMainLang() {
  const urlLang = new URLSearchParams(window.location.search).get('lang');
  if (urlLang === 'en' || urlLang === 'ko') return urlLang;
  const saved = localStorage.getItem('jhs_lang');
  if (saved === 'en' || saved === 'ko') return saved;
  const browserLang = (navigator.language || navigator.userLanguage || '').toLowerCase();
  return browserLang.startsWith('ko') ? 'ko' : 'en';
}
const MainI18n = {
  currentLang: getInitialMainLang(),

  dict: {
    ko: {
      navBaseball: "야구 AI 스튜디오",
      navCatalog: "동작 분석 라인업",
      navPitching: "피칭 AI 스튜디오",
      navBatting: "배팅 AI 스튜디오",
      btnHeaderBaseball: "야구 AI 스튜디오",
      heroPill: "AI 동작 분석",
      heroTitle: "AI 동작 분석과<br><span class=\"highlight\">3D 동작 데이터</span>",
      heroDesc: "스마트폰 영상 기반으로 관절 움직임을 추적하고 동작 구간별 역학 데이터를 제공합니다.<br>일상 훈련 및 생활체육 현장에서 활용 가능한 모션 분석 도구를 연구·개발하고 있습니다.",
      heroBtnBaseball: "야구 AI 스튜디오",
      heroBtnExplore: "분석 종목 둘러보기",
      statVal1: "야구 분석 서비스",
      statLabel1: "피칭 및 배팅 분석 스튜디오 운영 중",
      statVal2: "3D 벤치마크",
      statLabel2: "4단계 암슬롯 실측과 스무딩 매칭",
      statVal3: "영상 기반 분석",
      statLabel3: "2D 스마트폰 측면 촬영 영상 지원",
      catalogTag: "SPORTS SUITE",
      catalogTitle: "동작 분석 종목",
      catalogDesc: "현재 야구 분석(피칭/배팅) 서비스가 운영 중이며, 추가 종목을 순차적으로 연구하고 있습니다.",
      tabAll: "전체",
      tabBaseball: "야구",
      tabRunning: "러닝",
      tabBall: "구기 종목",
      badgeLive: "운영 중",
      badgePhase: "연구 중",
      badgePlanned: "기획 중",
      btnInDev: "연구 개발 중",
      btnPlanned: "서비스 기획 중",
      cards: {
        pitching: {
          title: "야구 피칭",
          summary: "투구 5대 이벤트 자동 감지, 4단계 암슬롯 분류 및 경계선 스무딩 3D 비교.",
          bullets: [
            "5대 투구 이벤트 구간 자동 감지",
            "4단계 암슬롯(오버·하이3/4·로우3/4·사이드)과 스무딩 매칭",
            "온디맨드 3D 뷰어 및 시계열 역학 차트 제공"
          ],
          btn: "피칭 AI 스튜디오"
        },
        batting: {
          title: "야구 배팅",
          summary: "타격 4대 이벤트 감지, 골반-어깨 분리 꼬임각(X-Factor) 및 앞무릎 브레이싱 분석.",
          bullets: [
            "타격 4대 이벤트 구간 자동 감지",
            "X-Factor 분리 꼬임각 및 손목 가속도 분석",
            "프로 타자 실측 시계열 데이터 비교"
          ],
          btn: "배팅 AI 스튜디오"
        },
        running: {
          title: "러닝 / 스프린트",
          summary: "러닝 동작의 보폭 비율, 케이던스 및 착지 밸런스 분석.",
          bullets: [
            "보폭 비율 및 케이던스 측정",
            "착지 충격각 및 좌우 대칭 점검"
          ]
        },
        basketball: {
          title: "농구 슛",
          summary: "슈팅 릴리스 타점 각도 및 체공 밸런스 분석.",
          bullets: [
            "릴리스 타점 및 각도 분석",
            "점프 및 착지 안정성 평가"
          ]
        },
        tennis: {
          title: "테니스 / 배드민턴",
          summary: "서브 타점 및 라켓 스윙 궤적의 회전축 분석.",
          bullets: [
            "서브 최고 타점 및 어깨 회전 분석",
            "스윙 가속 구간 측정"
          ]
        },
        soccer: {
          title: "축구 킥",
          summary: "디딤발 위치와 무릎 스냅 각도 및 킥 동작 궤적 분석.",
          bullets: [
            "디딤발 위치 및 지지 각도",
            "무릎 스냅 속도 분석"
          ]
        }
      },
      footerCompanyBrand: "JHS Motion Lab",
      footerCompanyDesc: "스포츠 생활화를 위한 AI 동작 분석 플랫폼",
      footerLinkHub: "연구실 허브",
      footerLinkPitching: "피칭 AI 스튜디오",
      footerLinkBatting: "배팅 AI 스튜디오",
      footerLinkYoutube: "YouTube"
    },
    en: {
      navBaseball: "Baseball AI Studio",
      navCatalog: "Sports Lineup",
      navPitching: "Pitching AI Studio",
      navBatting: "Hitting AI Studio",
      btnHeaderBaseball: "Baseball AI Studio",
      heroPill: "AI Motion Analysis",
      heroTitle: "AI Motion Analysis &<br><span class=\"highlight\">3D Motion Data</span>",
      heroDesc: "Tracking skeletal kinematics from smartphone videos to deliver joint mechanics across motion phases.<br>Developing daily screening tools for athletes, coaches, and sports enthusiasts.",
      heroBtnBaseball: "Baseball AI Studio",
      heroBtnExplore: "Explore Sports Suite",
      statVal1: "Baseball Suites",
      statLabel1: "Pitching & Hitting AI Studios Live",
      statVal2: "3D Benchmarks",
      statLabel2: "4 Arm Slots & Continuous Smoothing",
      statVal3: "Video AI",
      statLabel3: "2D Smartphone Side Angle Supported",
      catalogTag: "SPORTS SUITE",
      catalogTitle: "Sports Analysis Lineup",
      catalogDesc: "Baseball pitching & hitting analysis suites are live, with further sports in active R&D.",
      tabAll: "All",
      tabBaseball: "Baseball",
      tabRunning: "Running",
      tabBall: "Ball Sports",
      badgeLive: "Live",
      badgePhase: "In R&D",
      badgePlanned: "Planned",
      btnInDev: "In Development",
      btnPlanned: "Planned",
      cards: {
        pitching: {
          title: "Baseball Pitching",
          summary: "5 pitching events detection, 4-stage arm slot classification & continuous smoothing 3D comparison.",
          bullets: [
            "Automatic detection of 5 pitching events",
            "4 arm slots (Overhand, High/Low 3/4, Sidearm) & smoothing",
            "On-demand 3D viewer & time-series kinetic charts"
          ],
          btn: "Pitching AI Studio"
        },
        batting: {
          title: "Baseball Hitting",
          summary: "4 hitting events detection, pelvic-shoulder X-Factor & front knee bracing analysis.",
          bullets: [
            "Automatic detection of 4 hitting events",
            "X-Factor separation angle & wrist acceleration",
            "1:1 comparison against pro hitter time-series data"
          ],
          btn: "Hitting AI Studio"
        },
        running: {
          title: "Running / Sprint",
          summary: "Stride ratio, cadence & foot-strike balance analysis.",
          bullets: [
            "Stride ratio & cadence measurement",
            "Impact angle & bilateral symmetry check"
          ]
        },
        basketball: {
          title: "Basketball Shot",
          summary: "Shooting release point, angle & airborne balance analysis.",
          bullets: [
            "Release point & launch angle analysis",
            "Jump & landing stability assessment"
          ]
        },
        tennis: {
          title: "Tennis / Badminton",
          summary: "Serve contact point & racquet swing trajectory analysis.",
          bullets: [
            "Peak serve reach & shoulder rotation analysis",
            "Swing acceleration phase measurement"
          ]
        },
        soccer: {
          title: "Soccer Kick",
          summary: "Plant foot placement, knee snap angle & kick trajectory.",
          bullets: [
            "Plant foot placement & support angle",
            "Knee snap velocity analysis"
          ]
        }
      },
      footerCompanyBrand: "JHS Motion Lab",
      footerCompanyDesc: "AI Motion Analysis Platform for Everyday Athletes",
      footerLinkHub: "Lab Hub",
      footerLinkPitching: "Pitching AI Studio",
      footerLinkBatting: "Hitting AI Studio",
      footerLinkYoutube: "YouTube"
    }
  },

  setLang(lang) {
    if (lang !== 'ko' && lang !== 'en') return;
    this.currentLang = lang;
    localStorage.setItem('jhs_lang', lang);
    this.apply();
  },

  apply() {
    const lang = this.currentLang;
    const t = this.dict[lang];

    document.title = (lang === 'en') ? 'JHS Motion Lab | AI Motion Analysis' : 'JHS Motion Lab | AI Motion Analysis';

    const btnLangKo = document.getElementById('btnLangKo');
    const btnLangEn = document.getElementById('btnLangEn');
    if (btnLangKo) btnLangKo.classList.toggle('active', lang === 'ko');
    if (btnLangEn) btnLangEn.classList.toggle('active', lang === 'en');

    // 2. Header Links
    const navLinks = document.querySelectorAll('.nav-links .nav-item a');
    if (navLinks.length >= 4) {
      navLinks[0].textContent = t.navBaseball;
      navLinks[1].textContent = t.navCatalog;
      navLinks[2].innerHTML = `${t.navPitching} <span class="nav-badge-live">LIVE</span>`;
      navLinks[3].innerHTML = `${t.navBatting} <span class="nav-badge-live">LIVE</span>`;
    }
    const headerBtn = document.querySelector('#headerBtnBaseball span');
    if (headerBtn) headerBtn.textContent = t.btnHeaderBaseball;

    // 3. Hero Section
    const heroPill = document.querySelector('.hero-pill');
    if (heroPill) {
      heroPill.innerHTML = `<i data-lucide="activity" style="width: 14px; height: 14px; stroke: var(--cyan-primary);"></i> ${t.heroPill}`;
      if (window.lucide) lucide.createIcons();
    }
    const heroTitle = document.querySelector('#heroSection .hero-title');
    if (heroTitle) heroTitle.innerHTML = t.heroTitle;
    const heroDesc = document.querySelector('#heroSection .hero-desc');
    if (heroDesc) heroDesc.innerHTML = t.heroDesc;
    const heroBtn1 = document.querySelector('#btnExploreSports span');
    if (heroBtn1) heroBtn1.textContent = t.heroBtnBaseball;
    const heroBtn2 = document.querySelector('.hero-cta-group .btn-secondary span');
    if (heroBtn2) heroBtn2.textContent = t.heroBtnExplore;

    // 4. Quick Stats
    const statCards = document.querySelectorAll('.hero-stats .stat-card');
    if (statCards.length >= 3) {
      statCards[0].querySelector('.stat-val').textContent = t.statVal1;
      statCards[0].querySelector('.stat-label').textContent = t.statLabel1;
      statCards[1].querySelector('.stat-val').textContent = t.statVal2;
      statCards[1].querySelector('.stat-label').textContent = t.statLabel2;
      statCards[2].querySelector('.stat-val').textContent = t.statVal3;
      statCards[2].querySelector('.stat-label').textContent = t.statLabel3;
    }

    // 5. Catalog Head & Tabs
    const catTag = document.querySelector('#sportsCatalog .section-tag');
    if (catTag) catTag.textContent = t.catalogTag;
    const catTitle = document.querySelector('#sportsCatalog .section-title');
    if (catTitle) catTitle.textContent = t.catalogTitle;
    const catDesc = document.querySelector('#sportsCatalog .section-desc');
    if (catDesc) catDesc.textContent = t.catalogDesc;

    const tabs = document.querySelectorAll('.filter-tabs .tab-btn');
    if (tabs.length >= 4) {
      tabs[0].textContent = t.tabAll;
      tabs[1].textContent = t.tabBaseball;
      tabs[2].textContent = t.tabRunning;
      tabs[3].textContent = t.tabBall;
    }

    // 6. Sports Cards
    const updateCard = (cardId, cardData, badgeText, btnText) => {
      const card = document.getElementById(cardId);
      if (!card) return;
      const title = card.querySelector('.card-title');
      if (title) title.textContent = cardData.title;
      const summary = card.querySelector('.card-summary');
      if (summary) summary.textContent = cardData.summary;
      const badge = card.querySelector('.status-badge');
      if (badge && badgeText) badge.textContent = badgeText;
      const bullets = card.querySelectorAll('.feature-list .feature-item span:last-child');
      bullets.forEach((span, i) => {
        if (cardData.bullets[i]) span.textContent = cardData.bullets[i];
      });
      const btn = card.querySelector('.btn-card-action span');
      if (btn && btnText) btn.textContent = btnText;
    };

    updateCard('cardPitching', t.cards.pitching, t.badgeLive, t.cards.pitching.btn);
    updateCard('cardBatting', t.cards.batting, t.badgeLive, t.cards.batting.btn);
    updateCard('cardRunning', t.cards.running, t.badgePhase, t.btnInDev);
    updateCard('cardBasketball', t.cards.basketball, t.badgePlanned, t.btnPlanned);
    updateCard('cardTennis', t.cards.tennis, t.badgePlanned, t.btnPlanned);
    updateCard('cardSoccer', t.cards.soccer, t.badgePlanned, t.btnPlanned);

    // 7. Standard Unified Footer Bindings
    const fBrand = document.getElementById('footerCompanyBrand');
    if (fBrand) fBrand.textContent = t.footerCompanyBrand;
    const fDesc = document.getElementById('footerCompanyDesc');
    if (fDesc) fDesc.textContent = t.footerCompanyDesc;
    const fHub = document.getElementById('footerLinkHub');
    if (fHub && t.footerLinkHub) fHub.textContent = t.footerLinkHub;
    const fPitch = document.getElementById('footerLinkPitching');
    if (fPitch && t.footerLinkPitching) fPitch.textContent = t.footerLinkPitching;
    const fBat = document.getElementById('footerLinkBatting');
    if (fBat && t.footerLinkBatting) fBat.textContent = t.footerLinkBatting;
    const fYoutube = document.getElementById('footerLinkYoutube');
    if (fYoutube && t.footerLinkYoutube) fYoutube.textContent = t.footerLinkYoutube;
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const btnLangKo = document.getElementById('btnLangKo');
  const btnLangEn = document.getElementById('btnLangEn');
  if (btnLangKo) btnLangKo.addEventListener('click', () => MainI18n.setLang('ko'));
  if (btnLangEn) btnLangEn.addEventListener('click', () => MainI18n.setLang('en'));

  MainI18n.apply();
});

