/**
 * JHS Motion Lab Unified Version Manager
 * Single Source of Truth version injector across Pitching, Batting & Golf AI web apps.
 * Automatically synchronizes header version badges, about modals, and PDF report metadata.
 */
(function() {
  'use strict';

  // 1. Initial fallback configuration (Ensures zero-flicker instant rendering)
  const DEFAULT_CONFIG = {
    platform_version: "v2.1.0",
    pitching_version: "v2.1.5",
    batting_version: "v2.1.0",
    golf_version: "v1.0.0",
    release_date: "2026-10-20",
    build: "20261020-v2.1.0"
  };

  window.JHS_VERSION = Object.assign({}, DEFAULT_CONFIG);

  // 2. Identify current service context
  function getServiceContext() {
    const path = window.location.pathname.toLowerCase();
    if (path.includes('pitching') || document.title.includes('피칭') || document.title.includes('Pitching')) {
      return 'pitching';
    } else if (path.includes('batting') || document.title.includes('배팅') || document.title.includes('Batting')) {
      return 'batting';
    } else if (path.includes('/golf') || document.title.includes('골프') || document.title.includes('Golf')) {
      return 'golf';
    }
    return 'platform';
  }

  function getActiveVersionString() {
    const ctx = getServiceContext();
    if (ctx === 'pitching') return window.JHS_VERSION.pitching_version || window.JHS_VERSION.platform_version;
    if (ctx === 'batting') return window.JHS_VERSION.batting_version || window.JHS_VERSION.platform_version;
    if (ctx === 'golf') return window.JHS_VERSION.golf_version || window.JHS_VERSION.platform_version;
    return window.JHS_VERSION.platform_version;
  }

  // 3. Inject CSS for version badges (Ensures cross-page styling consistency)
  function ensureBadgeStyles() {
    if (document.getElementById('jhs-version-style')) return;
    const style = document.createElement('style');
    style.id = 'jhs-version-style';
    style.textContent = `
      .app-version-badge {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        font-family: 'JetBrains Mono', 'Outfit', -apple-system, monospace, sans-serif !important;
        font-size: 0.70rem !important;
        font-weight: 700 !important;
        color: #38bdf8 !important;
        background: rgba(56, 189, 248, 0.12) !important;
        border: 1px solid rgba(56, 189, 248, 0.32) !important;
        padding: 2px 8px !important;
        border-radius: 9999px !important;
        letter-spacing: 0.03em !important;
        margin-left: 8px !important;
        vertical-align: middle !important;
        box-shadow: 0 0 10px rgba(56, 189, 248, 0.18) !important;
        line-height: 1.25 !important;
        user-select: none !important;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
        cursor: default !important;
        flex-shrink: 0 !important;
      }
      .app-version-badge:hover {
        background: rgba(56, 189, 248, 0.22) !important;
        border-color: rgba(56, 189, 248, 0.6) !important;
        box-shadow: 0 0 14px rgba(56, 189, 248, 0.35) !important;
        transform: translateY(-1px) !important;
      }
      @media (max-width: 480px) {
        .app-version-badge {
          font-size: 0.64rem !important;
          padding: 1px 6px !important;
          margin-left: 6px !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  // 4. Update UI Elements with active version
  function applyVersionToDOM() {
    ensureBadgeStyles();
    const ver = getActiveVersionString();

    // A. Header Brand Badge
    let badge = document.querySelector('.app-version-badge');
    if (badge) {
      badge.textContent = ver;
    } else {
      // Find suitable attachment point in header
      const brandH1 = document.querySelector('.brand-info h1') || 
                      document.querySelector('.brand-wrapper h1') ||
                      document.querySelector('header.app-header h1');
      if (brandH1) {
        badge = document.createElement('span');
        badge.className = 'app-version-badge';
        badge.textContent = ver;
        badge.title = `JHS Motion Lab AI ${ver} (Build ${window.JHS_VERSION.build || 'core'})`;
        brandH1.appendChild(badge);
      }
    }

    // B. Explicit version target tags
    const targets = document.querySelectorAll('.app-version-val, [data-version-target]');
    targets.forEach(el => {
      el.textContent = ver;
    });
  }

  // 5. Fetch live version.json from backend asynchronously
  async function fetchLiveVersion() {
    try {
      const res = await fetch('/shared/version.json?t=' + Date.now(), { cache: 'no-cache' });
      if (res.ok) {
        const data = await res.json();
        Object.assign(window.JHS_VERSION, data);
        applyVersionToDOM();
      }
    } catch (e) {
      // Fallback already applied, ignore network failures in offline/standalone environments
    }
  }

  // 6. DOM Lifecycle bindings
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      applyVersionToDOM();
      fetchLiveVersion();
    });
  } else {
    applyVersionToDOM();
    fetchLiveVersion();
  }

  // 7. Re-sync when modals open or dynamic language switches occur
  window.addEventListener('load', applyVersionToDOM);
  document.addEventListener('click', (e) => {
    if (e.target.closest('#btnOpenAboutModal') || e.target.closest('.lang-btn')) {
      setTimeout(applyVersionToDOM, 50);
      setTimeout(applyVersionToDOM, 250);
    }
  });

  // Export helper for external scripts (e.g. PDF report generator)
  window.getJHSAppVersion = getActiveVersionString;
})();
