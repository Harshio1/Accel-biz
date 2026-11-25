"""Lead-propensity score for Accel Biz: how likely is a new lead to become a paying customer?

Usage:  python analysis/propensity.py path/to/smb_leads.csv [--export js/propensity_model.js]

Honest set-up
- Only facts known when the lead arrives are used (profile, size, registration, current
  provider, products asked about). Nothing from later in the funnel: no stage dates, drop
  reason, bundle, follow-up calls or acquisition cost, because those give the answer away.
- Split by time, like real use: April = fit, May = validate (to pick the regularisation),
  then refit on April + May and test ONCE on June, which the model never saw.
- Model: L2-regularised logistic regression, written in plain Python (no packages), so the
  same weights can run in the browser.
- Two models:
    full  = every lead-time field in the CSV (the one to quote on the slide)
    app   = only the fields the app's sample applicants have in data.js (used to show a score
            for K01-K12 in the demo). Reported separately so no number is borrowed.
"""
import csv
import json
import math
import sys
from collections import defaultdict

FULL_CAT = ['lead_source', 'business_type', 'segment', 'city_tier', 'state', 'preferred_language',
            'annual_turnover_band', 'has_gstin', 'has_udyam', 'current_internet', 'current_provider', 'contact_role']
FULL_NUM = ['employee_count', 'num_sites', 'monthly_telecom_spend_inr']
APP_CAT = ['business_type', 'segment', 'city_tier', 'preferred_language', 'has_gstin', 'has_udyam']
APP_NUM = ['employee_count', 'num_sites', 'monthly_telecom_spend_inr']


def y(r): return 1 if r['outcome'] == 'Activated' else 0


def raw_features(r, cats, nums, products):
    f = {'bias': 1.0}
    for c in cats: f[c + '=' + r[c]] = 1.0
    for c in nums: f[c] = math.log1p(float(r[c] or 0))
    if products:
        ps = [p for p in r['products_of_interest'].split(';') if p]
        f['n_products'] = float(len(ps))
        for p in ps: f['prod=' + p] = 1.0
    return f


class Model:
    def __init__(self, cats, nums, products):
        self.cats, self.nums, self.products = cats, nums, products
        self.numk = nums + (['n_products'] if products else [])

    def feats(self, rows, fit_scale=False):
        X = [raw_features(r, self.cats, self.nums, self.products) for r in rows]
        if fit_scale:
            self.mu = {k: sum(x[k] for x in X) / len(X) for k in self.numk}
            self.sd = {k: (sum((x[k] - self.mu[k]) ** 2 for x in X) / len(X)) ** .5 or 1.0 for k in self.numk}
        for x in X:
            for k in self.numk: x[k] = (x[k] - self.mu[k]) / self.sd[k]
        return X

    def fit(self, rows, l2, epochs=400, lr=0.2):
        X = self.feats(rows, fit_scale=True); Y = [y(r) for r in rows]; n = len(X)
        w = defaultdict(float)
        for _ in range(epochs):
            g = defaultdict(float)
            for x, t in zip(X, Y):
                p = sig(sum(w[k] * v for k, v in x.items()))
                for k, v in x.items(): g[k] += (p - t) * v
            for k in set(g) | set(w):
                w[k] -= lr * (g[k] / n + (l2 / n) * w[k] * (k != 'bias'))
        self.w = dict(w)
        return self

    def predict(self, rows):
        return [sig(sum(self.w.get(k, 0.0) * v for k, v in x.items())) for x in self.feats(rows)]


def sig(z): return 1 / (1 + math.exp(-max(-30.0, min(30.0, z))))


def auc(p, t):
    pairs = sorted(zip(p, t)); pos = sum(t); neg = len(t) - pos; s = 0.0; i = 0
    while i < len(pairs):
        j = i
        while j < len(pairs) and pairs[j][0] == pairs[i][0]: j += 1
        s += (i + j + 1) / 2 * sum(tt for _, tt in pairs[i:j]); i = j
    return (s - pos * (pos + 1) / 2) / (pos * neg)


def report(name, model, train, test):
    p = model.predict(test); t = [y(r) for r in test]; base = sum(t) / len(t)
    order = sorted(zip(p, t), key=lambda z: -z[0])
    print(f'\n### {name} model: test on June ({len(test)} leads, {sum(t)} activated, {base:.1%})')
    print(f'AUC {auc(p, t):.3f}')
    print('| Leads ranked by score | Conversion | Lift | Share of all June activations |')
    print('|---|---|---|---|')
    for frac in (0.1, 0.2, 0.3, 0.5):
        top = order[:round(len(order) * frac)]
        rate = sum(tt for _, tt in top) / len(top)
        print(f'| Top {frac:.0%} | {rate:.1%} | {rate / base:.2f}x | {sum(tt for _, tt in top) / sum(t):.0%} |')
    print('Calibration by fifth (predicted vs actual):')
    for i in range(5):
        q = order[i * len(order) // 5:(i + 1) * len(order) // 5]
        print(f'  fifth {i + 1}: predicted {sum(a for a, _ in q) / len(q):.1%}, actual {sum(b for _, b in q) / len(q):.1%}')
    return p, t


def tiers(model, train, test):
    """Routing cut-offs set on the training leads, then measured on June."""
    ptr = sorted(model.predict(train), reverse=True)
    hi = ptr[round(len(ptr) * 0.2) - 1]          # top 20% of training leads
    lo = ptr[round(len(ptr) * 0.6) - 1]          # bottom 40% below this
    p = model.predict(test); t = [y(r) for r in test]
    rows = []
    for name, f in [('High: a person calls first', lambda v: v >= hi),
                    ('Medium: self-serve, person when stuck', lambda v: lo <= v < hi),
                    ('Low: self-serve + referral and resume link', lambda v: v < lo)]:
        idx = [i for i, v in enumerate(p) if f(v)]
        conv = sum(t[i] for i in idx) / max(1, len(idx))
        rows.append((name, len(idx), conv, sum(t[i] for i in idx) / sum(t)))
    print('\nRouting tiers (cut-offs from April-May, measured on June):')
    print('| Tier | June leads | Conversion | Share of June activations |')
    print('|---|---|---|---|')
    for name, n, conv, share in rows: print(f'| {name} | {n} | {conv:.1%} | {share:.0%} |')
    return hi, lo, rows


def pick_l2(make, train):
    apr = [r for r in train if r['created_date'] < '2026-05-01']
    may = [r for r in train if r['created_date'] >= '2026-05-01']
    best = None
    for l2 in (1.0, 10.0, 30.0, 100.0, 300.0, 1000.0):
        m = make().fit(apr, l2)
        a = auc(m.predict(may), [y(r) for r in may])
        print(f'  l2={l2:<5} validation AUC (fit April, score May) {a:.3f}')
        if not best or a > best[1]: best = (l2, a)
    return best[0]


def main():
    args = sys.argv[1:]
    path = args[0] if args and not args[0].startswith('--') else 'smb_leads.csv'
    export = args[args.index('--export') + 1] if '--export' in args else None
    R = list(csv.DictReader(open(path, encoding='utf8')))
    train = [r for r in R if r['created_date'] < '2026-06-01']
    test = [r for r in R if r['created_date'] >= '2026-06-01']
    print(f'Train April-May: {len(train)} leads ({sum(map(y, train))} activated). Test June: {len(test)} leads ({sum(map(y, test))} activated).')

    print('\nBaselines (one field only, rates learned on April-May, scored on June):')
    for c in ['lead_source', 'segment', 'has_gstin', 'city_tier']:
        rate = defaultdict(lambda: [0, 0])
        for r in train: rate[r[c]][0] += y(r); rate[r[c]][1] += 1
        print(f'  {c:12} AUC {auc([rate[r[c]][0] / max(1, rate[r[c]][1]) for r in test], [y(r) for r in test]):.3f}')

    print('\nChoosing regularisation, full model:')
    l2 = pick_l2(lambda: Model(FULL_CAT, FULL_NUM, True), train)
    full = Model(FULL_CAT, FULL_NUM, True).fit(train, l2)
    report(f'Full (l2={l2})', full, train, test)
    tiers(full, train, test)
    print('\nStrongest signals (full model):')
    for k, v in sorted(((k, v) for k, v in full.w.items() if k != 'bias'), key=lambda kv: -abs(kv[1]))[:12]:
        print(f'  {v:+.2f}  {k}')

    print('\nChoosing regularisation, app model:')
    l2a = pick_l2(lambda: Model(APP_CAT, APP_NUM, False), train)
    app = Model(APP_CAT, APP_NUM, False).fit(train, l2a)
    p, t = report(f'App (fields in data.js only, l2={l2a})', app, train, test)
    hi, lo, rows = tiers(app, train, test)

    if export:
        model = {'cats': APP_CAT, 'nums': APP_NUM, 'mu': app.mu, 'sd': app.sd,
                 'w': {k: round(v, 5) for k, v in app.w.items() if abs(v) > 1e-5},
                 'high': round(hi, 5), 'low': round(lo, 5),
                 'test': {'auc': round(auc(p, t), 3), 'trainedOn': 'April-May 2026 leads', 'testedOn': 'June 2026 leads',
                          'tiers': [{'tier': n, 'leads': c, 'conversion': round(cv, 4), 'shareOfActivations': round(s, 3)} for n, c, cv, s in rows]}}
        with open(export, 'w', encoding='utf8') as f:
            f.write('/* Generated by analysis/propensity.py (app model: fields in data.js only). Do not edit by hand. */\n')
            f.write('window.PROPENSITY = ' + json.dumps(model, indent=1) + ';\n')
        print(f'\nWrote {export}')


if __name__ == '__main__':
    main()
