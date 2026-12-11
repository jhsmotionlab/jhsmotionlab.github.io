// 내 기록 화면 (피칭·배팅 공통, 11-07 사용자 "내 피칭 기록 · 내 배팅 기록") — 골프 사본 '내 스윙 기록' (11-05) 과 같은 동작·문구
//   기기에 무작위 번호(hid) 하나 + 동의 버전만 저장. 켜져 있을 때만 분석 요청에 history 를 붙임. 끄기·지우기 = 서버 기록 전부 삭제
//   쓰기: const MH = MotionHistory.init({ sport: 'pitching'|'batting', api: '/api/history', lang: () => 'ko'|'en',
//           settingIn: 줄 요소 (켜기 단추를 그 줄 오른쪽에, 11-12 기본) 또는 settingAfter: 요소 (그 뒤 새 줄), cardIn: 요소 (비교 카드를 그 안 끝에) })
//         요청 body.history = MH.body() · 결과 뒤 MH.render(result.history) · 새 분석 시작 MH.hide() · 언어 바꿈 MH.relabel()
(function () {
  'use strict';
  const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NAME = { pitching: { ko: '피칭', en: 'pitching', unit: { ko: '투구', en: 'pitches' }, grp: { ko: '같은 투구 손', en: 'same throwing hand' } },
                 batting: { ko: '배팅', en: 'batting', unit: { ko: '스윙', en: 'swings' }, grp: { ko: '같은 타석', en: 'same batting side' } },
                 golf: { ko: '스윙', en: 'swing', unit: { ko: '스윙', en: 'swings' }, grp: { ko: '같은 촬영 방향', en: 'same view' } } };   // 11-12 클럽 칸 뺌   // 11-07 밤 골프도 공통
  const TXT = (sport, en) => {
    const N = NAME[sport], u = N.unit[en ? 'en' : 'ko'], g = N.grp[en ? 'en' : 'ko'];
    return en ? {
      toggle: 'My history', manage: 'Manage', title: `Keep my ${N.en} history`,
      body: `When on, each analysis is saved for this device so you can <b>compare with your usual ${N.en}</b> (form change and condition check).<br><br>`
        + '<b>Kept</b>: date and time, hand, height, view and club (golf), timing, analysis values, joint positions (point coordinates)<br>'
        + '<b>Not kept</b>: video, audio, name, contact, IP. No account — a random number stored only on this device.<br>'
        + `<b>Retention</b>: 1 year (up to 200 ${u}). Turning it off deletes your server history immediately.<br>`
        + '<b>Note</b>: clearing browser data or using another device loses access to past history.<br>'
        + '<a href="/privacy#en" target="_blank" rel="noopener" style="color:#93c5fd">Privacy Policy</a>',
      agree: 'Agree and turn on', cancel: 'Cancel', offQ: `Turning history off deletes all your saved ${u} on the server. Turn off?`,
      card: 'Compared with my usual', need: (n, k) => `${n} saved (${g}) — comparison starts after ${k}.`,
      sub: n => `vs your previous ${n} (${g})`, same: 'as usual', higher: 'higher than usual', lower: 'lower than usual', usual: 'usual',
      saved: n => `Saved (${n} total)`, notSaved: { retake: 'Not saved: re-recording recommended.', full: 'Not saved: storage is full.', consent: 'Not saved: consent changed. Please turn history on again.' },
      mTitle: `My ${N.en} history`, mEmpty: 'Nothing saved yet.', mCount: (n, a, b) => `${n} saved · ${a} – ${b}`, mDel: 'Delete all (turn off)', mClose: 'Close', deleted: n => `Deleted ${n}.`
    } : {
      toggle: '내 기록',   // 11-12 사용자: 종목 이름 빼고 신장 줄에 (세 종목 공통)
      manage: '기록 관리', title: `내 ${N.ko} 기록 남기기`,
      body: `켜 두면 분석할 때마다 이 기기의 ${N.ko} 동작을 쌓아 <b>평소의 나와 비교</b>(자세 변화·컨디션 점검)해 드립니다.<br><br>`
        + '<b>남기는 것</b>: 날짜·시각, 손(투구·타석·스윙), 키, 촬영 방향·클럽(골프), 동작 시점, 분석 수치, 관절 위치(점 좌표)<br>'
        + '<b>남기지 않는 것</b>: 영상·소리·이름·연락처·IP. 계정 없이 이 기기에만 있는 무작위 번호로 구분합니다.<br>'
        + '<b>보관</b>: 1년 (최대 200회). 언제든 끄면 서버 기록이 바로 모두 지워집니다.<br>'
        + '<b>주의</b>: 브라우저 데이터를 지우거나 다른 기기에서는 이전 기록을 볼 수 없습니다.<br>'
        + '<a href="/privacy" target="_blank" rel="noopener" style="color:#93c5fd">개인정보 처리방침 전문 보기</a>',
      agree: '동의하고 켜기', cancel: '취소', offQ: `기록을 끄면 서버에 쌓인 내 ${N.ko} 기록이 모두 지워집니다. 끌까요?`,
      card: '나와 비교', need: (n, k) => `${g} 기록 ${n}회 — ${k}회 이상 쌓이면 평소와 비교해 드립니다.`,
      sub: n => `${g} 이전 ${n}회와 비교`, same: '평소와 비슷', higher: '평소보다 큼', lower: '평소보다 작음', usual: '평소',
      saved: n => `기록 저장됨 (총 ${n}회)`, notSaved: { retake: '다시 찍기 권장 영상이라 기록하지 않았습니다.', full: '기록 공간이 가득 차 저장하지 않았습니다.', consent: '기록 동의가 바뀌어 저장하지 않았습니다. 기록을 다시 켜 주세요.' },
      mTitle: `내 ${N.ko} 기록`, mEmpty: '아직 저장된 기록이 없습니다.', mCount: (n, a, b) => `저장된 기록 ${n}회 · ${a} ~ ${b}`, mDel: '기록 모두 지우기 (끄기)', mClose: '닫기', deleted: n => `기록 ${n}회를 지웠습니다.`
    };
  };
  const CSS = '.mh-set{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px}'
    + '.mh-inline{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;row-gap:8px}.mh-inline .mh-set{margin:0 0 0 auto}'   // 11-12 폰: 좁으면 다음 줄로 (피칭·골프 setting-item 도)
    + '.mh-set label{display:flex;align-items:center;gap:8px;cursor:pointer;margin:0;font-size:13.5px;color:#e2e8f0;font-weight:600}'
    + '.mh-set input{width:18px;height:18px}.mh-set a{font-size:12px;color:#93c5fd}'
    + '.mh-card{margin-top:10px;padding:10px 12px;border:1px solid rgba(56,189,248,.35);border-radius:10px;background:rgba(15,23,42,.6);color:#e2e8f0;font-size:13px}'
    + '.mh-card .h{display:flex;justify-content:space-between;align-items:baseline;font-weight:700;color:#38bdf8;gap:8px}.mh-card .h small{color:#94a3b8;font-weight:500}'
    + '.mh-card .s,.mh-card .n{color:#94a3b8;font-size:12px;margin-top:4px}.mh-card ul{list-style:none;margin:6px 0 0;padding:0}'
    + '.mh-card li{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-top:1px solid rgba(148,163,184,.15);flex-wrap:wrap}'
    + '.mh-card small{color:#94a3b8}.mh-card .same{color:#34d399}.mh-card .diff{color:#fbbf24}'
    + '.mh-card .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:middle}.mh-card .dot.g{background:#4ade80}.mh-card .dot.w{background:#fb923c}';

  function init(o) {
    const KEY = 'jhs-' + o.sport + '-history';
    let INFO = null;
    const en = () => o.lang() === 'en', T = () => TXT(o.sport, en());
    const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; } };
    const set = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (_) { /* 저장 공간 */ } };
    const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    const api = body => fetch(o.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
    if (!document.getElementById('mhCss')) { const st = document.createElement('style'); st.id = 'mhCss'; st.textContent = CSS; document.head.appendChild(st); }

    const row = document.createElement('div'); row.className = 'mh-set'; row.id = 'mhSetting'; row.style.display = 'none';
    row.innerHTML = '<label><input type="checkbox" id="mhToggle"><span id="mhLabel"></span></label><a href="#" id="mhManage" style="display:none"></a>';
    if (o.settingIn) { o.settingIn.classList.add('mh-inline'); o.settingIn.appendChild(row); }   // 11-12 같은 줄 오른쪽 (신장 줄)
    else if (o.settingAfter) o.settingAfter.after(row);
    const card = document.createElement('div'); card.className = 'mh-card'; card.id = 'mhCard'; card.style.display = 'none';
    let last = null;

    function modal(html, buttons) {
      let m = document.getElementById('mhModal');
      if (!m) { m = document.createElement('div'); m.id = 'mhModal'; m.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,.85);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;'; document.body.appendChild(m); }
      m.innerHTML = `<div style="max-width:440px;width:100%;background:#0f172a;border:1px solid #334155;border-radius:12px;padding:18px;color:#e2e8f0;font-size:14px;line-height:1.6;">${html}
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap;">${buttons.map((b, i) =>
          `<button type="button" data-i="${i}" style="padding:8px 14px;border-radius:8px;border:1px solid ${b.primary ? '#2563eb' : '#334155'};background:${b.primary ? '#2563eb' : (b.danger ? '#7f1d1d' : '#1e293b')};color:#fff;font-size:13px;cursor:pointer;">${esc(b.label)}</button>`).join('')}</div></div>`;
      m.style.display = 'flex';
      m.querySelectorAll('button').forEach(b => b.onclick = () => { m.style.display = 'none'; const f = buttons[+b.dataset.i].fn; if (f) f(); });
    }
    function relabel() {
      if (!INFO || !INFO.enabled) { row.style.display = 'none'; return; }
      row.style.display = '';
      const st = get(), on = !!(st && st.consent === INFO.consent_version);
      row.querySelector('#mhToggle').checked = on;
      row.querySelector('#mhLabel').textContent = T().toggle;
      const mg = row.querySelector('#mhManage'); mg.textContent = T().manage; mg.style.display = on ? '' : 'none';
      if (last) render(last);
    }
    async function del(note) {
      const st = get(); let n = 0;
      if (st && st.hid) { try { n = (await api({ hid: st.hid, action: 'delete' })).deleted || 0; } catch (_) { /* 서버 못 닿음: 기기 쪽만 */ } }
      set(null); last = null; relabel(); hide();
      if (note) modal(`<div>${esc(T().deleted(n))}</div>`, [{ label: T().mClose, primary: true }]);
    }
    async function manage() {
      const st = get(); if (!st) return;
      let s = null; try { s = (await api({ hid: st.hid, action: 'summary' })).summary; } catch (_) { /* 오프라인 */ }
      const t = T(), b = !s || !s.n ? t.mEmpty : t.mCount(s.n, (s.first || '').replace('T', ' '), (s.last || '').replace('T', ' '));
      modal(`<b style="font-size:15px;">${esc(t.mTitle)}</b><div style="margin-top:8px;">${esc(b)}</div>`, [{ label: t.mDel, danger: true, fn: () => del(true) }, { label: t.mClose, primary: true }]);
    }
    row.querySelector('#mhToggle').onchange = e => {
      const t = T();
      if (e.target.checked) {
        e.target.checked = false;
        modal(`<b style="font-size:15px;">${esc(t.title)}</b><div style="margin-top:8px;">${t.body}</div>`,
          [{ label: t.cancel }, { label: t.agree, primary: true, fn: () => { set({ hid: (get() || {}).hid || newId(), consent: INFO.consent_version, at: new Date().toISOString() }); relabel(); } }]);
      } else {
        e.target.checked = true;
        modal(`<div>${esc(t.offQ)}</div>`, [{ label: t.cancel }, { label: t.mDel, danger: true, fn: () => del(true) }]);
      }
    };
    row.querySelector('#mhManage').onclick = e => { e.preventDefault(); manage(); };
    api({ action: 'info' }).then(j => { INFO = j; relabel(); }).catch(() => { INFO = null; relabel(); });

    function body() { const st = get(); return INFO && INFO.enabled && st && st.consent === INFO.consent_version ? { hid: st.hid, consent: st.consent } : null; }
    function hide() { card.style.display = 'none'; last = null; }
    function render(h) {
      last = h || null;
      if (!h) { card.style.display = 'none'; return; }
      if (o.cardIn && card.parentElement !== o.cardIn) o.cardIn.appendChild(card);
      const t = T();
      if (!h.saved) {
        if (h.why === 'consent') { set(null); relabel(); }
        card.innerHTML = `<div class="n">${esc(t.notSaved[h.why] || '')}</div>`; card.style.display = t.notSaved[h.why] ? 'block' : 'none'; return;
      }
      const c = h.compare || {}; let inner;
      if (!c.rows) inner = `<div class="n">${esc(t.need(c.n || 0, c.need || 3))}</div>`;
      else {
        const f = (r, v) => (+v).toFixed(r.nd) + (r.unit === '°' || r.unit === '%' ? r.unit : ' ' + r.unit);
        inner = `<div class="s">${esc(t.sub(c.n))}</div><ul>` + c.rows.slice(0, 6).map(r =>
          `<li><span><span class="dot ${r.state === 'same' ? 'g' : 'w'}"></span>${esc(en() ? r.en : r.ko)}</span>`
          + `<span>${esc(f(r, r.now))} <small>(${t.usual} ${esc(f(r, r.usual))})</small> · <b class="${r.state === 'same' ? 'same' : 'diff'}">${t[r.state]}</b></span></li>`).join('') + '</ul>';
      }
      card.innerHTML = `<div class="h"><span>${esc(t.card)}</span><small>${esc(t.saved(h.n))}</small></div>${inner}`;
      card.style.display = 'block';
    }
    return { body, render, hide, relabel };
  }
  window.MotionHistory = { init };
})();
