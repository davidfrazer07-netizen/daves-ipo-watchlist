(() => {
  const AS_OF = '2026-12-08';
  const pct = (v) => `${Number.isInteger(v) ? v : v.toFixed(1)}%`;
  // The five listing-day filters. Market condition is judged once for the whole page.
  const CHECKS = [
    { k: 'fresh', label: 'Mostly fresh issue', rule: 'over 50% new shares',
      test: (r) => r.fresh_pct == null ? null : r.fresh_pct > 50,
      show: (r) => r.fresh_pct == null ? '—' : pct(r.fresh_pct) },
    { k: 'de', label: 'Low debt', rule: 'debt-to-equity under 0.4',
      test: (r) => r.de == null ? null : r.de < 0.4,
      show: (r) => r.de == null ? '—' : `${r.de.toFixed(2)}×` },
    { k: 'roe', label: 'ROE 20%+', rule: 'return on equity at least 20%',
      test: (r) => r.roe != null ? r.roe >= 20 : r.loss ? false : null,
      show: (r) => r.roe != null ? pct(r.roe) : r.loss ? 'Loss' : '—' },
    { k: 'pat', label: 'PAT margin 11%+', rule: 'net profit margin at least 11%',
      test: (r) => r.pat_margin != null ? r.pat_margin >= 11 : r.loss ? false : null,
      show: (r) => r.pat_margin != null ? pct(r.pat_margin) : r.loss ? 'Loss' : '—' },
    { k: 'sub', label: '60x+ subscribed', rule: 'final subscription above 60x',
      test: (r) => r.subscription_x == null ? null : r.subscription_x >= 60,
      show: (r) => r.subscription_x == null ? '—' : `${r.subscription_x}x` }
  ];
  const N = CHECKS.length;
  // Kushal's method, from the podcast: market mood and quality of the money, not ratios.
  const KCHECKS = [
    { label: 'GMP 10%+', test: (r) => r.gmp_pct == null ? null : r.gmp_pct >= 10,
      show: (r) => r.gmp_pct == null ? 'No GMP yet. Average the top three trackers' : `+${r.gmp_pct.toFixed(1)}%` },
    { label: 'Anchor book', test: (r) => r.anchor_ok ?? null,
      show: (r) => r.anchor || 'Want about 55–60% from Indian funds across many schemes, plus large foreign funds' },
    { label: 'QIB demand', test: (r) => r.qib_ok ?? null,
      show: (r) => r.qib || 'Check the institutional (QIB) figure on the last day' },
    { label: 'Clean promoter', test: (r) => r.promoter_ok ?? null,
      show: (r) => r.promoter_cases || 'Search the promoter’s name with fraud, GST, income tax and police cases' },
    { label: 'P/E below peers', test: (r) => r.peers_ok ?? null,
      show: (r) => r.peers || 'Compare with listed peers' },
    { label: 'Profitable', test: (r) => r.loss ? false : (r.fy26_pat_cr != null || r.pat_margin != null) ? true : null,
      show: (r) => r.loss ? 'Loss-making. Kushal avoids these' : (r.fy26_pat_cr != null || r.pat_margin != null) ? 'Yes' : 'Not known' }
  ];
  const KN = KCHECKS.length;
  const kscore = (r) => {
    const v = KCHECKS.map((c) => c.test(r));
    const passed = v.filter((x) => x === true).length, failed = v.filter((x) => x === false).length, unknown = v.filter((x) => x === null).length;
    const verdict = r.loss || r.promoter_ok === false ? 'Avoid'
      : passed >= 4 && failed <= 1 ? 'Apply'
      : passed >= 3 && failed === 0 ? 'Promising'
      : unknown >= 4 ? 'Too little data' : 'Watch';
    return { v, passed, failed, unknown, verdict };
  };
  const APPLY = 'If you can, apply as a big HNI (over ₹10 lakh). Your odds are roughly 1 in (big-HNI subscription ÷ 5), and a win is worth about ₹2 lakh. Otherwise apply one minimum retail lot from each family member’s demat. Extra lots in one name do not raise your odds. Skip small HNI, which has the worst odds.';
  const SELL = 'Sell on listing day. Most mainboard IPOs fall back and build a base after listing.';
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
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fmtDay = (s) => `${WD[new Date(toDay(s) * 864e5).getUTCDay()]} ${fmtDate(s)}`;
  // When to bid: the last day of the issue, once the late institutional money shows how demand is moving.
  const bidPlan = (r) => {
    if (!r.close_date) {
      return r.status === 'Pipeline 2027'
        ? { k: 'none', when: '—', note: 'Not announced', long: 'No dates yet. The last bidding day goes here once the issue is announced.' }
        : { k: 'none', when: 'TBC', note: 'Close not confirmed', long: 'The closing date is not confirmed yet. Bid on the last day, once it is known.' };
    }
    if (r.close_date < AS_OF) {
      return { k: 'closed', when: 'Closed', note: `Ended ${fmtDate(r.close_date)}`, long: `Bidding ended on ${fmtDay(r.close_date)}${r.listing_date ? `. It lists on ${fmtDay(r.listing_date)}` : ''}.` };
    }
    const today = r.close_date === AS_OF;
    const when = today ? 'Today' : fmtDay(r.close_date);
    const day = today ? 'today' : `on ${fmtDay(r.close_date)}`;
    const fails = r._s.v.slice(0, 4).filter((v) => v === false).length;
    const sub = r.subscription_x;
    if (fails >= 3) {
      return { k: 'skip', when, note: `Skip, fails ${fails} of 4`, long: `The last day is ${day}, but it fails ${fails} of the 4 company filters, so subscription alone should not change the call.` };
    }
    if (sub != null && sub >= 60) {
      return { k: 'go', when, note: `Already ${sub}x`, long: `The last day is ${day}. It is already ${sub}x subscribed, so bid before 4 pm.` };
    }
    if (today && sub != null) {
      return { k: 'skip', when, note: `${sub}x so far, skip`, long: `Today is the last day and it is only ${sub}x subscribed. Skip unless it is past 60x by 3 pm.` };
    }
    return { k: today ? 'today' : 'wait', when, note: 'If 60x+ at 3 pm', long: `Bid ${day}. Check the live subscription around 3 pm, when the institutional book fills, and bid before 4 pm only if it is past 60x.` };
  };
  const safeUrl = (u) => typeof u === 'string' && /^https?:\/\//.test(u) ? u : null;
  const isLive = (r) => r.status === 'Open' || r.status === 'Opens this week';
  const FILTERS = {
    all: () => true,
    active: isLive,
    soon: (r) => r.status === 'Listing soon',
    pipeline: (r) => r.status === 'Pipeline 2027'
  };
  const cls = (v) => v === true ? 'y' : v === false ? 'n' : 'u';

  const score = (r) => {
    const v = CHECKS.map((c) => c.test(r));
    return {
      v,
      passed: v.filter((x) => x === true).length,
      failed: v.filter((x) => x === false).length,
      unknown: v.filter((x) => x === null).length
    };
  };
  const strip = (r) => {
    const s = el('span', 'strip');
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', `${r._s.passed} of ${N} filters passed, ${r._s.failed} failed, ${r._s.unknown} no data`);
    r._s.v.forEach((v) => s.append(el('i', cls(v))));
    return s;
  };
  const rank = (a, b) => b._s.passed - a._s.passed || a._s.failed - b._s.failed || a.company.localeCompare(b.company);

  let data = [];
  let filter = 'active';
  let openRow = null;

  fetch('ipos.json')
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((rows) => {
      data = rows.map((r) => ({ ...r, _s: score(r), _k: kscore(r) }));
      renderHead();
      renderCountdown();
      renderAgree();
      renderCounts();
      renderRows();
      renderSources();
      renderTimeline();
      new ResizeObserver(() => renderTimeline()).observe(document.getElementById('timeline'));
      new ResizeObserver(() => renderAgree()).observe(document.getElementById('agree'));
      setInterval(renderCountdown, 30000);
    })
    .catch(() => {
      document.getElementById('lede').textContent = 'The IPO list could not be loaded. Refresh to try again.';
    });

  function renderHead() {
    const live = data.filter(isLive);
    const best = live.slice().sort(rank)[0];
    const subbed = data.filter((r) => r.subscription_x != null).sort((a, b) => b.subscription_x - a.subscription_x)[0];
    const soon = data.filter((r) => r.status === 'Listing soon').sort(rank)[0];
    const next = data.filter((r) => r.listing_date && r.listing_date >= AS_OF).sort((a, b) => a.listing_date.localeCompare(b.listing_date))[0];
    const clears = live.filter((r) => r._s.passed >= 4);

    const lede = document.getElementById('lede');
    const parts = [document.createTextNode(`${live.length} mainboard issues are open now or open this week. `)];
    if (clears.length) {
      parts.push(el('b', null, clears.map((r) => r.company).join(', ')), document.createTextNode(` ${clears.length === 1 ? 'clears' : 'clear'} four or more of the five filters. `));
    } else if (best) {
      parts.push(document.createTextNode('None clears four of the five filters yet. '), el('b', null, best.company),
        document.createTextNode(` comes closest at ${best._s.passed} of ${N}`));
      const subFails = best._s.v[4] === false;
      parts.push(document.createTextNode(subFails ? `, but drew only ${best.subscription_x}x subscription. ` : '. '));
    }
    if (soon) {
      parts.push(el('b', null, soon.company), document.createTextNode(`, listing ${fmtDate(soon.listing_date)}, passes ${soon._s.passed} of ${N}.`));
    }
    lede.replaceChildren(...parts);

    document.getElementById('s-active').textContent = live.length;
    if (best) {
      document.getElementById('s-best').textContent = `${best._s.passed}/${N}`;
      document.getElementById('s-best-sub').textContent = best.company;
    }
    if (subbed) {
      document.getElementById('s-sub').textContent = `${subbed.subscription_x}x`;
      document.getElementById('s-sub-sub').textContent = subbed.company;
    }
    if (next) {
      document.getElementById('s-next').textContent = fmtDate(next.listing_date);
      document.getElementById('s-next-sub').textContent = next.company;
    }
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
    const tr = document.querySelector(`tr.row[data-key="${CSS.escape(company)}"], .card[data-key="${CSS.escape(company)}"]`);
    if (tr) {
      tr.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      tr.focus({ preventScroll: true });
    }
  }

  function detailGrid(r, plan) {
    const grid = el('div', 'detail-grid');

    const checks = el('ul', 'checks');
    CHECKS.forEach((c, i) => {
      const v = r._s.v[i];
      const li = el('li', cls(v));
      li.append(icon(cls(v)), el('span', null, c.label), el('span', 'check-val', c.show(r)));
      checks.append(li);
    });
    const facts = [r.price_band && r.price_band !== 'Not set' ? `Price band ${r.price_band}` : null,
      r.issue_cr != null ? `Issue ₹${fmtNum(r.issue_cr)} cr` : null,
      r.pe != null ? `P/E ${r.pe.toFixed(1)}×` : null].filter(Boolean).join(' · ');
    const checksBox = el('div');
    checksBox.append(checks);
    if (facts) checksBox.append(el('p', 'facts', facts));
    const planBox = el('div', 'plan');
    planBox.append(el('h3', null, 'When to bid'), el('p', null, plan.long));
    if (Array.isArray(r.sub_trend) && r.sub_trend.length) {
      planBox.append(el('p', 'facts', 'Subscription so far: ' + r.sub_trend.map((t) => `${fmtDate(t.d)} ${t.x}x`).join(' → ')));
    }
    if (plan.k !== 'closed' && plan.k !== 'none' && plan.k !== 'skip') {
      planBox.append(el('h3', 'sub-h', 'How to apply'), el('p', null, APPLY));
    }
    if (plan.k !== 'none' && plan.k !== 'skip') planBox.append(el('h3', 'sub-h', 'After allotment'), el('p', null, SELL));
    checksBox.append(planBox);

    const forBox = el('div');
    forBox.append(el('h3', null, 'The case for'), el('p', null, r.thesis));
    const kl = el('ul', 'checks kchecks');
    KCHECKS.forEach((c, i) => {
      const v = r._k.v[i];
      const li = el('li', cls(v));
      const txt = el('div');
      txt.append(el('span', 'k-label', c.label), el('span', 'k-val', c.show(r)));
      li.append(icon(cls(v)), txt);
      kl.append(li);
    });
    forBox.append(el('h3', 'sub-h', `Kushal’s method · ${r._k.passed} of ${KN} · ${r._k.verdict}`), kl);
    const against = el('div');
    against.append(el('h3', null, 'The case against'), el('p', null, r.risk));
    const u = safeUrl(r.source_url);
    if (u) {
      const a = el('a', 'src', 'Main source');
      a.href = u; a.target = '_blank'; a.rel = 'noopener';
      a.append(icon('ext'));
      against.append(a);
    }
    grid.append(checksBox, forBox, against);
    return grid;
  }

  function renderRows() {
    const tbody = document.getElementById('rows');
    tbody.replaceChildren();
    const useCards = filter === 'active';
    document.getElementById('table-wrap').hidden = useCards;
    document.getElementById('cards').hidden = !useCards;
    if (useCards) { renderCards(); return; }
    data.filter(FILTERS[filter]).forEach((r) => {
      const isOpen = openRow === r.company;
      const tr = el('tr', 'row' + (isOpen ? ' is-open' : ''));
      tr.dataset.key = r.company;
      tr.tabIndex = 0;
      tr.setAttribute('aria-expanded', String(isOpen));

      const c1 = el('td');
      const co = el('div', 'co');
      const names = el('div');
      names.append(el('div', 'co-name', r.company), el('div', 'co-sector', r.sector));
      co.append(icon('chev', 'chev'), names, gauge(r, 'sm'));
      c1.append(co);

      const c2 = el('td');
      const st = el('span', 'status');
      const dotCls = r.status === 'Open' ? 'open' : r.status === 'Listing soon' ? 'soon' : r.status === 'Opens this week' ? 'week' : '';
      st.append(el('i', 'dot ' + dotCls), document.createTextNode(r.status === 'Listing soon' && r.listing_date ? `Lists ${fmtDate(r.listing_date)}` : r.status));
      c2.append(st);

      const plan = bidPlan(r);
      const cb = el('td', `bid bid-${plan.k}`);
      cb.append(el('div', 'bid-when', plan.when), el('div', 'bid-note', plan.note));

      const span = [fmtDate(r.open_date), fmtDate(r.close_date)];
      const bid = span[0] && span[1] ? `${span[0]} – ${span[1]}` : span[0] ? `From ${span[0]}` : span[1] ? `Until ${span[1]}` : '—';
      const c3 = el('td', 'mono hide-lg' + (bid === '—' ? ' dim' : ''), bid);
      tr.append(c1, c2, cb, c3);

      CHECKS.forEach((c, i) => {
        const v = r._s.v[i];
        const hide = c.k === 'sub' || c.k === 'fresh' ? '' : ' hide-sm';
        tr.append(el('td', `num metric v-${cls(v)}${hide}`, c.show(r)));
      });
      tr.append(el('td', 'num hide-lg' + (r.gmp_pct == null ? ' dim' : ''), r.gmp_pct == null ? '—' : `+${r.gmp_pct.toFixed(1)}%`));
      const kc = el('td', 'kushal k-' + r._k.verdict.toLowerCase().replace(/\s+/g, '-'));
      kc.append(el('div', 'k-verdict', r._k.verdict), el('div', 'k-score', `${r._k.passed}/${KN} · ${r._k.failed} fail`));
      tr.append(kc);
      tr.append(el('td', 'read hide-lg', r.view));

      const toggle = () => {
        openRow = openRow === r.company ? null : r.company;
        renderRows();
        const t = document.querySelector(`tr.row[data-key="${CSS.escape(r.company)}"]`);
        if (t) t.focus({ preventScroll: true });
      };
      tr.addEventListener('click', toggle);
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      tbody.append(tr);

      const dt = el('tr', 'detail');
      dt.hidden = !isOpen;
      const td = el('td');
      td.colSpan = 4 + N + 3;
      td.append(detailGrid(r, plan));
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
      const a = el('a', null, `${company} · ${new URL(u).hostname.replace(/^www\./, '')}`);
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
    svg.setAttribute('aria-label', 'Timeline of bidding windows and listing dates for each IPO, December 2026');
    box.append(svg);
    const mk = (tag, attrs, parent = svg) => {
      const n = document.createElementNS(SVGNS, tag);
      Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
      parent.append(n);
      return n;
    };

    let labelW = 0;
    rows.forEach((r) => {
      const t = mk('text', { class: 'tl-name', x: 0, y: -100 });
      t.textContent = r.company;
      labelW = Math.max(labelW, t.getComputedTextLength());
      t.remove();
    });
    labelW = Math.min(labelW, narrow ? 120 : 200);

    const days = rows.flatMap((r) => [r.open_date, r.close_date, r.listing_date]).filter(Boolean).map(toDay);
    const d0 = Math.min(...days) - 0.5, d1 = Math.max(...days) + 0.5;
    const x0 = labelW + 16, x1 = W - 8;
    const x = (d) => x0 + (d - d0) / (d1 - d0) * (x1 - x0);

    const step = (x1 - x0) / (d1 - d0) < 28 ? 3 : 1;
    const todayD = toDay(AS_OF);
    for (let d = Math.ceil(d0); d <= d1; d++) {
      const dt = new Date(d * 864e5);
      const iso = dt.toISOString().slice(0, 10);
      const idx = d - Math.ceil(d0);
      mk('line', { class: 'tl-grid', x1: x(d), x2: x(d), y1: top - 6, y2: H });
      if (idx % step === 0 && Math.abs(d - todayD) > (step === 1 ? 0 : 1)) {
        const t = mk('text', { x: x(d), y: 12, 'text-anchor': 'middle' });
        t.textContent = idx === 0 || dt.getUTCDate() === 1 ? fmtDate(iso) : String(dt.getUTCDate());
      }
    }
    const tx = x(todayD);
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
      const lead = r._s.passed >= 3;
      const bx = x(a - 0.4), bw = Math.max(6, x(b + 0.4) - x(a - 0.4));
      if (r.listing_date) {
        const lx = x(toDay(r.listing_date));
        mk('line', { class: 'tl-tail', x1: bx + bw, x2: lx - 5, y1: y + rowH / 2, y2: y + rowH / 2 }, g);
        mk('circle', { class: 'tl-list', cx: lx, cy: y + rowH / 2, r: 4 }, g);
      }
      mk('rect', { class: 'tl-bar' + (lead ? ' is-short' : ''), x: bx, y: y + 8, width: bw, height: rowH - 16, rx: 3 }, g);
      if (r.close_date && r.close_date >= AS_OF) {
        const cx = x(toDay(r.close_date));
        mk('line', { class: 'tl-bid', x1: cx, x2: cx, y1: y + 5, y2: y + rowH - 5 }, g);
      }
      const hit = mk('rect', { class: 'tl-row-hit', x: 0, y, width: W, height: rowH }, g);

      const show = (ev) => {
        tip.replaceChildren(el('b', null, r.company));
        [
          r.open_date ? `Opens ${fmtDate(r.open_date)}` : 'Open date not confirmed',
          r.close_date ? `Closes ${fmtDate(r.close_date)}${r.close_date >= AS_OF ? ' · bid day' : ''}` : 'Close date not confirmed',
          r.listing_date ? `Lists ${fmtDate(r.listing_date)}` : 'Listing date not set',
          `${r._s.passed} of ${N} filters passed`
        ].forEach((l) => tip.append(el('div', null, l)));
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


  // ---- Semicircle health gauge: outer ring = your 5 filters, inner ring = Kushal's 6 checks ----
  const health = (r) => Math.round((r._s.passed + r._k.passed) / (N + KN) * 100);
  function gauge(r, size) {
    const sm = size === 'sm';
    const cx = 60, cy = 60, gapDeg = 4;
    const pt = (R, deg) => { const a = deg * Math.PI / 180; return [cx + R * Math.cos(a), cy - R * Math.sin(a)]; };
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 120 68');
    svg.setAttribute('class', 'gauge' + (sm ? ' gauge-sm' : ''));
    const h = health(r);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Health ${h}%: ${r._s.passed} of ${N} filters, ${r._k.passed} of ${KN} Kushal checks`);
    const ring = (vals, R, w, kind) => {
      const n = vals.length, span = (180 - gapDeg * (n - 1)) / n;
      vals.forEach((v, i) => {
        const a0 = 180 - i * (span + gapDeg), a1 = a0 - span;
        const [x0, y0] = pt(R, a0), [x1, y1] = pt(R, a1);
        const p = document.createElementNS(SVGNS, 'path');
        p.setAttribute('d', `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`);
        p.setAttribute('class', `g-seg g-${kind} g-${cls(v)}`);
        p.setAttribute('stroke-width', w);
        p.setAttribute('pathLength', '1');
        p.style.setProperty('--d', (i * 70 + (kind === 'k' ? 120 : 0)) + 'ms');
        svg.append(p);
      });
    };
    ring(r._s.v, 52, 9, 's');
    ring(r._k.v, 38, 7, 'k');
    const t = document.createElementNS(SVGNS, 'text');
    t.setAttribute('x', cx); t.setAttribute('y', sm ? 62 : 56);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('class', 'g-num' + (h >= 55 ? ' is-good' : h < 25 ? ' is-low' : ''));
    t.textContent = sm ? h : `${h}%`;
    svg.append(t);
    if (!sm) {
      const l = document.createElementNS(SVGNS, 'text');
      l.setAttribute('x', cx); l.setAttribute('y', 67);
      l.setAttribute('text-anchor', 'middle');
      l.setAttribute('class', 'g-label');
      l.textContent = 'health';
      svg.append(l);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.add('is-in')));
    return svg;
  }

  // ---- Cards for this week's issues ----
  const miniStrip = (vals, label) => {
    const s = el('span', 'strip');
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', label);
    vals.forEach((v) => s.append(el('i', cls(v))));
    return s;
  };
  function renderCards() {
    const box = document.getElementById('cards');
    box.replaceChildren();
    data.filter(FILTERS[filter]).sort((a, b) => (a.close_date || '9').localeCompare(b.close_date || '9') || rank(a, b)).forEach((r) => {
      const plan = bidPlan(r);
      const isOpen = openRow === r.company;
      const card = el('article', 'card' + (isOpen ? ' is-open' : '') + ` bid-${plan.k}`);
      card.dataset.key = r.company;
      card.tabIndex = 0;
      card.setAttribute('aria-expanded', String(isOpen));

      const head = el('div', 'card-head');
      const names = el('div');
      names.append(el('div', 'co-name', r.company), el('div', 'co-sector', r.sector));
      const when = el('div', 'card-bid');
      when.append(el('div', 'bid-when', plan.when), el('div', 'bid-note', plan.note));
      head.append(names, when);

      const body = el('div', 'card-body');
      const scores = el('div', 'card-scores');
      const s1 = el('div', 'card-score');
      s1.append(el('span', 'card-score-label', 'Your filters'), miniStrip(r._s.v, `${r._s.passed} of ${N} filters passed`), el('span', 'card-score-num', `${r._s.passed}/${N}`));
      const s2 = el('div', 'card-score k-' + r._k.verdict.toLowerCase().replace(/\s+/g, '-'));
      s2.append(el('span', 'card-score-label', 'Kushal'), miniStrip(r._k.v, `${r._k.passed} of ${KN} Kushal checks passed`), el('span', 'card-score-num', `${r._k.passed}/${KN}`), el('span', 'k-verdict', r._k.verdict));
      scores.append(s1, s2);

      const metrics = el('dl', 'card-metrics');
      CHECKS.forEach((c, i) => {
        const d = el('div', 'v-' + cls(r._s.v[i]));
        d.append(el('dt', null, { fresh: 'Fresh', de: 'D/E', roe: 'ROE', pat: 'PAT', sub: 'Subs' }[c.k]), el('dd', 'mono', c.show(r)));
        metrics.append(d);
      });

      body.append(gauge(r), scores);
      const read = el('p', 'card-read');
      const kv = el('span', 'k-verdict-m k-' + r._k.verdict.toLowerCase().replace(/\s+/g, '-'), `Kushal: ${r._k.verdict}`);
      read.append(kv, document.createTextNode(r.view));
      card.append(head, body, metrics, read);
      if (isOpen) {
        const d = detailGrid(r, plan);
        d.classList.add('card-detail');
        card.append(d);
      }
      const toggle = (e) => {
        if (e && e.target.closest('a')) return;
        openRow = openRow === r.company ? null : r.company;
        renderCards();
        const c = document.querySelector(`.card[data-key="${CSS.escape(r.company)}"]`);
        if (c) c.focus({ preventScroll: true });
      };
      card.addEventListener('click', toggle);
      card.addEventListener('keydown', (e) => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } });
      box.append(card);
    });
  }

  // ---- Bid-day countdown (uses the real clock, India time) ----
  const istNow = () => {
    const n = new Date(Date.now() + 5.5 * 3600e3);
    return { date: n.toISOString().slice(0, 10), mins: n.getUTCHours() * 60 + n.getUTCMinutes() };
  };
  function renderCountdown() {
    const box = document.getElementById('countdown');
    if (!box || !data.length) return;
    const now = istNow();
    const days = new Map();
    data.filter((r) => r.close_date && r.close_date >= now.date && r.close_date >= AS_OF).forEach((r) => {
      if (!days.has(r.close_date)) days.set(r.close_date, []);
      days.get(r.close_date).push(r);
    });
    const list = [...days.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 4);
    box.replaceChildren();
    if (!list.length) { box.append(el('p', 'cd-empty', 'No bid days left in this snapshot. Refresh the data for next week.')); return; }
    list.forEach(([d, rows]) => {
      const item = el('div', 'cd-item');
      const diff = toDay(d) - toDay(now.date);
      let big, small, live = false;
      if (diff === 0) {
        const left = 16 * 60 - now.mins; // 4 pm cutoff we recommend
        if (left > 0) {
          live = true;
          big = `${Math.floor(left / 60)}h ${String(left % 60).padStart(2, '0')}m`;
          small = now.mins >= 15 * 60 ? 'to the 4 pm cutoff. Check subscription now' : 'to the 4 pm cutoff. Check at 3 pm';
        } else { big = 'Closed'; small = 'Past the 4 pm cutoff'; }
      } else {
        big = diff === 1 ? 'Tomorrow' : `In ${diff} days`;
        small = fmtDay(d);
      }
      item.classList.toggle('is-live', live);
      const top = el('div', 'cd-top');
      top.append(el('span', 'cd-big', big));
      if (live) top.prepend(el('i', 'cd-dot'));
      item.append(top, el('div', 'cd-small', small));
      const names = el('div', 'cd-names');
      rows.sort(rank).forEach((r) => {
        const b = el('button', 'cd-co');
        b.type = 'button';
        const plan = bidPlan(r);
        b.append(miniStrip(r._s.v, `${r._s.passed} of ${N} filters`), el('span', null, r.company));
        if (plan.k === 'skip') b.classList.add('is-skip');
        b.title = plan.long;
        b.addEventListener('click', () => focusRow(r.company));
        names.append(b);
      });
      item.append(names);
      box.append(item);
    });
  }

  // ---- Where the two methods agree ----
  function renderAgree() {
    const box = document.getElementById('agree');
    if (!box || !data.length) return;
    const rows = data.filter((r) => r.status !== 'Pipeline 2027');
    box.replaceChildren();
    const W = Math.max(260, box.clientWidth), H = 280;
    const pad = { l: 32, r: 12, t: 12, b: 32 };
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Each issue placed by your filters passed and Kushal checks passed');
    box.append(svg);
    const mk = (tag, attrs, parent = svg) => {
      const n = document.createElementNS(SVGNS, tag);
      Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
      parent.append(n);
      return n;
    };
    const cw = (W - pad.l - pad.r) / (N + 1), ch = (H - pad.t - pad.b) / (KN + 1);
    const cx = (i) => pad.l + (i + 0.5) * cw, cy = (j) => H - pad.b - (j + 0.5) * ch;
    mk('rect', { class: 'ag-zone', x: cx(3) - 10, y: cy(KN) - 10, width: cx(N) - cx(3) + 20, height: cy(3) - cy(KN) + 20, rx: 6 });
    const zl = mk('text', { class: 'ag-zone-label', x: cx(N) + 6, y: cy(KN) - 14, 'text-anchor': 'end' });
    zl.textContent = 'Both agree';
    for (let i = 0; i <= N; i++) {
      mk('line', { class: 'tl-grid', x1: cx(i), x2: cx(i), y1: pad.t, y2: H - pad.b });
      const t = mk('text', { x: cx(i), y: H - pad.b + 16, 'text-anchor': 'middle' }); t.textContent = i;
    }
    for (let j = 0; j <= KN; j++) {
      mk('line', { class: 'tl-grid', x1: pad.l, x2: W - pad.r, y1: cy(j), y2: cy(j) });
      const t = mk('text', { x: pad.l - 10, y: cy(j), dy: '0.35em', 'text-anchor': 'end' }); t.textContent = j;
    }
    const xl = mk('text', { class: 'ag-axis', x: W - pad.r, y: H - 4, 'text-anchor': 'end' }); xl.textContent = 'Your filters passed →';
    const yl = mk('text', { class: 'ag-axis', x: 0, y: pad.t + 4 }); yl.textContent = '↑ Kushal';
    const tip = el('div', 'tip');
    box.append(tip);
    const cells = new Map();
    rows.forEach((r) => { const k = `${r._s.passed}-${r._k.passed}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let n = 0;
    cells.forEach((list, k) => {
      const [i, j] = k.split('-').map(Number);
      list.forEach((r, idx) => {
        const per = Math.max(1, Math.min(3, Math.floor((cw - 6) / 10)));
        const rowI = Math.floor(idx / per), colI = idx % per;
        const inRow = Math.min(per, list.length - rowI * per);
        const x = cx(i) + (colI - (inRow - 1) / 2) * 10, y = cy(j) - rowI * 10;
        const good = r._s.passed >= 3 && r._k.passed >= 3;
        const g = mk('g', { class: 'ag-dot' + (good ? ' is-good' : '') + (r._k.verdict === 'Avoid' ? ' is-avoid' : ''), tabindex: 0, role: 'button', 'aria-label': `${r.company}: ${r._s.passed} of ${N} filters, Kushal ${r._k.passed} of ${KN}, ${r._k.verdict}` });
        g.style.setProperty('--x', x + 'px'); g.style.setProperty('--y', y + 'px');
        if (!reduce) g.style.transitionDelay = (n++ * 30) + 'ms';
        mk('circle', { r: 4, cx: 0, cy: 0 }, g);
        mk('circle', { class: 'ag-hit', r: 10, cx: 0, cy: 0 }, g);
        const show = () => {
          tip.replaceChildren(el('b', null, r.company), el('div', null, `Your filters ${r._s.passed}/${N} · Kushal ${r._k.passed}/${KN}`), el('div', null, r._k.verdict));
          tip.classList.add('is-on');
          tip.style.left = Math.max(0, Math.min(x + 12, W - tip.offsetWidth)) + 'px';
          tip.style.top = (y + 12) + 'px';
        };
        g.addEventListener('pointerenter', show);
        g.addEventListener('focus', show);
        g.addEventListener('pointerleave', () => tip.classList.remove('is-on'));
        g.addEventListener('blur', () => tip.classList.remove('is-on'));
        g.addEventListener('click', () => focusRow(r.company));
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter') focusRow(r.company); });
      });
    });
    requestAnimationFrame(() => svg.classList.add('is-in'));
  }

  // ---- Track record rail ----
  let hist = [], histBasis = 'close', histSplit = 'sub', histOpen = null;
  const hScore = (h) => {
    const v = [h.fresh_pct == null ? null : h.fresh_pct > 50, h.de == null ? null : h.de < 0.4,
      h.roe == null ? null : h.roe >= 20, h.pat_margin == null ? null : h.pat_margin >= 11, h.sub_x >= 60];
    return { v, passed: v.filter((x) => x === true).length, failed: v.filter((x) => x === false).length };
  };
  const avg = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const signed = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`;
  fetch('history.json').then((r) => r.json()).then((rows) => {
    hist = rows.map((h) => ({ ...h, _h: hScore(h) }));
    document.querySelectorAll('#rail-basis button').forEach((b) => b.addEventListener('click', () => { histBasis = b.dataset.b; renderRail(); }));
    document.querySelectorAll('#rail-split button').forEach((b) => b.addEventListener('click', () => { histSplit = b.dataset.s; renderRail(); }));
    renderRail();
  }).catch(() => { const l = document.getElementById('rail-list'); if (l) l.textContent = 'History could not be loaded.'; });

  function renderRail() {
    document.querySelectorAll('#rail-basis button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.b === histBasis)));
    document.querySelectorAll('#rail-split button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === histSplit)));
    const g = (h) => histBasis === 'close' ? h.gain_close : h.gain_open;
    const inGroup = histSplit === 'sub' ? (h) => h.sub_x >= 60 : (h) => h._h.passed >= 3;
    const A = hist.filter(inGroup), B = hist.filter((h) => !inGroup(h));
    const groups = [
      { label: histSplit === 'sub' ? 'Subscribed 60x+' : '3+ filters passed', rows: A, lead: true },
      { label: histSplit === 'sub' ? 'Under 60x' : 'Fewer than 3', rows: B, lead: false }
    ];
    const maxAbs = Math.max(10, ...hist.map((h) => Math.abs(g(h))));
    const sum = document.getElementById('rail-sum');
    sum.replaceChildren();
    groups.forEach((gr) => {
      const a = avg(gr.rows.map(g));
      const wins = gr.rows.filter((h) => g(h) > 0).length;
      const row = el('div', 'rs-row' + (gr.lead ? ' is-lead' : ''));
      const label = el('div', 'rs-label');
      label.append(el('span', null, gr.label), el('span', 'rs-n mono', `${gr.rows.length} IPOs · ${wins} up`));
      const bar = el('div', 'rs-bar');
      const fill = el('i');
      fill.style.setProperty('--w', a == null ? '0%' : Math.max(2, Math.abs(a) / maxAbs * 100) + '%');
      if (a != null && a < 0) fill.classList.add('neg');
      bar.append(fill);
      row.append(label, bar, el('div', 'rs-val mono', a == null ? '—' : signed(a)));
      sum.append(row);
    });
    const list = document.getElementById('rail-list');
    list.replaceChildren();
    hist.forEach((h) => {
      const li = el('li', 'hr' + (histOpen === h.company ? ' is-open' : '') + (inGroup(h) ? ' is-lead' : ''));
      const b = el('button');
      b.type = 'button';
      b.setAttribute('aria-expanded', String(histOpen === h.company));
      const top = el('div', 'hr-top');
      top.append(el('span', 'hr-name', h.company), el('span', 'hr-date mono', fmtDate(h.listed)));
      const mid = el('div', 'hr-mid');
      const v = g(h);
      const bar = el('div', 'hr-bar');
      const fill = el('i', v < 0 ? 'neg' : '');
      fill.style.setProperty('--w', Math.max(1.5, Math.abs(v) / maxAbs * 50) + '%');
      bar.append(fill);
      mid.append(miniStrip(h._h.v, `${h._h.passed} of ${N} filters passed`), bar, el('span', 'hr-val mono' + (v < 0 ? ' is-neg' : ''), signed(v)));
      b.append(top, mid);
      b.addEventListener('click', () => { histOpen = histOpen === h.company ? null : h.company; renderRail(); });
      li.append(b);
      if (histOpen === h.company) {
        const dl = el('dl', 'hr-detail');
        [['Fresh issue', h.fresh_pct == null ? '—' : pct(h.fresh_pct)], ['D/E', h.de == null ? '—' : `${h.de.toFixed(2)}×`],
          ['ROE', h.roe == null ? '—' : pct(h.roe)], ['PAT margin', h.pat_margin == null ? '—' : pct(h.pat_margin)],
          ['Subscribed', `${h.sub_x}x`], ['QIB', h.qib_x == null ? '—' : `${h.qib_x}x`],
          ['Listing open', signed(h.gain_open)], ['Listing close', signed(h.gain_close)]].forEach(([k, val]) => dl.append(el('dt', null, k), el('dd', 'mono', val)));
        li.append(dl);
      }
      list.append(li);
    });
  }

  // Rail drawer on narrow screens
  const railBtn = document.getElementById('rail-toggle');
  if (railBtn) {
    const setRail = (on) => { document.body.classList.toggle('rail-on', on); railBtn.setAttribute('aria-expanded', String(on)); };
    railBtn.addEventListener('click', () => setRail(!document.body.classList.contains('rail-on')));
    document.getElementById('rail-scrim').addEventListener('click', () => setRail(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setRail(false); });
  }
})();
