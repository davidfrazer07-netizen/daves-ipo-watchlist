(() => {
  // Today in India. Recomputed on every data refresh, so the page rolls over at midnight IST.
  const istToday = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  let AS_OF = istToday();
  // Status from the dates, so it is right even between data refreshes
  const liveStatus = (r) => {
    if ((r.status || '').startsWith('Pipeline')) return r.status;
    const o = r.open_date, c = r.close_date, l = r.listing_date;
    if (l && l <= AS_OF && c && c < AS_OF) return 'Listed';
    if (c && c < AS_OF) return 'Listing soon';
    if (o && o <= AS_OF) return 'Open';
    if (o && (Date.parse(o) - Date.parse(AS_OF)) / 864e5 <= 7) return 'Opens this week';
    return o ? 'Upcoming' : r.status;
  };
  const pct = (v) => `${Number.isInteger(v) ? v : v.toFixed(1)}%`;
  // One rule set: company quality, how the issue is built, and how the money is behaving.
  // Market condition is judged once for the whole page.
  const CHECKS = [
    { k: 'fresh', label: 'Mostly fresh issue', short: 'Fresh',
      test: (r) => r.fresh_pct == null ? null : r.fresh_pct > 50,
      show: (r) => r.fresh_pct == null ? '—' : pct(r.fresh_pct) },
    { k: 'de', label: 'Low debt', short: 'D/E',
      test: (r) => r.de == null ? null : r.de < 0.4,
      show: (r) => r.de == null ? '—' : `${r.de.toFixed(2)}×` },
    { k: 'roe', label: 'ROE 20%+', short: 'ROE',
      test: (r) => r.roe != null ? r.roe >= 20 : r.loss ? false : null,
      show: (r) => r.roe != null ? pct(r.roe) : r.loss ? 'Loss' : '—' },
    { k: 'pat', label: 'PAT margin 11%+', short: 'PAT',
      test: (r) => r.pat_margin != null ? r.pat_margin >= 11 : r.loss ? false : null,
      show: (r) => r.pat_margin != null ? pct(r.pat_margin) : r.loss ? 'Loss' : '—' },
    { k: 'sub', label: '60x+ subscribed', short: 'Subs',
      test: (r) => r.subscription_x == null ? null : r.subscription_x >= 60,
      show: (r) => r.subscription_x == null ? '—' : `${r.subscription_x}x` },
    { k: 'gmp', label: 'GMP 10%+', short: 'GMP',
      test: (r) => r.gmp_pct == null ? null : r.gmp_pct >= 10,
      show: (r) => r.gmp_pct == null ? '—' : `+${r.gmp_pct.toFixed(1)}%` },
    { k: 'anchor', label: 'Strong anchor book', short: 'Anchors',
      test: (r) => r.anchor_ok ?? null,
      show: (r) => r.anchor_ok == null ? '—' : r.anchor_ok ? 'Strong' : 'Weak',
      note: (r) => r.anchor || 'Look for about 55–60% from Indian funds across many schemes, plus large foreign funds' },
    { k: 'qib', label: 'Institutional demand', short: 'QIB',
      test: (r) => r.qib_ok ?? null,
      show: (r) => r.qib_ok == null ? '—' : r.qib_ok ? 'Strong' : 'Weak',
      note: (r) => r.qib || 'Check the institutional (QIB) figure on the last day' },
    { k: 'promoter', label: 'Clean promoter', short: 'Promoter',
      test: (r) => r.promoter_ok ?? null,
      show: (r) => r.promoter_ok == null ? '—' : r.promoter_ok ? 'Clean' : 'Cases',
      note: (r) => r.promoter_cases || 'Search the promoter’s name with fraud, GST, income tax and police cases' },
    { k: 'peers', label: 'P/E below peers', short: 'P/E',
      test: (r) => r.peers_ok ?? null,
      show: (r) => r.peers_ok == null ? '—' : r.peers_ok ? 'Below' : 'Above',
      note: (r) => r.peers || 'Compare with listed peers' }
  ];
  const N = CHECKS.length;
  const TABLE_KEYS = ['fresh', 'de', 'roe', 'pat', 'sub', 'gmp'];
  // ---- Your capital: decides which categories the plan offers ----
  const BIG_HNI_FROM = 15e5; // big HNI is offered only from ₹15 lakh of capital
  const prefs = { capital: 8e5, demats: 1 };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem('ipo-prefs') || '{}')); } catch (e) { /* ignore */ }
  const inr = (v) => v >= 1e5 ? `₹${String(Math.round(v / 1e3) / 100)} lakh` : `₹${Math.round(v).toLocaleString('en-IN')}`;
  const lotInfo = (r) => {
    const exact = r.lot_size && r.price_hi;
    const lot = exact ? r.lot_size * r.price_hi : 15000;
    const above = (lim) => (Math.floor(lim / lot) + 1) * lot;
    return { lot, exact, shni: above(2e5), bhni: above(10e5) };
  };
  function applyPlan(r) {
    const { lot, exact, shni, bhni } = lotInfo(r);
    const C = prefs.capital, n = Math.max(1, prefs.demats);
    const est = exact ? '' : ' (about; the exact lot is set by the price band)';
    const lines = [];
    if (C < lot) return [`Your capital of ${inr(C)} is below one minimum lot of ${inr(lot)}${est}. Skip this one.`];
    const retailN = Math.min(n, Math.floor(C / lot));
    if (C >= BIG_HNI_FROM && C >= bhni) {
      const rest = Math.min(n - 1, Math.floor((C - bhni) / lot));
      lines.push(`Big HNI: one application of ${inr(bhni)} from one demat. Odds are roughly 1 in (big-HNI subscription ÷ 5), and a win is worth about ${inr(shni)}.`);
      if (rest > 0) lines.push(`Retail: one minimum lot of ${inr(lot)} from each of ${rest} other demat${rest > 1 ? 's' : ''}${est}.`);
      lines.push(`Total blocked: ${inr(bhni + rest * lot)} of ${inr(C)}. Bids over ₹5 lakh cannot use UPI, so place the big HNI bid through your bank’s ASBA.`);
    } else {
      lines.push(`Retail: one minimum lot of ${inr(lot)} from each of ${retailN} demat${retailN > 1 ? 's' : ''}${est}. Odds are about 1 in the retail subscription for each application.`);
      const spare = C - retailN * lot;
      if (n >= 2 && C - (retailN - 1) * lot >= shni) {
        lines.push(`Small HNI, optional: switch one demat from retail to a small HNI bid of ${inr(shni)}. A demat can bid in only one category per issue.`);
      } else if (spare > 0 && n === 1 && C >= shni) {
        lines.push(`With one demat, choose either retail or small HNI (${inr(shni)}). Retail usually has the better odds.`);
      }
      lines.push(C < BIG_HNI_FROM ? `Big HNI unlocks from ${inr(BIG_HNI_FROM)} of capital.` : `Big HNI needs at least ${inr(bhni)} in one application.`);
    }
    lines.push('Apply the minimum only. Extra lots in one name do not raise your odds.');
    return lines;
  }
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
    if (r.loss || r.promoter_ok === false) {
      return { k: 'skip', when, note: 'Skip', long: `The last day is ${day}, but ${r.loss ? 'the company is loss-making' : 'the promoter faces serious cases'}, which the risk rules rule out.` };
    }
    if (fails >= 3) {
      return { k: 'skip', when, note: `Skip, fails ${fails} of 4`, long: `The last day is ${day}, but it fails ${fails} of the 4 company-quality rules, so subscription alone should not change the call.` };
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
    const passed = v.filter((x) => x === true).length, failed = v.filter((x) => x === false).length, unknown = v.filter((x) => x === null).length;
    const verdict = r.loss || r.promoter_ok === false ? 'Avoid'
      : passed >= 6 && failed <= 2 ? 'Strong'
      : failed >= 4 ? 'Weak'
      : passed >= 4 && failed <= 2 ? 'Promising'
      : unknown >= 6 ? 'Too little data' : 'Mixed';
    return { v, passed, failed, unknown, verdict, pct: Math.round(passed / N * 100) };
  };
  // Bid button: only on the real last day (India time, before the 5 pm close), and only for issues that
  // pass both halves of the rules cleanly (no fails, 4+ of 5 in each) or score over 75% overall.
  const qualifies = (r) => {
    const a = r._s.v.slice(0, 5), b = r._s.v.slice(5);
    const clean = (x) => !x.includes(false) && x.filter((y) => y === true).length >= 4;
    return (clean(a) && clean(b)) || r._s.pct > 75;
  };
  const bidOpenNow = (r) => {
    const n = new Date(Date.now() + 5.5 * 3600e3);
    const date = n.toISOString().slice(0, 10), mins = n.getUTCHours() * 60 + n.getUTCMinutes();
    return r.close_date === date && mins < 17 * 60;
  };
  const bidButton = (r) => {
    const u = safeUrl(r.groww_url);
    if (!u || !qualifies(r) || !bidOpenNow(r) || r.loss || r.promoter_ok === false) return null;
    const a = el('a', 'bid-btn', 'Bid on Groww');
    a.href = u; a.target = '_blank'; a.rel = 'noopener';
    a.append(icon('ext'));
    return a;
  };
  const vcls = (r) => 'vd-' + r._s.verdict.toLowerCase().replace(/\s+/g, '-');
  const strip = (r) => {
    const s = el('span', 'strip');
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', `${r._s.passed} of ${N} rules passed, ${r._s.failed} failed, ${r._s.unknown} no data`);
    r._s.v.forEach((v) => s.append(el('i', cls(v))));
    return s;
  };
  const rank = (a, b) => b._s.passed - a._s.passed || a._s.failed - b._s.failed || a.company.localeCompare(b.company);

  const PHONE = matchMedia('(max-width: 720px)');
  PHONE.addEventListener('change', () => { if (data.length) renderRows(); });
  let data = [];
  let filter = 'active';
  let openRow = null;

  // Data is refreshed on the server every 15 minutes in market hours; the page re-checks every 5.
  const REFRESH_MS = 5 * 60e3;
  let started = false;
  let lastJson = '';
  const fmtStamp = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return null;
    const ist = new Date(d.getTime() + 5.5 * 3600e3);
    const h = ist.getUTCHours(), m = String(ist.getUTCMinutes()).padStart(2, '0');
    const time = `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
    const day = ist.toISOString().slice(0, 10);
    return day === istToday() ? `${time} today` : `${time}, ${fmtDate(day)}`;
  };
  function renderMeta(meta) {
    const box = document.getElementById('as-of');
    if (box && meta && meta.updated_at) {
      const t = fmtStamp(meta.updated_at);
      box.textContent = t ? `Data updated ${t}` : '';
      box.title = meta.checked_at ? `Last checked ${fmtStamp(meta.checked_at)} IST` : '';
    }
    const wk = document.getElementById('week-of');
    if (wk) {
      const d = new Date(AS_OF + 'T00:00:00Z');
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      wk.textContent = `Week of ${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })} ${d.getUTCFullYear()}`;
    }
    const span = document.getElementById('s-active-sub');
    const live = data.filter(isLive);
    if (span && live.length) {
      const o = live.map((r) => r.open_date).filter(Boolean).sort()[0];
      const c = live.map((r) => r.close_date).filter(Boolean).sort().pop();
      span.textContent = o && c ? `Mainboard issues, ${fmtDate(o < AS_OF ? AS_OF : o)}–${fmtDate(c)}` : 'Mainboard issues';
    }
  }
  function load() {
    const bust = { cache: 'no-cache' };
    return Promise.all([
      fetch('ipos.json', bust).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }),
      fetch('meta.json', bust).then((r) => r.ok ? r.json() : null).catch(() => null)
    ]).then(([text, meta]) => {
      const day = istToday();
      if (text === lastJson && day === AS_OF) { renderMeta(meta); return; }
      lastJson = text;
      AS_OF = day;
      data = JSON.parse(text).map((r) => { const x = { ...r, status: liveStatus(r) }; x._s = score(x); return x; });
      renderHead();
      renderCountdown();
      renderCounts();
      renderRows();
      renderSources();
      renderTimeline();
      renderMeta(meta);
      if (!started) {
        started = true;
        new ResizeObserver(() => renderTimeline()).observe(document.getElementById('timeline'));
        setInterval(renderCountdown, 30000);
        setInterval(() => { if (!document.hidden) load().catch(() => {}); }, REFRESH_MS);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) load().catch(() => {}); });
      }
    });
  }
  load().catch(() => {
    if (!started) document.getElementById('lede').textContent = 'The IPO list could not be loaded. Refresh to try again.';
  });

  function renderHead() {
    const live = data.filter(isLive);
    const best = live.slice().sort(rank)[0];
    const subbed = data.filter((r) => r.subscription_x != null).sort((a, b) => b.subscription_x - a.subscription_x)[0];
    const soon = data.filter((r) => r.status === 'Listing soon').sort(rank)[0];
    const next = data.filter((r) => r.listing_date && r.listing_date >= AS_OF).sort((a, b) => a.listing_date.localeCompare(b.listing_date))[0];
    const strong = live.filter((r) => r._s.verdict === 'Strong');
    const lede = document.getElementById('lede');
    const parts = [document.createTextNode(`${live.length} mainboard issues are open now or open this week. `)];
    if (strong.length) {
      parts.push(el('b', null, strong.map((r) => r.company).join(', ')), document.createTextNode(` ${strong.length === 1 ? 'rates' : 'rate'} Strong on the ten rules. `));
    } else if (best) {
      parts.push(document.createTextNode('None rates Strong yet. '), el('b', null, best.company),
        document.createTextNode(` leads at ${best._s.pct}% strength`));
      const subFails = best._s.v[4] === false;
      parts.push(document.createTextNode(subFails ? `, but drew only ${best.subscription_x}x subscription. ` : '. '));
    }
    if (soon) {
      parts.push(el('b', null, soon.company), document.createTextNode(`, listing ${fmtDate(soon.listing_date)}, is at ${soon._s.pct}%.`));
    }
    lede.replaceChildren(...parts);

    document.getElementById('s-active').textContent = live.length;
    if (best) {
      document.getElementById('s-best').textContent = `${best._s.pct}%`;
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
    checks.prepend(el('li', 'checks-head', `${r._s.passed} of ${N} rules · ${r._s.pct}% · ${r._s.verdict}`));
    const facts = [r.price_band && r.price_band !== 'Not set' ? `Price band ${r.price_band}` : null,
      r.issue_cr != null ? `Issue ₹${fmtNum(r.issue_cr)} cr` : null,
      r.pe != null ? `P/E ${r.pe.toFixed(1)}×` : null].filter(Boolean).join(' · ');
    const checksBox = el('div');
    checksBox.append(checks);
    if (facts) checksBox.append(el('p', 'facts', facts));
    const planBox = el('div', 'plan');
    planBox.append(el('h3', null, 'When to bid'), el('p', null, plan.long));
    const pb = bidButton(r);
    if (pb) planBox.append(pb);
    if (Array.isArray(r.sub_trend) && r.sub_trend.length) {
      planBox.append(el('p', 'facts', 'Subscription so far: ' + r.sub_trend.map((t) => `${fmtDate(t.d)} ${t.x}x`).join(' → ')));
    }
    if (plan.k !== 'closed' && plan.k !== 'none' && plan.k !== 'skip') {
      planBox.append(el('h3', 'sub-h', `Your plan · ${inr(prefs.capital)}, ${prefs.demats} demat${prefs.demats > 1 ? 's' : ''}`));
      const ul = el('ul', 'plan-list');
      applyPlan(r).forEach((t) => ul.append(el('li', null, t)));
      planBox.append(ul);
    }
    if (plan.k !== 'none' && plan.k !== 'skip') planBox.append(el('h3', 'sub-h', 'After allotment'), el('p', null, SELL));
    checksBox.append(planBox);

    const forBox = el('div');
    forBox.append(el('h3', null, 'The case for'), el('p', null, r.thesis));
    const notes = el('ul', 'checks kchecks');
    CHECKS.filter((c) => c.note).forEach((c) => {
      const v = c.test(r);
      const li = el('li', cls(v));
      const txt = el('div');
      txt.append(el('span', 'k-label', c.label), el('span', 'k-val', c.note(r)));
      li.append(icon(cls(v)), txt);
      notes.append(li);
    });
    forBox.append(el('h3', 'sub-h', 'Money and governance'), notes);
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
    const useCards = filter === 'active' || PHONE.matches;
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
      co.append(icon('chev', 'chev'), names);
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
        if (!TABLE_KEYS.includes(c.k)) return;
        const v = r._s.v[i];
        const hide = c.k === 'sub' || c.k === 'fresh' ? '' : c.k === 'gmp' ? ' hide-md' : ' hide-sm';
        tr.append(el('td', `num metric v-${cls(v)}${hide}`, c.show(r)));
      });
      const sc = el('td', 'strength ' + vcls(r));
      const sw = el('div', 'strength-cell');
      const st2 = el('div');
      st2.append(el('div', 'vd', r._s.verdict), el('div', 'k-score', `${r._s.passed}/${N} · ${r._s.failed} fail`));
      sw.append(gauge(r, 'sm'), st2);
      sc.append(sw);
      tr.append(sc);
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
      td.colSpan = 4 + TABLE_KEYS.length + 2;
      td.append(detailGrid(r, plan));
      dt.append(td);
      tbody.append(dt);
    });
  }

  function renderSources() {
    const ul = document.getElementById('sources');
    if (!ul) return;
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
      if (idx % step === 0 && Math.abs(x(d) - x(todayD)) > 30) {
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
      const lead = r._s.pct >= 50;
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
          `Strength ${r._s.pct}% · ${r._s.verdict}`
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


  // ---- Semicircle strength gauge: one segment per rule ----
  function gauge(r, size) {
    const sm = size === 'sm';
    const cx = 60, cy = 60, gapDeg = 3, R = 48;
    const pt = (deg) => { const a = deg * Math.PI / 180; return [cx + R * Math.cos(a), cy - R * Math.sin(a)]; };
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 120 68');
    svg.setAttribute('class', 'gauge' + (sm ? ' gauge-sm' : ''));
    const h = r._s.pct;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Strength ${h}%: ${r._s.passed} of ${N} rules passed, ${r._s.failed} failed`);
    const vals = r._s.v, n = vals.length, span = (180 - gapDeg * (n - 1)) / n;
    vals.forEach((v, i) => {
      const a0 = 180 - i * (span + gapDeg), a1 = a0 - span;
      const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
      const p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`);
      p.setAttribute('class', `g-seg g-s g-${cls(v)}`);
      p.setAttribute('stroke-width', sm ? 14 : 12);
      p.setAttribute('pathLength', '1');
      p.style.setProperty('--d', (i * 50) + 'ms');
      svg.append(p);
    });
    const t = document.createElementNS(SVGNS, 'text');
    t.setAttribute('x', cx); t.setAttribute('y', sm ? 62 : 54);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('class', 'g-num' + (h >= 60 ? ' is-good' : h < 30 ? ' is-low' : ''));
    t.textContent = sm ? h : `${h}%`;
    svg.append(t);
    if (!sm) {
      const l = document.createElementNS(SVGNS, 'text');
      l.setAttribute('x', cx); l.setAttribute('y', 67);
      l.setAttribute('text-anchor', 'middle');
      l.setAttribute('class', 'g-label');
      l.textContent = 'strength';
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
      s1.append(el('span', 'card-score-label', 'Rules'), miniStrip(r._s.v, `${r._s.passed} of ${N} rules passed`), el('span', 'card-score-num', `${r._s.passed}/${N}`));
      const s2 = el('div', 'card-verdict ' + vcls(r));
      s2.append(el('span', 'vd', r._s.verdict), el('span', 'card-score-sub', r._s.failed ? `${r._s.failed} failed · ${r._s.unknown} no data` : `${r._s.unknown} no data`));
      scores.append(s1, s2);

      const metrics = el('dl', 'card-metrics');
      CHECKS.forEach((c, i) => {
        if (!TABLE_KEYS.includes(c.k)) return;
        const d = el('div', 'v-' + cls(r._s.v[i]));
        d.append(el('dt', null, c.short), el('dd', 'mono', c.show(r)));
        metrics.append(d);
      });

      body.append(gauge(r), scores);
      const read = el('p', 'card-read');
      read.append(document.createTextNode(r.view));
      card.append(head, body, metrics, read);
      const btn = bidButton(r);
      if (btn) { const row = el('div', 'bid-row'); row.append(btn, el('span', null, applyPlan(r)[0])); card.append(row); }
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
        b.append(miniStrip(r._s.v, `${r._s.passed} of ${N} rules`), el('span', null, r.company));
        if (plan.k === 'skip') b.classList.add('is-skip');
        b.title = plan.long;
        b.addEventListener('click', () => focusRow(r.company));
        const cb = bidButton(r);
        if (cb) { const w = el('div', 'cd-row'); cb.textContent = 'Bid'; cb.append(icon('ext')); w.append(b, cb); names.append(w); } else names.append(b);
      });
      item.append(names);
      box.append(item);
    });
  }

  // ---- Track record rail ----
  let hist = [], histBasis = 'close', histSplit = 'sub', histOpen = null;
  const hScore = (h) => score({ ...h, subscription_x: h.sub_x });
  const avg = (a) => (a = a.filter((x) => x != null)).length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const signed = (v) => v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`;
  fetch('history.json', { cache: 'no-cache' }).then((r) => r.json()).then((rows) => {
    hist = rows.map((h) => ({ ...h, _h: hScore(h) }));
    const sub = document.querySelector('.rail .panel-sub');
    const ds = hist.map((h) => h.listed).filter(Boolean).sort();
    if (sub && ds.length) sub.textContent = `The last ${hist.length} mainboard listings, ${fmtDate(ds[0])} to ${fmtDate(ds[ds.length - 1])}, run through the same rules`;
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
      { label: histSplit === 'sub' ? 'Subscribed 60x+' : '3+ rules passed', rows: A, lead: true },
      { label: histSplit === 'sub' ? 'Under 60x' : 'Fewer than 3', rows: B, lead: false }
    ];
    const maxAbs = Math.max(10, ...hist.map((h) => Math.abs(g(h) || 0)));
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
      fill.style.setProperty('--w', v == null ? '0%' : Math.max(1.5, Math.abs(v) / maxAbs * 50) + '%');
      bar.append(fill);
      mid.append(miniStrip(h._h.v, `${h._h.passed} of ${N} rules passed`), bar, el('span', 'hr-val mono' + (v < 0 ? ' is-neg' : ''), signed(v)));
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

  // Capital inputs
  const capIn = document.getElementById('cap-amount'), demIn = document.getElementById('cap-demats'), capOut = document.getElementById('cap-tier');
  const showTier = () => {
    if (!capOut) return;
    const C = prefs.capital;
    capOut.replaceChildren();
    const big = C >= BIG_HNI_FROM;
    capOut.append(el('b', big ? 'tier-big' : null, big ? 'Big HNI unlocked' : 'Retail and small HNI'),
      document.createTextNode(big ? ` · one big HNI bid plus a retail lot in each other demat` : ` · big HNI unlocks at ${inr(BIG_HNI_FROM)}`));
  };
  if (capIn && demIn) {
    capIn.value = prefs.capital / 1e5;
    demIn.value = prefs.demats;
    const onChange = () => {
      const c = parseFloat(capIn.value), d = parseInt(demIn.value, 10);
      if (Number.isFinite(c) && c > 0) prefs.capital = Math.round(c * 1e5);
      if (Number.isFinite(d) && d > 0) prefs.demats = Math.min(20, d);
      try { localStorage.setItem('ipo-prefs', JSON.stringify(prefs)); } catch (e) { /* ignore */ }
      showTier();
      if (data.length) renderRows();
    };
    capIn.addEventListener('input', onChange);
    demIn.addEventListener('input', onChange);
    showTier();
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
