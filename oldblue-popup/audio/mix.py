# Old Blue: original score (sampled instruments) + paper foley from events.json + narration → audio/mix.wav
# Usage: $LIB/.venv/bin/python audio/mix.py $LIB   (run from the project folder)
import sys, os, json, numpy as np, soundfile as sf
LIB = sys.argv[1]; sys.path.insert(0, LIB)
HERE = os.path.dirname(os.path.abspath(__file__)); PROJ = os.path.dirname(HERE)
from core.audio import sampler as S, pluck as P
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

SR = 48000; DUR = 39.0; N = int(DUR * SR)
rng = np.random.default_rng(7); S.seed(7)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def noise(n): return rng.standard_normal(n)
def pink(n):
    w = np.fft.rfft(noise(n)); f = np.arange(len(w)); f[0] = 1
    return np.fft.irfft(w / np.sqrt(f), n) * 20
def norm(x, p=1.0): return x / (np.abs(x).max() + 1e-9) * p
def st(x, pan=0.0):
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    return np.stack([x * l * 1.414, x * r * 1.414], 1)
def tt(d): return np.arange(int(d * SR)) / SR
def ex(t, a, r): return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / max(r, 1e-4))
def sweep(f0, f1, t): d = t[-1] if len(t) else 1; f = f0 + (f1 - f0) * (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def put(buf, t, x):
    if x.ndim == 1: x = st(x)
    i = int(t * SR); j = min(len(buf), i + len(x))
    if j > i and i >= 0: buf[i:j] += x[:j - i]
IRn = int(1.4 * SR); IR = np.stack([noise(IRn), noise(IRn)], 1) * np.exp(-np.arange(IRn) / SR * 4.5)[:, None]
IR = np.stack([lp(IR[:, 0], 6000), lp(IR[:, 1], 6000)], 1); IR /= np.sqrt((IR ** 2).sum(0))
def verb(x2, wet=.25):
    if x2.ndim == 1: x2 = st(x2)
    y = np.stack([fftconvolve(x2[:, 0], IR[:, 0])[:len(x2)], fftconvolve(x2[:, 1], IR[:, 1])[:len(x2)]], 1)
    return x2 * (1 - wet) + y * wet

# ---------------- Score (80 bpm, 0.75 s/beat) ----------------
B = .75
mus = np.zeros((N, 2))
EVS = []                                   # sampled notes: (t, inst, pitch, dur, vel, pan[, gain])
def mb(t, pitch, dur, vel=.7, pan=0., g=1.):   # music box (modelled)
    put(mus, t, st(P.pluck('music_box', pitch, dur + 1.5, vel=vel), pan) * g)
# A: D minor, music box + pizzicato cellos (bars at 0, 3, 6, 9)
A_MEL = [[('A5', 0, 1), ('F5', 1, 1), ('D5', 2, 1), ('E5', 3, .5), ('F5', 3.5, .5)],
         [('F5', 0, 1.5), ('D5', 1.5, .5), ('Bb4', 2, 2)],
         [('G5', 0, 1), ('Bb5', 1, 1), ('A5', 2, 1), ('G5', 3, 1)],
         [('E5', 0, 1.5), ('C#5', 1.5, .5), ('A4', 2, 2)]]
A_BASS = [('D3', 'A3'), ('Bb2', 'F3'), ('G2', 'D3'), ('A2', 'E3')]
for b in range(4):
    t0 = b * 4 * B
    for p, o, d in A_MEL[b]: mb(t0 + o * B, p, d * B, .62)
    r, f = A_BASS[b]
    EVS += [(t0, 'cellos_pizz', r, 1.2, .55, -.2), (t0 + 2 * B, 'cellos_pizz', f, 1.2, .45, -.2)]
    for k in range(4): mb(t0 + k * B + B / 2, ['D4', 'F4', 'A4', 'F4'][k] if b != 3 else ['C#4', 'E4', 'A4', 'E4'][k], .4, .3, .35)
# A': the music box alone, thinner, ending on "último"
for t, p, d in [(12.0, 'D5', 1.5), (13.5, 'F5', 1.0), (14.25, 'E5', .6), (14.85, 'D5', 2.5)]: mb(t, p, d, .55, .1)
for t, p in [(12.0, 'D4'), (13.5, 'Bb3'), (14.85, 'A3')]: mb(t, p, 1.5, .3, -.2)
# B: from "Entonces" (16.65), bars of 3 s: F | C | Dm | Bb→A ; pizz ostinato in 8ths, 16ths on "una y otra vez"
B0 = 16.65
B_CH = [['F4', 'A4', 'C5', 'A4'], ['E4', 'G4', 'C5', 'G4'], ['D4', 'F4', 'A4', 'F4'], ['D4', 'F4', 'Bb4', 'F4']]
B_ROOT = ['F2', 'C3', 'D3', 'Bb2']
for b in range(4):
    t0 = B0 + b * 4 * B
    EVS += [(t0, 'contrabass_pizz', B_ROOT[b], 1.4, .6, 0), (t0 + 2 * B, 'contrabass_pizz', B_ROOT[b], 1.0, .45, 0)]
    for k in range(8):
        tt_ = t0 + k * B / 2
        if tt_ >= 26.95: break
        EVS.append((tt_, 'violins_pizz', B_CH[b][k % 4], .4, .5 + .1 * (k % 2 == 0), .3))
# counter-line on clarinet staccato
for t, p in [(B0 + 1 * B, 'A4'), (B0 + 1.5 * B, 'C5'), (B0 + 3 * B, 'F5'), (B0 + 5 * B, 'G4'), (B0 + 5.5 * B, 'C5'), (B0 + 7 * B, 'E5'),
             (B0 + 9 * B, 'F4'), (B0 + 9.5 * B, 'A4'), (B0 + 11 * B, 'D5'), (B0 + 13 * B, 'F4'), (B0 + 13.5 * B, 'Bb4')]:
    EVS.append((t, 'clarinet_stac', p, .3, .55, -.3))
# acceleration: 16ths from 26.95 to 28.5 (Bb → A)
k = 0; t = 26.95
while t < 28.45:
    ch = ['D4', 'F4', 'Bb4', 'D5'] if t < 27.7 else ['C#4', 'E4', 'A4', 'C#5']
    EVS.append((t, 'violins_pizz', ch[k % 4], .25, .55 + .15 * (k % 4 == 0), .3)); k += 1; t += B / 4 * (1 - .12 * (t - 26.95) / 1.5)
EVS += [(26.95, 'contrabass_pizz', 'Bb2', 1, .6, 0), (27.7, 'contrabass_pizz', 'A2', 1, .65, 0)]
# silence 28.55–30.0 (only a soft decaying A from the last pizz)
# C: D major from "Funcionó" (30.1): D | A | D (ringing)
C0 = 30.1
C_CH = [['D4', 'F#4', 'A4', 'D5'], ['C#4', 'E4', 'A4', 'C#5'], ['D4', 'F#4', 'A4', 'D5']]
C_ROOT = ['D2', 'A2', 'D2']
for b in range(3):
    t0 = C0 + b * 4 * B
    if b < 2:
        for kk in range(4): EVS.append(dict(t=t0 + kk * B, inst='ukulele', pitch=C_CH[b][kk % 4], dur=.6, vel=.45, pan=-.35))
        for kk in range(4): EVS.append(dict(t=t0 + kk * B + .03, inst='ukulele', pitch=C_CH[b][(kk + 2) % 4], dur=.6, vel=.4, pan=-.35))
    EVS += [(t0, 'contrabass_pizz', C_ROOT[b], 1.4, .6, 0), (t0 + 2 * B, 'contrabass_pizz', C_ROOT[b], 1.0, .45, 0)]
    EVS.append(dict(t=t0, inst='clarinet', pitch=['F#4', 'E4', 'F#4'][b], dur=4 * B if b < 2 else 5.5, vel=.42, pan=.25, attack=.25))
C_MEL = [('A5', 0, 1), ('F#5', 1, .5), ('A5', 1.5, .5), ('D6', 2, 2), ('C#6', 4, 1), ('B5', 5, .5), ('A5', 5.5, .5), ('E5', 6, 2)]
for p, o, d in C_MEL: EVS.append(dict(t=C0 + o * B, inst='glockenspiel', pitch=p, dur=d * B + .6, vel=.55, pan=.2))
for i, p in enumerate(['D5', 'F#5', 'A5', 'D6']): EVS.append(dict(t=C0 + 8 * B + i * .07, inst='glockenspiel', pitch=p, dur=4.5, vel=.55, pan=.2, release=2.5))
mus += S.render(EVS, dur=DUR, master=False)[:N]
mus = S.room(mus, size=.45, mix=.2)

# ---------------- Foley (from the picture's events) ----------------
sfx = np.zeros((N, 2))
def bell(f, d=.6, g=1.):
    t = tt(d); x = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (4 + k * 3)) / k ** 1.6 for k in (1, 2, 3, 4.2)); return x * ex(t, .002, d) * g
def tap(g=1., f=900):
    t = tt(.12); return (bp(noise(len(t)), f * .6, f * 2.2) * ex(t, .001, .018) + np.sin(2 * np.pi * f * .35 * t) * ex(t, .001, .03) * .6) * g
def crinkle(d, g=1., dens=180, lo=1800, hi=9000):
    n = int(d * SR); x = np.zeros(n)
    for _ in range(int(dens * d)):
        i = rng.integers(0, max(1, n - 400)); L = rng.integers(40, 300); seg = noise(L) * np.exp(-np.arange(L) / (L / 4)) * rng.uniform(.3, 1); x[i:i + L] += seg[:len(x[i:i + L])]
    return bp(x, lo, hi) * g
def swish(d, g=1., f0=500, f1=3500):
    t = tt(d); n = len(t); x = noise(n); y = np.zeros(n); K = 8
    for k in range(K): a, b = k * n // K, (k + 1) * n // K; fc = f0 + (f1 - f0) * (k + .5) / K; y[a:b] = bp(x, fc * .6, min(fc * 1.6, 20000))[a:b]
    return y * np.sin(np.pi * t / t[-1]) ** 1.5 * g
def popx(g=1., f=700):
    t = tt(.16); return (sweep(f, f * .45, t) * ex(t, .001, .04) + bp(noise(len(t)), 1200, 5000) * ex(t, .004, .025) * .5) * g
def boing(f0, f1, d, g):
    t = tt(d); f = f0 + (f1 - f0) * (1 - np.exp(-t * 14)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * ex(t, .005, d * .45) * g
def cat(*xs):
    n = max(len(x) for x in xs); return sum(np.pad(x, (0, n - len(x))) for x in xs)
C5 = 523.25
ev = json.load(open(os.path.join(PROJ, 'events.json')))['ev']
for e in ev:
    t, ty = e['t'], e['type']
    if ty == 'page': d = e['d']; put(sfx, t, verb(st(swish(d, .5, 400, 2600) + crinkle(d, .16, 60) * np.sin(np.pi * tt(d) / d)), .25))
    elif ty == 'thump': q = tt(.8); put(sfx, t, verb(norm(np.sin(2 * np.pi * 70 * q) * ex(q, .003, .12) + lp(noise(len(q)), 600) * ex(q, .002, .05) * .5, .5), .2))
    elif ty == 'creak':
        d = 1.2; q = tt(d); rate = 25 + 60 * q / d; clk = (np.sin(2 * np.pi * np.cumsum(rate) / SR) > .97).astype(float)
        put(sfx, t, verb(norm(bp(clk + noise(len(q)) * .05, 250, 900, 3) * np.sin(np.pi * q / d) ** .6, .3), .3))
    elif ty == 'whoosh': x = swish(.7, .35, 300, 2000); put(sfx, t, np.stack([x * np.linspace(1.3, .3, len(x)), x * np.linspace(.3, 1.3, len(x))], 1))
    elif ty == 'pop': put(sfx, t + rng.uniform(-.02, .02), st(cat(popx(rng.uniform(.08, .13), rng.uniform(500, 1100)), crinkle(.12, .07)), rng.uniform(-.5, .5)))
    elif ty == 'flap': q = tt(.1); put(sfx, t, st(cat(crinkle(.1, .35, 500, 1500, 9000) * ex(q, .002, .03), tap(.12, 1400)), -.3))
    elif ty == 'hop': put(sfx, t, verb(cat(boing(600, 1300, .15, .08), tap(.15, 1200)), .1))
    elif ty == 'swing': put(sfx, t, verb(st(tap(.25, 500)), .2)); put(sfx, t + .05, st(crinkle(.4, .12, 100) * np.exp(-tt(.4) * 6)))
    elif ty == 'glint': put(sfx, t, verb(st(cat(bell(C5 * 4, .9, .12), bell(C5 * 6, .7, .07))), .45))
    elif ty == 'ding': put(sfx, t, verb(st(cat(bell(C5 * 3, 1.2, .16), bell(C5 * 4.5, 1.0, .08))), .4))
    elif ty == 'tink': put(sfx, t, verb(st(bell(C5 * 4, .5, .08), .2), .35))
    elif ty == 'tok': put(sfx, t, st(cat(tap(.3, 650), bell(C5 * 2, .25, .05)), .3))
    elif ty == 'card': put(sfx, t, st(crinkle(.07, .05, 400, 2500, 9000) * ex(tt(.07), .001, .02), rng.uniform(-.6, .6)))

# ---------------- Ambience ----------------
amb = np.zeros((N, 2))
def bed(t0, t1, x2, fi=1.2, fo=1.2):
    n = len(x2); e = np.ones(n); a = int(fi * SR); b = int(fo * SR); e[:a] = np.linspace(0, 1, a); e[-b:] = np.minimum(e[-b:], np.linspace(1, 0, b)); put(amb, t0, x2 * e[:, None])
room = np.stack([lp(pink(N), 400), lp(pink(N), 400)], 1) * .004; amb += room
def sea(d):
    q = tt(d); sw = .55 + .45 * np.sin(2 * np.pi * q / 6.5) ** 2
    return np.stack([bp(pink(len(q)), 200, 2500) * sw, bp(pink(len(q)), 200, 2500) * np.roll(sw, SR)], 1) * .006
bed(0, 16.2, sea(16.2)); bed(29.8, DUR, sea(DUR - 29.8))
def forest(d):
    x = np.stack([bp(pink(int(d * SR)), 800, 5000), bp(pink(int(d * SR)), 800, 5000)], 1) * .0015
    for k in range(int(d * 1.2)):
        tq = rng.uniform(0, d - .5); f = rng.uniform(2800, 4200); q = tt(.12); c = sweep(f, f * 1.3, q) * ex(q, .005, .03) * .02
        i = int(tq * SR); x[i:i + len(c)] += st(c, rng.uniform(-.8, .8))
    return x
bed(16.6, 28.6, forest(12.0))
# chirps on the crowded island
for k in range(26):
    tq = 30.4 + rng.uniform(0, 8); f = rng.uniform(3000, 4500); q = tt(.1); put(amb, tq, st(sweep(f, f * 1.25, q) * ex(q, .004, .03) * .02, rng.uniform(-.8, .8)))

# ---------------- Narration + mix ----------------
vo, vsr = sf.read(os.path.join(HERE, 'vo.wav'), dtype='float32')
if vo.ndim > 1: vo = vo.mean(1)
if vsr != SR: vo = resample_poly(vo, SR, vsr)
vo = vo[:N]; vo = np.pad(vo, (0, N - len(vo)))
def rms_db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
active = np.abs(vo) > 1e-3
vo *= 10 ** ((-20 - rms_db(vo[active])) / 20)
# duck the music under the voice (smoothed envelope)
envv = np.convolve(np.abs(vo), np.ones(int(.05 * SR)) / int(.05 * SR), 'same')
duck = 1 - .45 * np.clip(envv / (envv.max() * .25), 0, 1)
duck = np.convolve(duck, np.ones(int(.2 * SR)) / int(.2 * SR), 'same')
mus *= 10 ** ((-30.5 - rms_db(mus)) / 20)
mix = mus * duck[:, None] + sfx * .9 + amb + st(vo, 0) * .707
# end fade with the picture
fo = int(.9 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
pk = np.abs(mix).max(); mix = mix / pk * .89 if pk > .89 else mix
sf.write(os.path.join(HERE, 'mix.wav'), mix.astype(np.float32), SR)
sf.write(os.path.join(HERE, 'music.wav'), (mus * duck[:, None]).astype(np.float32), SR)
print('mix ok', mix.shape, 'peak', np.abs(mix).max().round(3), 'voice rms', round(rms_db(vo[active]), 1), 'music rms', round(rms_db(mus), 1))
print(S.credits(sorted({(e[1] if isinstance(e, tuple) else e['inst']) for e in EVS})))
