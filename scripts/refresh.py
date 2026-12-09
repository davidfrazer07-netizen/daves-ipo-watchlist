#!/usr/bin/env python3
"""Refresh ipos.json and history.json from public sources.

Runs on a schedule in GitHub Actions (see .github/workflows/refresh.yml).
Standard library only. Each source is optional: if one fails, the fields it
feeds keep their last known values and the run still succeeds.

Sources
  Groww public IPO list  dates, price band, lot size, live subscription,
                         listing-day gain, Groww page
  IPO Watch GMP table    grey market premium %

Company figures (fresh issue, D/E, ROE, PAT margin, anchors, QIB, promoter,
peers) are not scraped. They stay as entered by hand.
"""
import datetime as dt
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IPOS = ROOT / 'ipos.json'
HISTORY = ROOT / 'history.json'
META = ROOT / 'meta.json'

UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'
GROWW = 'https://groww.in/v1/api/stocks_primary_market_data/v2/ipo/all'
GMP = 'https://ipowatch.in/ipo-grey-market-premium-latest-ipo-gmp/'
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
NOW = dt.datetime.now(IST)
TODAY = NOW.date().isoformat()
KEEP_LISTED_DAYS = 3


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def norm(name):
    s = name.lower().replace('&', ' and ')
    s = re.sub(r'\(.*?\)', ' ', s)
    s = re.sub(r'[^a-z0-9 ]', ' ', s)
    drop = {'ltd', 'limited', 'ipo', 'india', 'the', 'and', 'pvt', 'private', 'co'}
    return ' '.join(w for w in s.split() if w not in drop)


def same(a, b):
    """Loose name match: first two meaningful words agree."""
    a, b = norm(a).split(), norm(b).split()
    if not a or not b:
        return False
    n = min(2, len(a), len(b))
    return a[:n] == b[:n]


def slug(url):
    return (url or '').rstrip('/').rsplit('/', 1)[-1]


def days(a, b):
    return (dt.date.fromisoformat(a) - dt.date.fromisoformat(b)).days


def status_for(r):
    if r.get('status', '').startswith('Pipeline'):
        return r['status']
    o, c, l = r.get('open_date'), r.get('close_date'), r.get('listing_date')
    if l and l <= TODAY and c and c < TODAY:
        return 'Listed'
    if c and c < TODAY:
        return 'Listing soon'
    if o and o <= TODAY:
        return 'Open'
    if o and days(o, TODAY) <= 7:
        return 'Opens this week'
    return 'Upcoming' if o else r.get('status', 'Upcoming')


def fetch_groww():
    d = json.loads(get(GROWW))['ipoCompanyListingOrderMap']
    out = []
    for bucket, rows in d.items():
        for x in rows:
            if x.get('isSme'):
                continue
            x['_bucket'] = bucket
            out.append(x)
    return out


def fetch_gmp():
    s = get(GMP)
    t = re.search(r'<table.*?</table>', s, re.S)
    if not t:
        raise ValueError('GMP table not found')
    cells = lambda row: [html.unescape(re.sub(r'<.*?>', '', c)).strip() for c in re.findall(r'<t[dh].*?</t[dh]>', row, re.S)]
    rows = [cells(r) for r in re.findall(r'<tr.*?</tr>', t.group(0), re.S)]
    head = [h.lower() for h in rows[0]]
    i_name, i_pct = 0, next(i for i, h in enumerate(head) if '%' in h or 'change' in h)
    i_type = next((i for i, h in enumerate(head) if h == 'type'), None)
    out = []
    for r in rows[1:]:
        if len(r) <= i_pct:
            continue
        if i_type is not None and 'mainboard' not in r[i_type].lower():
            continue
        m = re.search(r'-?\d+(\.\d+)?', r[i_pct].replace(',', ''))
        if m:
            out.append((r[i_name], round(float(m.group(0)), 1)))
    return out


def main():
    ipos = json.loads(IPOS.read_text())
    history = json.loads(HISTORY.read_text())
    before = json.dumps([ipos, history], sort_keys=True)
    notes = []

    # Groww: dates, price, lot, live subscription, listing gains
    try:
        groww = fetch_groww()
    except Exception as e:  # keep last known values
        groww = []
        notes.append(f'groww failed: {e}')

    for g in groww:
        sid = g.get('searchId')
        name = g.get('growwShortName') or sid
        row = next((r for r in ipos if slug(r.get('groww_url')) == sid), None) \
            or next((r for r in ipos if same(r['company'], name)), None)
        bucket = g['_bucket']

        if row is None:
            # A new mainboard issue with dates: add a bare row. Company figures come later, by hand.
            # Only issues still worth a bid: open, pre-apply or announced
            if bucket not in ('ACTIVE', 'PRE_APPLY', 'UPCOMING') or not g.get('biddingStartDate'):
                continue
            row = {
                'company': name, 'sector': '', 'status': 'Upcoming',
                'open_date': None, 'close_date': None, 'listing_date': None,
                'price_band': 'Not set', 'price_hi': None, 'issue_cr': None,
                'fresh_pct': None, 'pe': None, 'gmp_pct': None, 'subscription_x': None,
                'view': 'New issue. Company figures not checked yet',
                'thesis': 'Added automatically from the exchange calendar. The company figures have not been checked yet.',
                'risk': 'Fresh issue, D/E, ROE, margins, anchors and promoter record are still blank. Read the RHP before bidding.',
                'source_url': g.get('documentUrl') or f'https://groww.in/ipo/{sid}',
                'de': None, 'roe': None, 'pat_margin': None, 'loss': None,
                'auto_added': TODAY,
            }
            ipos.append(row)
            notes.append(f'added {name}')

        row['groww_url'] = f'https://groww.in/ipo/{sid}'
        if g.get('biddingStartDate'):
            row['open_date'] = g['biddingStartDate']
        if g.get('biddingEndDate'):
            row['close_date'] = g['biddingEndDate']
        if g.get('listingDate'):
            row['listing_date'] = g['listingDate']
        lo, hi = g.get('minPrice'), g.get('maxPrice')
        if hi:
            row['price_hi'] = hi
            row['price_band'] = f'₹{lo:g}–{hi:g}' if lo and lo != hi else f'₹{hi:g}'
        if g.get('lotSize'):
            row['lot_size'] = g['lotSize']

        sub = g.get('totalSubscriptionRate')
        if sub is not None and bucket == 'ACTIVE':
            sub = round(float(sub), 2)
            row['subscription_x'] = sub
            trend = [t for t in row.get('sub_trend') or [] if t['d'] != TODAY]
            trend.append({'d': TODAY, 'x': sub})
            row['sub_trend'] = sorted(trend, key=lambda t: t['d'])

        if bucket == 'LISTED' and g.get('listingGains') is not None:
            gain = round(float(g['listingGains']), 1)
            row['listing_gain'] = gain
            if not any(same(h['company'], row['company']) for h in history):
                history.append({
                    'company': row['company'], 'listed': row.get('listing_date') or g.get('listingDate'),
                    'sub_x': row.get('subscription_x'), 'qib_x': None,
                    'fresh_pct': row.get('fresh_pct'), 'de': row.get('de'), 'roe': row.get('roe'),
                    'pat_margin': row.get('pat_margin'), 'gain_open': gain, 'gain_close': None,
                })
                notes.append(f'history + {row["company"]} {gain}%')

    # IPO Watch: grey market premium
    try:
        for name, pct in fetch_gmp():
            row = next((r for r in ipos if same(r['company'], name)), None)
            if row and row.get('status') != 'Listed':
                row['gmp_pct'] = pct
    except Exception as e:
        notes.append(f'gmp failed: {e}')

    # Statuses from dates; drop issues that listed a few days ago (they live on in history.json)
    for r in ipos:
        r['status'] = status_for(r)
    ipos[:] = [r for r in ipos if not (r['status'] == 'Listed' and days(TODAY, r['listing_date']) > KEEP_LISTED_DAYS)]
    history.sort(key=lambda h: h.get('listed') or '', reverse=True)

    changed = json.dumps([ipos, history], sort_keys=True) != before
    if changed:
        IPOS.write_text(json.dumps(ipos, ensure_ascii=False, indent=1) + '\n')
        # One listing per line, newest first, as the file has always been kept
        HISTORY.write_text('[\n' + ',\n'.join(' ' + json.dumps(h, ensure_ascii=False, separators=(',', ':')) for h in history) + '\n]\n')
    meta = json.loads(META.read_text()) if META.exists() else {}
    meta['checked_at'] = NOW.isoformat(timespec='minutes')
    if changed or 'updated_at' not in meta:
        meta['updated_at'] = meta['checked_at']
    meta['sources_ok'] = not any('failed' in n for n in notes)
    META.write_text(json.dumps(meta, indent=1) + '\n')
    print('\n'.join(notes) or 'no notes', '| changed' if changed else '| unchanged')
    # Fail loudly only if every source failed, so a broken source shows up in Actions
    return 1 if notes and all('failed' in n for n in notes) and len(notes) == 2 else 0


if __name__ == '__main__':
    sys.exit(main())
