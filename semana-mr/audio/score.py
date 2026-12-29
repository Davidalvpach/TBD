# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""A week without internet: the hum of the network dies -> a clock that gains a layer every day ->
2024 hits hardest -> the net was alive -> day 7 opens into C major -> an unresolved chord. 100 BPM."""
import json, os, sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal
sys.path.insert(0, str(Path(os.environ["MOTION_REEL_SKILL"]) / "scripts"))
from dsp import *  # noqa

HERE = Path(__file__).resolve().parent; FILM = HERE.parent
DUR, BPM = 59.6, 100; BEAT = 60 / BPM; N = int(SR * DUR); seed(7)
drums, bass, mus, fx = (Bus(DUR, BPM) for _ in range(4)); kicks = []
b = lambda t: t / BEAT
C = {"Am": ("A2", ["A3", "C4", "E4", "G4"]), "F": ("F2", ["F3", "A3", "C4", "E4"]), "C": ("C3", ["G3", "C4", "E4", "B4"]), "G": ("G2", ["G3", "B3", "D4", "A4"]), "Dm": ("D3", ["F3", "A3", "D4", "E4"]), "E": ("E2", ["E3", "G#3", "B3", "D4"])}
def bell(n, l=1.4):
    t = tvec(int(l * SR)); f = hz(n); return (np.sin(2*np.pi*f*t + 1.4*np.exp(-t/.12)*np.sin(2*np.pi*f*3.01*t))) * np.exp(-t/(l*.3)) * (1-np.exp(-t/.002))
def kick_(k, g=.8, soft=False): drums.add(kick(soft), k, g); kicks.append(k*BEAT)
def chord(c, k, L, pad=.0, key=.0, cut=1400, bs=.0):
    r, ns = C[c]
    if pad: mus.add(pad_chord(ns, L*BEAT+.25, cut, attack=.18, release=.4), k, pad)
    if key: mus.add(keys(ns, min(L, 4)*BEAT+.6), k, key)
    if bs: bass.add(bass_note(r, min(L, 2)*BEAT*.9, 500), k, bs)
# picture landmarks, in beats
OFF, D1, D2, D3, D4, D5, D6, EXA, Y24, ALIVE, D7, MSG, MOM, ASK = map(b, (.75, 4.04, 10.32, 18.54, 23.48, 29.08, 33.94, 40.53, 41.57, 48.3, 51.14, 53.08, 55.72, 56.61))
def clock(k0, k1, lvl):
    """tick, bass pulse and strings; lvl 1..6 adds a layer each day"""
    prog = ["Am", "F", "Dm", "E"]
    k = np.ceil(k0)
    while k < k1 - .3:
        i = int(k - np.ceil(k0)); c = prog[(i//2) % 4]; r, ns = C[c]
        drums.add(hat(), k, .12, .25)
        if lvl > 1: drums.add(hat(), k+.5, .07+.01*lvl, -.25)
        if lvl > 3: drums.add(hat(), k+.25, .06, .4); drums.add(hat(), k+.75, .06, -.4)
        kick_(k, min(.8, .38+.07*lvl), lvl < 4)
        if lvl > 2 and i % 2 == 1: drums.add(clap(lvl < 5), k, .10+.04*lvl)
        bass.add(bass_note(r, .22, 380+90*lvl), k, .34+.02*lvl); bass.add(bass_note(r, .18, 380+90*lvl), k+.5, .24+.02*lvl)
        mus.add(ks_pluck(hz([ns[0], ns[2], ns[1], ns[3]][i % 4]), .35, .5, .1), k+.5, .16+.015*lvl, .3*(-1)**i)
        if i % 2 == 0 and k + 1 < k1: mus.add(pad_chord(ns, min(2, k1-k)*BEAT+.2, 500+260*lvl, attack=.12, release=.3), k, .07+.013*lvl)
        k += 1
# the network hums, then dies
mus.add(pad_chord(["C4", "E4", "G4", "D5"], .85, 3200, attack=.05, release=.12), 0, .22)
for j in range(5): mus.add(pluck([["C5","G5","E5","D5","G5"][j]], .2, 5000), j*.25, .16, .4*(-1)**j)
fx.add(sub_drop(1.6), 0, .5, at=.78); mus.add(pad_chord(["A2", "E3"], 3.0, 360, attack=.6, release=.6), 1.8, .2)
for d, n in [(4.0, "E5"), (5.2, "C5")]: mus.add(bell(n, 2), d, .16, .3)
# six days, each heavier; a breath before each new one
for i, (x, y) in enumerate([(D1, D2), (D2, D3), (D3, D4), (D4, D5), (D5, D6), (D6, EXA)]): clock(x, y, i+1)
for i, x in enumerate((D2, D3, D4, D5, D6)): fx.add(riser(.8), 0, .07+.015*i, at=x*BEAT-.8)
for x, ns in [(D3, ["E5","D5"]), (D4, ["C5","B4"]), (D5, ["E5","C5"]), (D6, ["A4","G#4"])]:
    for j, n in enumerate(ns): mus.add(bell(n, 1.8), x+.5+j*1.5, .14, .25)
# "exagerado?": a stop, then the real one at full weight
mus.add(pluck(["E5"], .3), EXA+.2, .2)
clock(Y24+2.3, ALIVE, 6); mus.add(pad_chord(["A2","E3","A3"], 1.5, 700, attack=.1, release=.2), Y24, .2); fx.add(riser(1.3), 0, .2, at=43.24-1.3); fx.add(crash(1.8), 0, .16, at=43.26)
# the planet, lit
chord("F", ALIVE, 2.3, pad=.16, key=.3, cut=2200, bs=.3); chord("G", ALIVE+2.4, 2.2, pad=.15, key=.3, cut=2800, bs=.3)
for j in range(16): mus.add(pluck([["F5","A5","C6","E5"][j%4] if j < 8 else ["G5","B5","D6","A5"][j%4]], .25, 5000), ALIVE+j*.25, .10, .5*(-1)**j)
# day 7
mus.add(pad_chord(["A3","E4"], .8, 600, attack=.1, release=.2), D7, .14); fx.add(riser(1.0), 0, .16, at=52.41-1.0)
S7 = b(52.41)
for i, (c, L) in enumerate([("C", 2), ("G", 2), ("F", 1.6)]): chord(c, S7+[0, 2, 4][i], L, pad=.2, key=.42, cut=3600, bs=.5)
for k in np.arange(np.ceil(S7), MOM-.4, 1): kick_(float(k), .7); drums.add(hat(True), k+.5, .13); drums.add(clap(), k, .22*(int(k) % 2))
for j, n in enumerate(["G5","C6","E6","D6","C6","G5","A5"]): mus.add(pluck([n], .35, 5000), S7+.2+j*.5, .2, .2*(-1)**j)
for d, n in [(0, "E5"), (.8, "G5"), (1.4, "E5")]: mus.add(keys([n], 1.4), MOM+d, .26)
# the question, left open
chord("Am", ASK, 2.4, pad=.13, key=.34, cut=1000, bs=.3); mus.add(pad_chord(["F3","A3","E4","B4"], 1.9, 1100, attack=.2, release=.8), ASK+2.3, .15)
for d, n in [(.2, "E5"), (1.2, "D5"), (2.2, "C5"), (3.4, "B4")]: mus.add(bell(n, 2), ASK+d, .18)

pump = sidechain(sorted(kicks), drums.x.shape[1], .35, .12)
ir = np.stack([reverb_ir(2.0, .5, seed_=s) for s in (3, 4)]) if reverb_ir().ndim == 1 else reverb_ir(2.0, .5)
wsrc = mus.x*.5 + drums.x*.06 + fx.x*.2; wet = np.stack([signal.fftconvolve(wsrc[c], ir[c])[:wsrc.shape[1]] for c in (0, 1)]); wet *= .35*np.abs(mus.x).max()/(np.abs(wet).max()+1e-9)
bed = drums.x*.8 + bass.x*pump*.75 + mus.x*pump*.9 + fx.x + wet
bed = np.stack([filt(ch, "highpass", 28) for ch in bed])[:, :N]; bed = np.tanh(bed*1.1); bed *= .5/np.abs(bed).max(); f = int(.5*SR); bed[:, -f:] *= np.linspace(1, 0, f)
sf.write(HERE/"music.wav", bed.T, SR, subtype="PCM_24")
P = .6
g = {"bpm": BPM, "period": P, "offset": 0, "beats": [round(P*i, 5) for i in range(100)], "downbeats": [round(P*i, 5) for i in range(0, 100, 4)], "sections": [{"name": n, "beat": round(x, 2)} for n, x in zip("d1 d2 d3 d4 d5 d6 exagerado 2024 alive d7 mom ask".split(), (D1, D2, D3, D4, D5, D6, EXA, Y24, ALIVE, D7, MOM, ASK))], "source": "audio/score.py (synthesized on this grid)", "duration": DUR}
print("ok", bed.shape[1]/SR); (HERE/"grid.json").write_text(json.dumps(g, indent=1))
