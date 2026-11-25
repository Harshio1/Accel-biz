"""Funnel numbers for the Accel Biz pitch, computed from the case pack's smb_leads.csv.

Usage:  python analysis/funnel.py path/to/smb_leads.csv
Prints every number used in analysis/FUNNEL.md, so each one can be checked live.
Only the standard library is used.
"""
import csv
import statistics as st
import sys
from collections import Counter, defaultdict
from datetime import date

STAGES = ['Lead', 'Contacted', 'Needs assessed', 'Quote accepted', 'KYC complete', 'Activated']
# The five "not now" moments (deck, slide 2), mapped to the dataset's drop reasons.
NOT_NOW = {
    "Couldn't be reached": ['Unreachable after 3 attempts', 'Wrong or invalid number'],
    'No time for a visit': ['Owner had no time for a visit', 'Visit not scheduled by sales'],
    'Slow or confusing quote': ['Quote took too long to arrive', 'Quote too complex to understand'],
    'Paperwork delays': ['Missing GST or Udyam document', 'Found paperwork too long',
                         'Authorised signatory not available', 'Document details did not match'],
    'Install or payment slips': ['Installation delayed beyond 21 days', 'First payment failed'],
}
PRICE = ['Price too high', 'Competitor offered cheaper plan']
# Drops the app removes directly: no visit needed, instant quote, documents checked on the spot.
APP_FIXES = {'No time for a visit': 'Contacted', 'Slow or confusing quote': 'Needs assessed',
             'Paperwork delays': 'Quote accepted'}


def main(path):
    R = list(csv.DictReader(open(path, encoding='utf8')))
    n = len(R)
    act = [r for r in R if r['outcome'] == 'Activated']
    drops = [r for r in R if r['outcome'] == 'Dropped']
    num = lambda k, L: [float(r[k]) for r in L if r[k] not in ('', None)]
    reach = {s: sum(1 for r in R if STAGES.index(r['stage_reached']) >= i) for i, s in enumerate(STAGES)}

    print(f'## Funnel ({n:,} leads, one quarter)')
    for i, s in enumerate(STAGES):
        prev = f'  ({reach[s] / reach[STAGES[i - 1]]:.1%} of previous)' if i else ''
        print(f'  {s:15} {reach[s]:6,}{prev}')
    print(f'  Lead to activated: {len(act) / n:.1%};  contacted to activated: {len(act) / reach["Contacted"]:.1%}')

    print('\n## Why leads drop')
    tot = 0
    for k, v in NOT_NOW.items():
        c = sum(r['drop_reason'] in v for r in drops)
        tot += c
        print(f'  {k:26} {c:5,}  {c / len(drops):.1%}')
    print(f'  Five "not now" moments: {tot:,} of {len(drops):,} drops = {tot / len(drops):.1%}')
    p = sum(r['drop_reason'] in PRICE for r in drops)
    print(f'  Price or cheaper rival: {p:,} = {p / len(drops):.1%}')
    pw = sum(r['drop_reason'] in NOT_NOW['Paperwork delays'] for r in drops)
    print(f'  Lost at paperwork after accepting a quote: {pw} of {reach["Quote accepted"]} = {pw / reach["Quote accepted"]:.1%}')

    print('\n## Time and effort today (activated customers)')
    print(f'  Days lead to activation: {st.mean(num("days_lead_to_activation", act)):.1f};  '
          f'follow-up calls: {st.mean(num("customer_follow_up_calls", act)):.1f}')
    cols = ['created_date', 'contacted_date', 'needs_assessed_date', 'quote_accepted_date', 'kyc_complete_date', 'activated_date']
    d = date.fromisoformat
    for a, b in zip(cols, cols[1:]):
        g = [(d(r[b]) - d(r[a])).days for r in act]
        print(f'  {a[:-5]:>14} -> {b[:-5]:<16} {st.mean(g):.1f} days')
    pre = [(d(r['kyc_complete_date']) - d(r['created_date'])).days for r in act]
    print(f'  Lead to KYC complete (the part the app does in one sitting): {st.mean(pre):.1f} days')

    print('\n## Chase calls vs loyalty (activated customers)')
    for c in range(1, 6):
        L = [r for r in act if int(r['customer_follow_up_calls']) == c]
        if L:
            print(f'  {c} call(s): n={len(L):3}  NPS {st.mean(num("nps_score", L)):.1f}  '
                  f'churn in 6 months {sum(r["churned_within_6_months"] == "Y" for r in L) / len(L):.0%}')

    print('\n## Channels')
    src = defaultdict(lambda: [0, 0, 0.0])
    for r in R:
        s = src[r['lead_source']]
        s[0] += 1; s[1] += r['outcome'] == 'Activated'; s[2] += float(r['acquisition_cost_inr'] or 0)
    for k, (a, b, c) in sorted(src.items(), key=lambda kv: -kv[1][1] / kv[1][0]):
        print(f'  {k:18} conversion {b / a:5.1%}  cost per activation Rs {c / max(b, 1):8,.0f}')
    cost = sum(num('acquisition_cost_inr', R))
    print(f'  Blended: Rs {cost / len(act):,.0f} per activated customer')

    print('\n## Value')
    mv = num('monthly_bundle_value_inr', act)
    print(f'  Monthly bundle: median Rs {st.median(mv):,.0f}, mean Rs {st.mean(mv):,.0f};  '
          f'setup mean Rs {st.mean(num("one_time_setup_inr", act)):,.0f};  contract mean {st.mean(num("contract_months", act)):.1f} months')

    print('\n## What the app can win back (scenarios, at today\'s downstream conversion)')
    full = 0
    for k, stage in APP_FIXES.items():
        c = sum(r['drop_reason'] in NOT_NOW[k] for r in drops)
        nxt = STAGES[STAGES.index(stage) + 1]
        rate = len(act) / reach[nxt]
        full += c * rate
        print(f'  {k:26} {c:4} lost at "{stage}"; {rate:.1%} of leads at "{nxt}" activate -> {c * rate:.0f}')
    print(f'  If all were won back: +{full:.0f} activations per {n:,} leads')
    med12 = st.median(mv) * 12
    for share in (0.25, 1 / 3, 0.5):
        k = full * share
        print(f'  Win back {share:.0%}: +{k:.0f} activations ({(len(act) + k) / len(act) - 1:+.0%}); '
              f'first-year revenue at the median bundle: Rs {k * med12 / 1e7:.2f} crore per quarter of leads')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'smb_leads.csv')
