# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""An asteroid countdown: a low drone -> a clock that gains a layer at every jump in time -> white light, airburst,
silence -> the real cases -> a clean chord when the ship wins -> an unresolved question. 100 BPM."""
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
ALERT, Y8, HM, Y5, HIT, Y1, W1, EMPTY, M1, BOOM, EXA, ASK = map(b, (3.66, 5.31, 8.9, 12.11, 16.15, 17.65, 25.05, 28.79, 30.13, 33.65, 36.71, 55.33))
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
# drone and a slow rise: it is already on its way
mus.add(pad_chord(["A2", "E3", "A3"], 3.7, 700, attack=.05, release=.2), 0, .24); fx.add(sub_drop(1.4), 0, .4, at=.02)
for d, n in [(0, "A4"), (1.25, "C5"), (2.5, "E5"), (4, "G#5")]: mus.add(bell(n, 1.6), d, .15, .3)
mus.add(pad_chord(["G#3", "D4", "F4"], 1.3, 1500, attack=.03, release=.2), ALERT, .15)
# five steps, each heavier
clock(Y8, HM, 1); clock(b(10.06), Y5, 2); clock(Y5, HIT-1.2, 3)
mus.add(bell("E5", 1.8), HM+.4, .14); fx.add(riser(1.0), 0, .15, at=16.15-1.0)
mus.add(pad_chord(["A2", "E3", "B3"], 1.3, 900, attack=.02, release=.4), HIT, .2)
mus.add(pad_chord(["D3", "F3", "A3"], 1.3, 600, attack=.1, release=.2), Y1, .18); clock(b(19.10), W1, 4); clock(W1, EMPTY, 5)
# empty streets: wind and one bell
mus.add(pad_chord(["A2", "E3"], 1.4, 380, attack=.2, release=.3), EMPTY, .2); mus.add(bell("E5", 2), EMPTY+.5, .14)
# last minute: a heartbeat that quickens, strings opening
for t in (30.13, 30.8, 31.4, 31.95, 32.42, 32.8, 33.1, 33.33): kick_(t/BEAT, .62)
for q, ns in enumerate([["A2","E3","A3"], ["F3","A3","C4"], ["G#3","B3","D4","F4"]]): mus.add(pad_chord(ns, 1.25, 600+500*q, attack=.2, release=.15), M1+q*1.95, .13+.02*q)
fx.add(riser(1.9), 0, .12, at=33.6-1.9)
# airburst: everything, then falling away to nothing
kick_(BOOM, 1.0); fx.add(crash(2.4), 0, .24, at=33.65); mus.add(pad_chord(["A2","E3","A3","C4","E4"], 1.7, 2600, attack=.01, release=1.0), BOOM, .34); bass.add(bass_note("A2", 1.6, 420), BOOM, .5)
for j, n in enumerate(["E5","C5","A4"]): mus.add(bell(n, 2), BOOM+1.6+j*1.0, .12)
mus.add(pluck(["E5"], .3), b(36.75), .18)
# 2025: suspicion, then relief
clock(b(37.87), b(43.3), 4); fx.add(riser(.9), 0, .13, at=44.34-.9)
S = b(44.34)
chord("C", S, 1.4, pad=.12, key=.2, cut=2200, bs=.4); kick_(S, .6)
for j, n in enumerate(["G5","C6","E6"]): mus.add(pluck([n], .3, 5000), S+j*.25, .09, .3*(-1)**j)
clock(b(45.6), b(46.7), 2); D = b(46.80)
for i, (c, L) in enumerate([("F", 1), ("G", 1)]): chord(c, D+i, L, pad=.10, key=.15, cut=1800, bs=.4); kick_(D+i, .7)
# the one nobody sees
mus.add(pad_chord(["D3","F3","G#3"], 2.0, 520, attack=.5, release=.3), b(48.08), .2); fx.add(riser(1.0), 0, .15, at=51.07-1.0)
kick_(b(51.07), .9); mus.add(pad_chord(["D3","A3","F4"], 1.3, 1800, attack=.01, release=.5), b(51.07), .24)
clock(b(52.49), b(53.9), 5); mus.add(pad_chord(["A2","E3"], 1.3, 420, attack=.1, release=.3), b(53.98), .18)
# the question, left open
chord("Am", ASK, 2.6, pad=.13, key=.32, cut=1000, bs=.3); mus.add(pad_chord(["F3","A3","E4","B4"], 2.4, 1200, attack=.2, release=1.0), ASK+2.75, .16)
for d, n in [(.2, "E5"), (1.2, "D5"), (2.75, "C5"), (3.9, "B4")]: mus.add(bell(n, 2), ASK+d, .18)

pump = sidechain(sorted(kicks), drums.x.shape[1], .35, .12)
ir = np.stack([reverb_ir(2.0, .5, seed_=s) for s in (3, 4)]) if reverb_ir().ndim == 1 else reverb_ir(2.0, .5)
wsrc = mus.x*.5 + drums.x*.06 + fx.x*.2; wet = np.stack([signal.fftconvolve(wsrc[c], ir[c])[:wsrc.shape[1]] for c in (0, 1)]); wet *= .35*np.abs(mus.x).max()/(np.abs(wet).max()+1e-9)
bed = drums.x*.8 + bass.x*pump*.75 + mus.x*pump*.9 + fx.x + wet
bed = np.stack([filt(ch, "highpass", 28) for ch in bed])[:, :N]; bed = np.tanh(bed*1.1); bed *= .5/np.abs(bed).max(); f = int(.5*SR); bed[:, -f:] *= np.linspace(1, 0, f)
sf.write(HERE/"music.wav", bed.T, SR, subtype="PCM_24")
P = .6
g = {"bpm": BPM, "period": P, "offset": 0, "beats": [round(P*i, 5) for i in range(100)], "downbeats": [round(P*i, 5) for i in range(0, 100, 4)], "sections": [{"name": n, "beat": round(x, 2)} for n, x in zip("alert y8 shrug y5 hit y1 w1 empty m1 boom exagerado ask".split(), (ALERT, Y8, HM, Y5, HIT, Y1, W1, EMPTY, M1, BOOM, EXA, ASK))], "source": "audio/score.py (synthesized on this grid)", "duration": DUR}
print("ok", bed.shape[1]/SR); (FILM/"beats.json").write_text(json.dumps(g, indent=1))
