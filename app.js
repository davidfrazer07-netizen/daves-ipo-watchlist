(() => {
  const AS_OF = '2026-12-08';
  const CHECKS = [
    ['chk_profit', 'Profitable'], ['chk_value', 'Fair price'], ['chk_cash', 'Cash backs profit'],
    ['chk_fresh', 'Fresh money'], ['chk_growth', 'Growing'], ['chk_demand', 'Demand']
  ];
  const SVGNS = 'http://www.w3.org/2000/svg';
  const ICON = {
    y: '<path d="M20 6 9 17l-5-5"/>',
    n: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    u: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    ext: '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>'
  };
  const icon = (name, cls) => {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.5');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = ICON[name];
    return s;
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const toDay = (s) => s ? Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5 : null;
  const fmtDate = (s) => s ? `${+s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1]}` : null;
  const fmtNum = (v) => v.toLocaleString('en-IN');
  const safeUrl = (u) => typeof u === 'string' && /^https?:\/\//.test(u) ? u : null;
  const isLive = (r) => r.status === 'Open' || r.status === 'Opens this week';
  const FILTERS = {
    all: () => true,
    active: isLive,
    soon: (r) => r.status === 'Listing soon',
    pipeline: (r) => r.status === 'Pipeline 2027'
  };

  const score = (r) => {
    const v = CHECKS.map(([k]) => r[k]);
    return {
      passed: v.filter((x) => x === 1).length,
      failed: v.filter((x) => x === 0).length,
      unknown: v.filter((x) => x === null || x === undefined).length
    };
  };
  const strip = (r) => {
    const s = el('span', 'strip');
    s.setAttribute('role', 'img');
    const sc = r._s;
    s.setAttribute('aria-label', `${sc.passed} of 6 checks passed, ${sc.failed} failed, ${sc.unknown} no data`);
    CHECKS.forEach(([k]) => s.append(el('i', r[k] === 1 ? 'y' : r[k] === 0 ? 'n' : 'u')));
    return s;
  };
  const rank = (a, b) => b._s.passed - a._s.passed || a._s.unknown - b._s.unknown || a.company.localeCompare(b.company);

  let data = [];
  let filter = 'all';
  let openRow = null;

  fetch('ipos.json')
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((rows) => {
      data = rows.map((r) => ({ ...r, _s: score(r) }));
      renderHead();
      renderShort();
      renderCounts();
      renderRows();
      renderSources();
      renderTimeline();
      new ResizeObserver(() => renderTimeline()).observe(document.getElementById('timeline'));
    })
    .catch(() => {
      document.getElementById('lede').textContent = 'The IPO list could not be loaded. Refresh to try again.';
    });

  function renderHead() {
    const live = data.filter(isLive);
    const strong = live.filter((r) => r._s.passed >= 4).sort(rank);
    const best = live.slice().sort(rank)[0];
    const gmp = live.filter((r) => r.gmp_pct !== null).sort((a, b) => b.gmp_pct - a.gmp_pct)[0];
    const next = data.filter((r) => r.listing_date && r.listing_date >= AS_OF).sort((a, b) => a.listing_date.localeCompare(b.listing_date))[0];

    const lede = document.getElementById('lede');
    lede.replaceChildren(
      document.createTextNode(`${live.length} mainboard issues are open or open this week. `),
      el('b', null, strong.length === 0 ? 'None' : strong.length === 1 ? 'Only one' : String(strong.length)),
      document.createTextNode(` ${strong.length === 1 ? 'passes' : 'pass'} four of our six checks: `),
      el('b', null, best ? best.company : '—'),
      document.createTextNode('. Most of the rest are either richly priced, loss-making or short on public data.')
    );

    document.getElementById('s-active').textContent = live.length;
    document.getElementById('s-strong').textContent = strong.length;
    document.getElementById('s-strong-sub').textContent = strong.map((r) => r.company).join(', ') || 'None this week';
    if (gmp) {
      document.getElementById('s-gmp').textContent = `+${gmp.gmp_pct.toFixed(1)}%`;
      document.getElementById('s-gmp-sub').textContent = gmp.company;
    }
    if (next) {
      document.getElementById('s-next').textContent = fmtDate(next.listing_date);
      document.getElementById('s-next-sub').textContent = next.company;
    }
  }

  function renderShort() {
    const ol = document.getElementById('short');
    ol.replaceChildren();
    data.filter(isLive).sort(rank).slice(0, 6).forEach((r, i) => {
      const li = el('li');
      const b = el('button');
      b.type = 'button';
      const score = el('span', 'short-score');
      score.append(strip(r), el('span', null, `${r._s.passed}/6`));
      b.append(el('span', 'short-rank', String(i + 1).padStart(2, '0')), el('span', 'short-name', r.company), score, el('span', 'short-view', r.view));
      b.addEventListener('click', () => focusRow(r.company));
      li.append(b);
      ol.append(li);
    });
  }

  function renderCounts() {
    document.querySelectorAll('[data-c]').forEach((s) => {
      s.textContent = data.filter(FILTERS[s.dataset.c]).length;
    });
    document.querySelectorAll('#seg button').forEach((b) => {
      b.addEventListener('click', () => setFilter(b.dataset.f));
    });
  }

  function setFilter(f) {
    filter = f;
    document.querySelectorAll('#seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
    renderRows();
  }

  function focusRow(company) {
    const r = data.find((x) => x.company === company);
    if (r && !FILTERS[filter](r)) setFilter('all');
    openRow = company;
    renderRows();
    const tr = document.querySelector(`tr.row[data-key="${CSS.escape(company)}"]`);
    if (tr) {
      tr.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      tr.focus({ preventScroll: true });
    }
  }

  function renderRows() {
    const tbody = document.getElementById('rows');
    tbody.replaceChildren();
    const rows = data.filter(FILTERS[filter]);
    rows.forEach((r) => {
      const isOpen = openRow === r.company;
      const tr = el('tr', 'row' + (isOpen ? ' is-open' : ''));
      tr.dataset.key = r.company;
      tr.tabIndex = 0;
      tr.setAttribute('aria-expanded', String(isOpen));

      const c1 = el('td');
      const co = el('div', 'co');
      const names = el('div');
      names.append(el('div', 'co-name', r.company), el('div', 'co-sector', r.sector));
      co.append(icon('chev', 'chev'), names, strip(r));
      c1.append(co);

      const c2 = el('td');
      const st = el('span', 'status');
      const dotCls = r.status === 'Open' ? 'open' : r.status === 'Listing soon' ? 'soon' : r.status === 'Opens this week' ? 'week' : '';
      st.append(el('i', 'dot ' + dotCls), document.createTextNode(r.status === 'Listing soon' && r.listing_date ? `Lists ${fmtDate(r.listing_date)}` : r.status));
      c2.append(st);

      const span = [fmtDate(r.open_date), fmtDate(r.close_date)];
      const bid = span[0] && span[1] ? `${span[0]} – ${span[1]}` : span[0] ? `From ${span[0]}` : span[1] ? `Until ${span[1]}` : '—';
      const c3 = el('td', 'mono hide-sm' + (bid === '—' ? ' dim' : ''), bid);
      const c4 = el('td', 'mono hide-sm', r.price_band);
      const c5 = el('td', 'num hide-sm' + (r.issue_cr == null ? ' dim' : ''), r.issue_cr == null ? '—' : fmtNum(r.issue_cr));
      const c6 = el('td', 'num hide-sm' + (r.pe == null ? ' dim' : ''), r.pe == null ? '—' : `${r.pe.toFixed(1)}×`);
      const c7 = el('td', 'num' + (r.gmp_pct == null ? ' dim' : ''), r.gmp_pct == null ? '—' : `+${r.gmp_pct.toFixed(1)}%`);
      const c8 = el('td', 'read hide-sm', r.view);
      tr.append(c1, c2, c3, c4, c5, c6, c7, c8);

      const toggle = () => { openRow = openRow === r.company ? null : r.company; renderRows(); const t = document.querySelector(`tr.row[data-key="${CSS.escape(r.company)}"]`); if (t) t.focus({ preventScroll: true }); };
      tr.addEventListener('click', toggle);
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      tbody.append(tr);

      const dt = el('tr', 'detail');
      dt.hidden = !isOpen;
      const td = el('td');
      td.colSpan = 8;
      const grid = el('div', 'detail-grid');

      const checks = el('ul', 'checks');
      CHECKS.forEach(([k, label]) => {
        const v = r[k];
        const cls = v === 1 ? 'y' : v === 0 ? 'n' : 'u';
        const li = el('li', cls);
        li.append(icon(cls), document.createTextNode(v === null || v === undefined ? `${label} · no data` : label));
        checks.append(li);
      });
      const forBox = el('div');
      forBox.append(el('h3', null, 'The case for'), el('p', null, r.thesis));
      const against = el('div');
      against.append(el('h3', null, 'The case against'), el('p', null, r.risk));
      const u = safeUrl(r.source_url);
      if (u) {
        const a = el('a', 'src', 'Main source');
        a.href = u; a.target = '_blank'; a.rel = 'noopener';
        a.append(icon('ext'));
        against.append(a);
      }
      grid.append(checks, forBox, against);
      td.append(grid);
      dt.append(td);
      tbody.append(dt);
    });
  }

  function renderSources() {
    const ul = document.getElementById('sources');
    const seen = new Map();
    data.forEach((r) => { const u = safeUrl(r.source_url); if (u && !seen.has(u)) seen.set(u, r.company); });
    seen.forEach((company, u) => {
      const li = el('li');
      const a = el('a', null, `${company} — ${new URL(u).hostname.replace(/^www\./, '')}`);
      a.href = u; a.target = '_blank'; a.rel = 'noopener';
      li.append(a);
      ul.append(li);
    });
  }

  function renderTimeline() {
    const box = document.getElementById('timeline');
    const rows = data.filter((r) => r.open_date || r.close_date)
      .sort((a, b) => (a.open_date || a.close_date).localeCompare(b.open_date || b.close_date) || rank(a, b));
    box.replaceChildren();
    if (!rows.length) return;

    const W = Math.max(300, box.clientWidth);
    const narrow = W < 560;
    const rowH = 28, top = 28;
    const H = top + rows.length * rowH + 4;
    box.style.minHeight = H + 'px';

    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Timeline of bidding windows and listing dates for each IPO, 3 to 18 December 2026');
    box.append(svg);
    const mk = (tag, attrs, parent = svg) => {
      const n = document.createElementNS(SVGNS, tag);
      Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
      parent.append(n);
      return n;
    };

    // Label column from the widest name as drawn
    let labelW = 0;
    const probes = rows.map((r) => {
      const t = mk('text', { class: 'tl-name', x: 0, y: -100 });
      t.textContent = r.company;
      labelW = Math.max(labelW, t.getComputedTextLength());
      return t;
    });
    probes.forEach((t) => t.remove());
    labelW = Math.min(labelW, narrow ? 120 : 200);

    const days = rows.flatMap((r) => [r.open_date, r.close_date, r.listing_date]).filter(Boolean).map(toDay);
    const d0 = Math.min(...days) - 0.5, d1 = Math.max(...days) + 0.5;
    const x0 = labelW + 16, x1 = W - 8;
    const x = (d) => x0 + (d - d0) / (d1 - d0) * (x1 - x0);

    // Day grid and labels
    const step = (x1 - x0) / (d1 - d0) < 28 ? 3 : 1;
    for (let d = Math.ceil(d0); d <= d1; d++) {
      const dt = new Date(d * 864e5);
      const iso = dt.toISOString().slice(0, 10);
      const idx = d - Math.ceil(d0);
      mk('line', { class: 'tl-grid', x1: x(d), x2: x(d), y1: top - 6, y2: H });
      if (idx % step === 0 && iso !== AS_OF) {
        const t = mk('text', { x: x(d), y: 12, 'text-anchor': 'middle' });
        t.textContent = idx === 0 || dt.getUTCDate() === 1 ? fmtDate(iso) : String(dt.getUTCDate());
      }
    }
    const tx = x(toDay(AS_OF));
    mk('line', { class: 'tl-todayline', x1: tx, x2: tx, y1: 18, y2: H });
    const tt = mk('text', { class: 'tl-today', x: tx, y: 12, 'text-anchor': 'middle' });
    tt.textContent = 'Today';

    const tip = el('div', 'tip');
    box.append(tip);

    rows.forEach((r, i) => {
      const y = top + i * rowH;
      const g = mk('g', { class: 'tl-row' });
      mk('rect', { class: 'tl-row-bg', x: 0, y, width: W, height: rowH, rx: 6 }, g);
      const name = mk('text', { class: 'tl-name', x: labelW, y: y + rowH / 2, dy: '0.35em', 'text-anchor': 'end' }, g);
      name.textContent = r.company;
      if (name.getComputedTextLength() > labelW) {
        let s = r.company;
        while (s.length > 4 && name.getComputedTextLength() > labelW) { s = s.slice(0, -1); name.textContent = s.trimEnd() + '…'; }
      }
      const a = toDay(r.open_date || r.close_date), b = toDay(r.close_date || r.open_date);
      const short = isLive(r) && r._s.passed >= 4;
      const bx = x(a - 0.4), bw = Math.max(6, x(b + 0.4) - x(a - 0.4));
      if (r.listing_date) {
        const lx = x(toDay(r.listing_date));
        mk('line', { class: 'tl-tail', x1: bx + bw, x2: lx - 5, y1: y + rowH / 2, y2: y + rowH / 2 }, g);
        mk('circle', { class: 'tl-list', cx: lx, cy: y + rowH / 2, r: 4 }, g);
      }
      mk('rect', { class: 'tl-bar' + (short ? ' is-short' : ''), x: bx, y: y + 8, width: bw, height: rowH - 16, rx: 3 }, g);
      const hit = mk('rect', { class: 'tl-row-hit', x: 0, y, width: W, height: rowH }, g);

      const show = (ev) => {
        tip.replaceChildren(el('b', null, r.company));
        const lines = [
          r.open_date ? `Opens ${fmtDate(r.open_date)}` : 'Open date not confirmed',
          r.close_date ? `Closes ${fmtDate(r.close_date)}` : 'Close date not confirmed',
          r.listing_date ? `Lists ${fmtDate(r.listing_date)}` : 'Listing date not set',
          `${r._s.passed} of 6 checks passed`
        ];
        lines.forEach((l) => tip.append(el('div', null, l)));
        const rect = box.getBoundingClientRect();
        const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
        tip.classList.add('is-on');
        const tw = tip.offsetWidth;
        tip.style.left = Math.max(0, Math.min(mx + 12, box.clientWidth - tw)) + 'px';
        tip.style.top = (my + 16) + 'px';
      };
      hit.addEventListener('pointermove', show);
      hit.addEventListener('pointerleave', () => tip.classList.remove('is-on'));
      hit.addEventListener('click', () => focusRow(r.company));
    });
  }
})();
