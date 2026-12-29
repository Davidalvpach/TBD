# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""The score follows the story: tired pulse -> the offer blooms -> the clock of the deal -> month 1 groove ->
month 6, almost nothing -> day 365 lifts -> the walk out -> home -> an open chord that loops to the top.
90 BPM, the same grid the picture was cut on. Theme: E5 D5 C5 G4 (bright over C/F, lonely over Am)."""
import json, os, sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal
sys.path.insert(0, str(Path(os.environ["MOTION_REEL_SKILL"]) / "scripts"))
from dsp import *  # noqa

HERE = Path(__file__).resolve().parent; FILM = HERE.parent
DUR, BPM = 56.2, 90; BEAT = 60 / BPM; N = int(SR * DUR); seed(365)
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
REV, PAP, EXIT, M1, M6, D365, WIN, OUT, FRI, HOME, END = map(b, (9.2, 11.22, 15.12, 19.1, 24.14, 29.5, 31.52, 33.9, 40.18, 44.88, 50.3))
# 0-8: the grind, a tired tick
for i, c in enumerate(["Am", "F"]): chord(c, i*4, 4, pad=.10, key=.34, cut=700, bs=.28)
for k in range(0, 7): drums.add(hat(), k+.5, .10, .2); drums.add(clap(True), k, .05, -.2)
kick_(0, .5, True); kick_(4, .5, True)
# 8-16: the offer: arpeggio climbs, the mall lights up
for i, c in enumerate(["F", "C", "Am", "G"]):
    k = 8+i*2+.4*0; chord(c, k, 2, pad=.12+.05*i, cut=700*(1.5**i), bs=.30)
    for j in range(8): mus.add(pluck([C[c][1][[0,1,2,3,2,1,2,3][j]].replace("3","5").replace("4","5") if j % 4 == 3 else C[c][1][[0,1,2,3,2,1,2,3][j]]], .3), k+j*.25, .10+.03*i, .4*(-1)**j)
fx.add(riser(2.2), 0, .16, at=9.22-2.2)
fx.add(crash(2.2), 0, .13, at=9.22)
for j, n in enumerate(["E5", "D5", "C5", "G5"]): mus.add(bell(n), 13.9+j*.5, .20)
# 17-28.6: the deal: clockwork in A minor, tightening
for k in range(17, 28):
    drums.add(hat(), k, .12, .25); drums.add(hat(), k+.5, .08, -.25); mus.add(ks_pluck(hz(["A3","E4","A3","F4"][k%4]), .4, .5, .1), k, .22, -.2)
    if k % 2 == 1: bass.add(bass_note(["A2","A2","F2","E2","A2","E2"][(k-17)//2 % 6], .5, 420), k, .34)
    if k < 26: kick_(k, .42, True)
chord("Dm", 22.7, 3.2, pad=.12, cut=(500, 2200)); fx.add(sub_drop(1.2), 0, .5, at=17.93)
# 28.6-36: month 1: the groove everyone wants
for i, c in enumerate(["C", "G", "Am", "F"]):
    k = 28.65+i*2-.65; k = 28+i*2; k = max(k, 28.65) if i == 0 else k
    chord(c, k, 2, pad=.13, key=.4, cut=2600, bs=.5)
for k in range(29, 36):
    kick_(k, .85); drums.add(hat(True), k+.5, .16)
    if k % 2 == 0: drums.add(clap(), k, .42)
    for q in (.25, .75): drums.add(hat(), k+q, .10, .3)
    bass.add(bass_note(["C3","G2","A2","F2"][min(3,(k-28)//2)], .2, 900), k+.5, .4)
for j, (n, d) in enumerate([("E5",0),("G5",.5),("E5",1),("D5",1.5),("D5",2),("G5",2.5),("D5",3),("C5",3.5),("C5",4),("E5",4.5),("A5",5),("G5",5.5),("A5",6),("G5",6.5)]): mus.add(pluck([n], .3, 4200), 29+d, .26, .15*(-1)**j)
# 36.2-44: month 6: one bell, a low drone, air
mus.add(pad_chord(["A2","E3"], 5.6, 380, attack=.5, release=.8), M6, .16)
air = filt(rng.standard_normal(int(5.4*SR)), "bandpass", [220, 900]); fx.add(air*np.sin(np.pi*np.linspace(0,1,len(air))), M6, .035)
for d, n in [(.8,"E5"),(1.9,"D5"),(3.0,"C5"),(4.6,"G4"),(6.2,"E4")]: mus.add(bell(n, 2.6), M6+d, .22, .3)
# 44.2-51: day 365
fx.add(riser(1.8), 0, .2, at=31.52-1.8)
for k in np.arange(45, 47.2, .5): kick_(float(k), .4+.12*(k-45), True)
fx.add(crash(2.6), WIN, .2)
for i, c in enumerate(["F", "C"]): chord(c, WIN+i*1.8, 1.8, pad=.2, key=.45, cut=4200, bs=.55)
for k in np.arange(48, 50.6, .5):
    if k == int(k): kick_(k, .85)
    else: drums.add(clap(), k, .32)
    drums.add(hat(), k+.25, .12)
for j, n in enumerate(["C5","E5","G5","C6","G5","E6"]): mus.add(pluck([n], .4, 5000), WIN+.1+j*.5, .26); mus.add(bell(n), WIN+.1+j*.5, .10)
# 51-60: outside: the pulse is back but the colour is wrong
for i, c in enumerate(["F", "Am", "Dm", "E"]): chord(c, [51.2, 53.4, 55.8, 58.0][i], 2.4, pad=.15, key=.26, cut=1300, bs=.36)
for k in range(53, 58): kick_(k, .4, True); drums.add(hat(), k+.5, .08)
for d, n in [(0,"E5"),(1,"D5"),(2,"C5"),(3,"D5"),(5,"B4")]: mus.add(bell(n, 2), 53.4+d, .15, -.2)
# 60-67: friends, the one who didn't wait: the theme alone on keys
for i, c in enumerate(["F", "C", "Dm", "Am"]): chord(c, [60.3, 62.3, 64.2, 66.0][i], 2, pad=.09, key=.42, cut=800, bs=.2)
for d, n in [(.3,"E5"),(1,"D5"),(2,"C5"),(3,"G4"),(4.1,"A4"),(5.3,"E4"),(6.1,"C4")]: mus.add(keys([n], 1.4), 60.3+d, .26)
# 67.3-75.4: home: warm, then the taxman's stomp
for i, c in enumerate(["F", "G", "C", "Am"]): chord(c, [67.35, 69.3, 71.3, 73.3][i], 2, pad=.15, key=.36, cut=1500, bs=.4)
for k in range(68, 73): kick_(k, .4, True); drums.add(hat(), k+.5, .08)
for d, n in enumerate(["G2","F#2","F2"]): bass.add(bass_note(n, .3, 1200), 73+d*.5, .55)
# 75.4-end: the question: theme, unresolved, back to the first bar's Am9
chord("F", END, 2.4, pad=.13, key=.4, cut=1100, bs=.3); chord("G", END+2.4, 2.2, pad=.12, key=.3, cut=900, bs=.25)
mus.add(pad_chord(["A3","B3","E4"], 3.0, 900, attack=.3, release=1.2), 80.0, .13)
for d, n in [(.2,"E5"),(1.2,"D5"),(2.2,"C5"),(3.2,"G4"),(4.7,"E5"),(5.2,"D5"),(5.7,"B4")]: mus.add(bell(n, 2), END+d, .2)

pump = sidechain(sorted(kicks), drums.x.shape[1], .35, .12)
ir = np.stack([reverb_ir(2.0, .5, seed_=s) for s in (3, 4)]) if reverb_ir().ndim == 1 else reverb_ir(2.0, .5)
wsrc = mus.x*.5 + drums.x*.06 + fx.x*.2; wet = np.stack([signal.fftconvolve(wsrc[c], ir[c])[:wsrc.shape[1]] for c in (0, 1)]); wet *= .35*np.abs(mus.x).max()/(np.abs(wet).max()+1e-9)
bed = drums.x*.8 + bass.x*pump*.75 + mus.x*pump*.9 + fx.x + wet
bed = np.stack([filt(ch, "highpass", 28) for ch in bed])[:, :N]; bed = np.tanh(bed*1.1); bed *= .5/np.abs(bed).max(); f = int(.5*SR); bed[:, -f:] *= np.linspace(1, 0, f)
sf.write(HERE/"music.wav", bed.T, SR, subtype="PCM_24")
P, O = 0.666691, 0.00073  # the grid the picture is cut on
g = {"bpm": 89.997, "period": P, "offset": O, "beats": [round(O+P*i, 5) for i in range(85)], "downbeats": [round(O+P*i, 5) for i in range(0, 85, 4)], "sections": [{"name": n, "beat": round(x, 2)} for n, x in zip("grind papers exit month1 month6 day365 win outside friends home question".split(), (0, PAP, EXIT, M1, M6, D365, WIN, OUT, FRI, HOME, END))], "source": "audio/score.py (synthesized on this grid)", "duration": DUR}
(FILM/"beats.json").write_text(json.dumps(g, indent=1)); print("ok", bed.shape[1]/SR)
