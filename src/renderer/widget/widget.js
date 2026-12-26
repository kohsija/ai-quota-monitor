/* global I18N, RU, aqm */
(function () {
  'use strict';
  const { esc, LOGOS, NAMES, pacePercent, level, clockTime, ago, primaryWindows } = RU;
  const MODES = ['detailed', 'compact', 'rings', 'mini', 'graph'];

  const $widget = document.getElementById('widget');
  const $content = document.getElementById('content');
  const $stage = document.getElementById('stage');
  const $toolbar = document.getElementById('toolbar');

  let st = null;
  let lang = 'th';
  const t = (k, v) => I18N.t(lang, k, v);

  // ------------------------------------------------------------ helpers
  const W = () => st.settings.widget;
  const remaining = (w) => (w && w.usedPercent != null ? Math.max(0, 100 - w.usedPercent) : null);
  const shown = (w) => (w == null || w.usedPercent == null ? null : W().showRemaining ? remaining(w) : Math.min(100, w.usedPercent));
  const unit = () => (W().showRemaining ? t('left') : t('used'));
  const lvClass = (w) => 'lv-' + level(remaining(w));
  const fmtPct = (v) => (v == null ? '—' : `${Math.round(v)}%`);

  function providers() {
    const ws = W();
    return ws.order.filter((id) => ws.providers[id]).map((id) => ({ id, sn: st.snapshots[id] || { status: 'loading', windows: [], extras: [] }, accent: ws.accent[id] }));
  }

  function statusDot(sn) {
    const c = sn.status === 'ok' ? (sn.stale ? 'auth' : 'ok') : sn.status === 'auth' ? 'auth' : sn.status === 'error' ? 'err' : 'loading';
    const title = sn.error ? esc(sn.error) : sn.status === 'ok' ? `${t('updated')} ${ago(sn.updatedAt, lang)}` : t(sn.status === 'auth' ? 'notSignedIn' : 'loading');
    return `<span class="dot ${c}" title="${title}"></span>`;
  }

  function planBadge(sn) {
    return sn.plan ? `<span class="badge">${esc(sn.plan)}</span>` : '';
  }

  function bar(w) {
    const v = shown(w);
    const pace = W().showPace ? pacePercent(w, Date.now()) : null;
    const paceX = pace == null ? null : W().showRemaining ? 100 - pace : pace;
    return `<div class="bar"><div class="fill" style="width:${v == null ? 0 : v}%"></div>${paceX != null ? `<div class="pace" style="left:${paceX}%" title="${t('pace')}"></div>` : ''}</div>`;
  }

  function resetSpan(ms, withClock) {
    if (!ms) return '';
    return `<span class="num" data-reset="${ms}" data-clock="${withClock ? 1 : 0}"></span>`;
  }

  function paceNote(w) {
    if (!W().showPace) return '';
    const p = pacePercent(w, Date.now());
    if (p == null || w.usedPercent == null) return '';
    const diff = w.usedPercent - p;
    if (diff > 8) return `<span class="over">▲ ${t('ahead')}</span>`;
    if (diff < -8) return `<span>▼ ${t('behind')}</span>`;
    return `<span>● ${t('onPace')}</span>`;
  }

  function stateMessage(p, compact) {
    const sn = p.sn;
    const has = sn.windows && sn.windows.length;
    if (sn.status === 'auth' && !has) {
      return `<div class="msg auth">${compact ? '' : esc(t('notSignedIn'))}<button class="linkbtn" data-act="login" data-id="${p.id}">${esc(t('signIn'))}</button></div>`;
    }
    if (sn.status === 'error' && !has) {
      return `<div class="msg err" title="${esc(sn.error)}">${esc(shorten(sn.error, compact ? 26 : 70))}<button class="linkbtn" data-act="refresh">${esc(t('retry'))}</button></div>`;
    }
    if ((sn.status === 'loading' || !sn.status) && !has) return `<div class="msg">${esc(t('loading'))}</div>`;
    if (sn.status === 'ok' && !has) return `<div class="msg">${esc(t('freePlan'))}</div>`;
    return '';
  }

  function shorten(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  // ------------------------------------------------------------ detailed
  function wrow(w, small) {
    const rs = W().showResetTimes && w.resetsAt
      ? `<span>${esc(t('resetsIn'))} ${resetSpan(w.resetsAt, !small)}</span>`
      : '<span></span>';
    return `<div class="wrow ${lvClass(w)}">
      <span class="wt">${esc(I18N.windowTitle(lang, w))}</span>
      <span class="wv num">${fmtPct(shown(w))}${small ? '' : `<span class="unit">${esc(unit())}</span>`}</span>
      ${bar(w)}
      ${small ? '' : `<div class="wr">${rs}${paceNote(w)}</div>`}
    </div>`;
  }

  function extrasHtml(sn) {
    if (!W().showExtras || !sn.extras || !sn.extras.length) return '';
    return `<div class="extras">${sn.extras.map((e) => {
      const label = I18N.STR.en[e.label] ? t(e.label) : e.label;
      const reset = e.resetsAt && W().showResetTimes ? ` <span class="cm">· ${resetSpan(e.resetsAt, false)}</span>` : '';
      const detail = e.detail ? ` <span class="cm">${esc(t(e.detail))}</span>` : '';
      return `<span class="chip" title="${esc(label)}: ${esc(e.value)}"><span class="cm">${esc(label)}</span> <b class="num">${esc(e.value)}</b>${detail}${reset}</span>`;
    }).join('')}</div>`;
  }

  function renderDetailed(list) {
    let html = '';
    let newest = 0; let stale = false;
    for (const p of list) {
      const sn = p.sn;
      const { session, weekly, others } = primaryWindows(sn);
      const head = session || weekly;
      if (sn.updatedAt) newest = Math.max(newest, sn.updatedAt);
      if (sn.stale) stale = true;
      html += `<section class="prov ${head ? lvClass(head) : 'lv-na'}" style="--accent:${p.accent}">
        <div class="phead">${LOGOS[p.id]}<span class="pname">${NAMES[p.id]}</span>${planBadge(sn)}${statusDot(sn)}<span class="spacer"></span>
          ${head ? `<span class="big num">${fmtPct(shown(head))}<small>${esc(unit())}</small></span>` : ''}</div>
        ${W().showAccount && sn.account ? `<div class="acct">${esc(sn.account)}${sn.source ? ' · ' + esc(t('src_' + sn.source)) : ''}</div>` : ''}
        ${session ? wrow(session) : ''}${weekly ? wrow(weekly) : ''}
        ${others.length ? `<div class="models">${others.map((w) => wrow(w, true)).join('')}</div>` : ''}
        ${extrasHtml(sn)}
        ${stateMessage(p)}
        ${sn.stale && sn.error ? `<div class="msg err" title="${esc(sn.error)}">⚠ ${esc(t('stale'))}</div>` : ''}
        ${sn.limitReached ? `<div class="msg err">⛔ ${esc(t('limitReached'))}</div>` : ''}
      </section>`;
    }
    if (W().showUpdated && newest) {
      html += `<div class="footer"><span>${esc(t('updated'))} <span data-ago="${newest}"></span></span><span>${stale ? '⚠' : ''}</span></div>`;
    }
    return html;
  }

  // ------------------------------------------------------------ compact
  function renderCompact(list) {
    return list.map((p) => {
      const sn = p.sn;
      const { session, weekly } = primaryWindows(sn);
      const rows = [session, weekly].filter(Boolean).map((w) => `
        <div class="crow ${lvClass(w)}"><span class="cl">${esc(I18N.windowTitle(lang, w))}</span>${bar(w)}<span class="cv num">${fmtPct(shown(w))}</span></div>`).join('');
      const resets = W().showResetTimes ? [session, weekly].filter((w) => w && w.resetsAt).map((w) => resetSpan(w.resetsAt, false)).join(' · ') : '';
      return `<section class="prov" style="--accent:${p.accent}">
        <div class="phead">${LOGOS[p.id]}<span class="pname">${NAMES[p.id]}</span>${planBadge(sn)}<span class="spacer"></span>${statusDot(sn)}</div>
        ${rows}${resets ? `<div class="ct">↻ ${resets}</div>` : ''}${stateMessage(p, true)}
      </section>`;
    }).join('');
  }

  // ------------------------------------------------------------ rings
  function arc(r, w, v, cls) {
    const c = 2 * Math.PI * r;
    const off = c * (1 - (v == null ? 0 : v) / 100);
    return `<g class="${cls}"><circle class="trk" cx="50" cy="50" r="${r}" stroke-width="${w}"/>
      <circle class="arc" cx="50" cy="50" r="${r}" stroke-width="${w}" style="stroke:var(--lv);color:var(--lv)" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 50 50)"/></g>`;
  }

  function renderRings(list) {
    return list.map((p) => {
      const sn = p.sn;
      const { session, weekly } = primaryWindows(sn);
      const main = session || weekly;
      const inner = session && weekly ? weekly : null;
      const caption = `${main ? I18N.windowTitle(lang, main) : ''} ${unit()}`.toUpperCase();
      const svg = `<svg class="ring" viewBox="0 0 100 100">
        ${arc(44, 8, shown(main), main ? lvClass(main) : 'lv-na')}
        ${inner ? `<g style="--accent: color-mix(in srgb, ${p.accent} 60%, #ffffff)">${arc(32.5, 6.5, shown(inner), lvClass(inner))}</g>` : ''}
        <text class="c1 num" x="50" y="${inner ? 53 : 55}" text-anchor="middle">${main ? fmtPct(shown(main)) : '—'}</text>
        <text class="c2${inner && caption.length > 10 ? ' long' : ''}" x="50" y="${inner ? 64 : 67}" text-anchor="middle">${esc(caption)}</text>
      </svg>`;
      const legend = [session, weekly].filter(Boolean).map((w, i) =>
        `<span><i style="background:${i === 0 ? p.accent : `color-mix(in srgb, ${p.accent} 60%, #fff)`}"></i>${esc(I18N.windowTitle(lang, w))} <b class="num">${fmtPct(shown(w))}</b></span>`).join('');
      const resets = W().showResetTimes ? [session, weekly].filter((w) => w && w.resetsAt).map((w) => `${esc(I18N.windowTitle(lang, w))}: ${resetSpan(w.resetsAt, false)}`).join('<br>') : '';
      return `<div class="ringbox prov" style="--accent:${p.accent}">
        ${svg}
        <div class="rname">${LOGOS[p.id]}<span class="pname">${NAMES[p.id]}</span>${planBadge(sn)}${statusDot(sn)}</div>
        ${main ? `<div class="rlegend">${legend}</div>` : ''}
        ${resets ? `<div class="rreset">↻ ${resets}</div>` : ''}
        ${stateMessage(p, true)}
      </div>`;
    }).join('');
  }

  // ------------------------------------------------------------ mini
  function renderMini(list) {
    return list.map((p) => {
      const sn = p.sn;
      const { session, weekly } = primaryWindows(sn);
      const main = session || weekly;
      const sec = session && weekly ? weekly : null;
      if (!main) {
        const label = sn.status === 'auth' ? t('signIn') : sn.status === 'error' ? '!' : '…';
        return `<div class="mini prov" style="--accent:${p.accent}" title="${esc(sn.error || '')}">${LOGOS[p.id]}<span class="mt">${esc(label)}</span></div>`;
      }
      const tip = [main, sec].filter(Boolean).map((w) => `${I18N.windowTitle(lang, w)}: ${fmtPct(shown(w))} ${unit()}`).join(' · ');
      return `<div class="mini prov ${lvClass(main)}" style="--accent:${p.accent}" title="${esc(NAMES[p.id] + ' — ' + tip)}">
        ${LOGOS[p.id]}<span class="mv num">${fmtPct(shown(main))}</span>
        <div class="mbar">${bar(main)}</div>
        ${sec ? `<span class="mv2 num ${lvClass(sec)}" style="color:var(--lv)">${fmtPct(shown(sec))}</span>` : ''}
        ${W().showResetTimes && main.resetsAt ? `<span class="mt">↻ ${resetSpan(main.resetsAt, false)}</span>` : ''}
      </div>`;
    }).join('');
  }

  // ------------------------------------------------------------ graph
  function chart(p, keys, hours) {
    const now = Date.now();
    const from = now - hours * 3600000;
    const X0 = 22; const X1 = 318; const Y0 = 6; const Y1 = 84;
    const x = (tm) => X0 + ((tm - from) / (now - from)) * (X1 - X0);
    const y = (v) => Y1 - (v / 100) * (Y1 - Y0);
    const val = (u) => (W().showRemaining ? Math.max(0, 100 - u) : Math.min(100, u));
    const gid = `g_${p.id}`;
    let paths = '';
    let any = false;
    keys.forEach((k, i) => {
      const pts = (st.history[`${p.id}:${k}`] || []).filter((pt) => pt.t >= from);
      if (pts.length < 1) return;
      any = true;
      // extend the last point to "now" so the line reaches the right edge
      const series = [...pts, { t: now, u: pts[pts.length - 1].u }];
      const d = series.map((pt, j) => `${j ? 'L' : 'M'}${x(pt.t).toFixed(1)},${y(val(pt.u)).toFixed(1)}`).join('');
      if (i === 0) {
        paths += `<path d="${d}L${x(now).toFixed(1)},${Y1}L${x(series[0].t).toFixed(1)},${Y1}Z" fill="url(#${gid})" stroke="none"/>`;
        paths += `<path class="l1" d="${d}" stroke="${p.accent}"/>`;
      } else {
        paths += `<path class="l2" d="${d}" stroke="color-mix(in srgb, ${p.accent} 55%, #ffffff)"/>`;
      }
    });
    const grid = [0, 50, 100].map((v) => `<line class="grid" x1="${X0}" x2="${X1}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${X0 - 4}" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join('');
    const xl = [[from, `-${hours}h`], [from + (now - from) / 2, `-${Math.round(hours / 2)}h`], [now, t('now')]]
      .map(([tm, l], i) => `<text class="axis" x="${x(tm)}" y="${Y1 + 12}" text-anchor="${i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}">${l}</text>`).join('');
    return `<svg class="chart" viewBox="0 0 320 98" preserveAspectRatio="none">
      <defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${p.accent}" stop-opacity=".38"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></linearGradient></defs>
      ${grid}${paths}${xl}${any ? '' : `<text class="nodata" x="170" y="50" text-anchor="middle">${esc(t('noData'))}</text>`}
    </svg>`;
  }

  function renderGraph(list) {
    const hours = W().graphRange;
    return list.map((p) => {
      const sn = p.sn;
      const { session, weekly } = primaryWindows(sn);
      const keys = [session, weekly].filter(Boolean).map((w) => w.id);
      const legend = [session, weekly].filter(Boolean).map((w, i) =>
        `<span class="${lvClass(w)}"><i style="background:${i === 0 ? p.accent : `color-mix(in srgb, ${p.accent} 55%, #fff)`}"></i>${esc(I18N.windowTitle(lang, w))} <b class="num" style="color:var(--lv)">${fmtPct(shown(w))}</b>${W().showResetTimes && w.resetsAt ? ` <span>↻ ${resetSpan(w.resetsAt, false)}</span>` : ''}</span>`).join('');
      return `<section class="gprov prov" style="--accent:${p.accent}">
        <div class="phead">${LOGOS[p.id]}<span class="pname">${NAMES[p.id]}</span>${planBadge(sn)}${statusDot(sn)}<span class="spacer"></span><span class="muted" style="font-size:.75em">${esc(unit())} · ${hours}h</span></div>
        ${legend ? `<div class="glegend">${legend}</div>` : ''}
        ${keys.length ? chart(p, keys.length ? keys : ['session', 'weekly'], hours) : ''}
        ${stateMessage(p)}
      </section>`;
    }).join('');
  }

  // ------------------------------------------------------------ render
  function render() {
    if (!st) return;
    const ws = W();
    lang = st.settings.language;
    document.documentElement.lang = lang;
    document.body.style.fontSize = `${(13 * ws.scale).toFixed(2)}px`;
    document.body.className = ws.fontFamily === 'rounded' ? 'font-rounded' : ws.fontFamily === 'mono' ? 'font-mono' : '';
    $widget.dataset.theme = ws.theme;
    $widget.className = [
      'widget', `mode-${ws.mode}`, ws.orientation,
      ws.blurFade ? 'fade' : '', ws.clickThrough ? 'click-through' : '',
      ws.colorByLevel ? '' : 'nolevel',
    ].filter(Boolean).join(' ');
    $widget.style.setProperty('--bga', ws.bgOpacity);
    $widget.style.setProperty('--radius', ws.mode === 'mini' && ws.orientation === 'horizontal' ? '999px' : `${ws.cornerRadius}px`);

    const pin = document.getElementById('pinBtn');
    pin.classList.toggle('on', ws.alwaysOnTop);
    pin.title = `${t('alwaysOnTop')}: ${t(ws.alwaysOnTop ? 'on' : 'off')}`;
    for (const [name, key] of [['refresh', 'refresh'], ['mode', 'mode'], ['settings', 'tipSettings'], ['hide', 'tipHide']]) {
      $toolbar.querySelector(`[data-act="${name}"]`).title = t(key);
    }
    const list = providers();
    let html;
    if (!list.length) {
      html = `<div class="empty"><b>AI Quota Monitor</b><span class="muted">${esc(t('noServices'))}</span><button class="linkbtn" data-act="settings">${esc(t('settings'))}</button></div>`;
    } else {
      html = ({ detailed: renderDetailed, compact: renderCompact, rings: renderRings, mini: renderMini, graph: renderGraph })[ws.mode](list);
    }
    $content.innerHTML = html;
    tick();
    requestAnimationFrame(fit);
  }

  function tick() {
    const now = Date.now();
    for (const el of $content.querySelectorAll('[data-reset]')) {
      const ms = Number(el.dataset.reset);
      const left = ms - now;
      el.textContent = left <= 0 ? t('resetNow') : I18N.duration(left, lang) + (el.dataset.clock === '1' ? ` (${clockTime(ms, lang)})` : '');
    }
    for (const el of $content.querySelectorAll('[data-ago]')) el.textContent = ago(Number(el.dataset.ago), lang);
  }

  let lastSize = '';
  function fit() {
    const r = $stage.getBoundingClientRect();
    const key = `${Math.ceil(r.width)}x${Math.ceil(r.height)}`;
    if (key !== lastSize) { lastSize = key; aqm.resize(Math.ceil(r.width), Math.ceil(r.height)); }
  }
  new ResizeObserver(() => fit()).observe($stage);

  // ------------------------------------------------------------ interaction
  function act(name, el) {
    switch (name) {
      case 'refresh': $toolbar.querySelector('[data-act="refresh"]').classList.add('spin'); aqm.refresh(); break;
      case 'mode': aqm.updateSettings({ widget: { mode: MODES[(MODES.indexOf(W().mode) + 1) % MODES.length] } }); break;
      case 'settings': aqm.openSettings(); break;
      case 'pin': aqm.updateSettings({ widget: { alwaysOnTop: !W().alwaysOnTop } }); break;
      case 'hide': aqm.hide(); break;
      case 'login': aqm.login(el.dataset.id); break;
      default: break;
    }
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el) { e.stopPropagation(); act(el.dataset.act, el); }
  });
  document.addEventListener('contextmenu', (e) => { e.preventDefault(); aqm.menu(); });
  document.addEventListener('dblclick', (e) => { if (!e.target.closest('[data-act]')) act('mode'); });

  // Manual window dragging (keeps hover/tooltips working, unlike app-region).
  let down = null; let dragging = false;
  $widget.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('[data-act]') || !st || W().lockPosition) return;
    down = { x: e.screenX, y: e.screenY, id: e.pointerId };
    $widget.setPointerCapture(e.pointerId);
  });
  $widget.addEventListener('pointermove', (e) => {
    if (!down) return;
    if (!dragging && Math.hypot(e.screenX - down.x, e.screenY - down.y) > 3) {
      dragging = true;
      $widget.classList.add('dragging');
      aqm.dragStart();
    }
  });
  const endDrag = () => {
    if (down) { try { $widget.releasePointerCapture(down.id); } catch { /* ignore */ } }
    if (dragging) aqm.dragEnd();
    down = null; dragging = false;
    $widget.classList.remove('dragging');
  };
  $widget.addEventListener('pointerup', endDrag);
  $widget.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', () => { if (dragging) endDrag(); });

  // Ctrl + mouse wheel → scale.
  let scaleTimer = null; let pendingScale = null;
  window.addEventListener('wheel', (e) => {
    if (!e.ctrlKey || !st) return;
    e.preventDefault();
    pendingScale = Math.max(0.6, Math.min(2, Math.round(((pendingScale || W().scale) + (e.deltaY < 0 ? 0.05 : -0.05)) * 100) / 100));
    document.body.style.fontSize = `${(13 * pendingScale).toFixed(2)}px`;
    clearTimeout(scaleTimer);
    scaleTimer = setTimeout(() => { aqm.updateSettings({ widget: { scale: pendingScale } }); pendingScale = null; }, 250);
  }, { passive: false });

  // ------------------------------------------------------------ data
  aqm.onState((s) => {
    st = s;
    $toolbar.querySelector('[data-act="refresh"]').classList.remove('spin');
    render();
  });
  aqm.getState().then((s) => { st = s; render(); });
  setInterval(tick, 1000);
  // Re-render every minute so pace markers move.
  setInterval(() => render(), 60000);
})();
