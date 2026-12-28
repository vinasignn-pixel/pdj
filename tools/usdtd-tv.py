#!/usr/bin/env python3
"""실제 USDT.D(TradingView CRYPTOCAP:USDT.D)를 받아 11개 TF의 이평·대파동·중파동 값과 봉우리·바닥을 출력한다.
쓰는 법:  pip install -q websocket-client numpy && python3 tools/usdtd-tv.py
환경에 www.tradingview.com, data.tradingview.com 이 허용돼 있어야 한다(2026-12-28 사용자 승인). 실패하면 '미확인'으로 적고 근사값은 근사값이라고 표시한다.
로그인 없는 접속이라 5분봉은 약 7일, 1시간봉은 약 2달, 4시간봉은 약 1년치만 온다. 10분봉은 5분봉을 합친다. 저장소에 시세를 저장하지 않는다."""
import datetime as D, json, os, random, re, string, time
from urllib.parse import urlparse
import numpy as np, websocket

def fetch(sym, res, n):
    px = urlparse(os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy') or '')
    kw = dict(http_proxy_host=px.hostname, http_proxy_port=px.port, proxy_type='http') if px.hostname else {}
    if px.username: kw['http_proxy_auth'] = (px.username, px.password)
    ca = os.path.expanduser('~/.ccr/ca-bundle.crt')
    if os.path.exists(ca): kw['sslopt'] = {'ca_certs': ca}
    ws = websocket.create_connection('wss://data.tradingview.com/socket.io/websocket', origin='https://www.tradingview.com', timeout=25, **kw)
    def send(m, p):
        s = json.dumps({'m': m, 'p': p}, separators=(',', ':')); ws.send(f'~m~{len(s)}~m~{s}')
    cs = 'cs_' + ''.join(random.choices(string.ascii_lowercase, k=12)); bars = {}; t0 = time.time()
    try:
        send('set_auth_token', ['unauthorized_user_token']); send('chart_create_session', [cs, ''])
        send('resolve_symbol', [cs, 's1', '={"symbol":"%s"}' % sym]); send('create_series', [cs, 'p1', 'p1', 's1', res, n, ''])
        while time.time() - t0 < 60:
            for m in re.split(r'~m~\d+~m~', ws.recv()):
                if not m: continue
                if m.startswith('~h~'): ws.send(f'~m~{len(m)}~m~{m}'); continue
                j = json.loads(m)
                if j.get('m') in ('timescale_update', 'du'):
                    for b in (j['p'][1].get('p1') or {}).get('s', []): bars[b['v'][0]] = b['v'][:5]
                elif j.get('m') in ('symbol_error', 'series_error', 'critical_error', 'protocol_error'): raise RuntimeError(j)
                elif j.get('m') == 'series_completed': raise StopIteration
    except StopIteration: pass
    finally: ws.close()
    if not bars: raise RuntimeError('봉을 받지 못함')
    a = np.array([bars[k] for k in sorted(bars)], float); a[:, 0] *= 1000; return a

def resample(x, m):
    ms = m * 60000; off = 4 * 864e5 if m == 10080 else 0
    k = ((x[:, 0] - off) // ms).astype(np.int64); i = np.r_[0, np.nonzero(np.diff(k))[0] + 1]; e = np.r_[i[1:], len(x)]
    return np.c_[k[i] * ms + off, x[i, 1], np.maximum.reduceat(x[:, 2], i), np.minimum.reduceat(x[:, 3], i), x[e - 1, 4]]
def sma(a, n):
    return np.array([a[i - n + 1:i + 1].mean() if i >= n - 1 else np.nan for i in range(len(a))])
def stoch(b, N, m, d):
    f = np.full(len(b), np.nan)
    for i in range(N - 1, len(b)):
        hh, ll = b[i - N + 1:i + 1, 2].max(), b[i - N + 1:i + 1, 3].min(); f[i] = (b[i, 4] - ll) / (hh - ll) * 100 if hh > ll else 50
    k = sma(f, m); return k, sma(k, d)
kst = lambda t: (D.datetime(1970, 1, 1) + D.timedelta(milliseconds=t, hours=9)).strftime('%m-%d %H:%M')
def swings(k, d, b, top, n=3):
    out, i = [], len(k) - 1
    while i > 0 and len(out) < n and not np.isnan(d[i]):
        j = i
        while j > 0 and (k[j - 1] > d[j - 1]) == (k[i] > d[i]) and not np.isnan(d[j - 1]): j -= 1
        if (k[i] > d[i]) == top:
            q = j + int((np.argmax if top else np.argmin)(k[j:i + 1])); v = b[j:i + 1, 2].max() if top else b[j:i + 1, 3].min()
            out.append(f'{k[q]:.1f}({kst(b[q, 0])}, {v:.3f})' + ('*' if i == len(k) - 1 else ''))
        i = j - 1
    return ' ← '.join(out)

if __name__ == '__main__':
    raw = {r: fetch('CRYPTOCAP:USDT.D', r, n) for r, n in (('5', 5000), ('60', 5000), ('240', 5000), ('1D', 3000))}
    now = raw['5'][-1]; print(f'USDT.D {now[4]:.3f} (TradingView, {kst(now[0])} 봉) · * = 아직 진행 중')
    for tf, m, r in (('1W', 10080, '1D'), ('3D', 4320, '1D'), ('2D', 2880, '1D'), ('1D', 1440, '1D'), ('12H', 720, '240'), ('6H', 360, '60'), ('4H', 240, '240'), ('2H', 120, '60'), ('1H', 60, '60'), ('30분', 30, '5'), ('10분', 10, '5')):
        b = resample(raw[r], m); b[-1, 4] = now[4]; c = b[:, 4]
        print(f'\n[{tf}] ' + ' '.join(f'{n}이평 {sma(c, n)[-1]:.3f}' for n in (5, 10, 20, 60, 120, 240)) + f' | 최근 5봉 고 {b[-5:, 2].max():.3f} 저 {b[-5:, 3].min():.3f}')
        for w, p in (('대파동', (20, 10, 10)), ('중파동', (10, 5, 5))):
            k, d = stoch(b, *p); print(f'  {w} {k[-1]:.1f}/{d[-1]:.1f} | 바닥 {swings(k, d, b, False)} | 봉우리 {swings(k, d, b, True)}')
