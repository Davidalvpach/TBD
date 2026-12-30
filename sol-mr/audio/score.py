# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""The day the Sun doubles: eight easy minutes -> white light -> a clock that slows down as people disappear -> one
machine and one last light -> silence -> microbes, almost funny -> a warm, open question. 100 BPM."""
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
# picture landmarks: the narrator's words, in seconds
W = json.loads((FILM/"words.js").read_text().split("=", 1)[1].rstrip().rstrip(";"))
def at(w, n=0): return [x[1] for x in W if "".join(c for c in x[0].lower() if c.isalnum()) == w][n]
TEND, Y0, LOS, ES, LLEG, Y, BLANCO, DOB, CUA, PRIM, DIA, LUZ, AHORA, AIRE, SEM, MILL, POLOS, MES, ULT, HASTA, FALLA, UN, HUM, SIG, OCE, MIC, IMP, PERO, NOS, MIL, SI, ASK = (at(*w) for w in [("tendrías",), ("y",), ("los",), ("es",), ("llegar",), ("y", 1), ("blanco",), ("doble", 1), ("cuatro",), ("los", 1), ("día",), ("luz", 1), ("ahora",), ("aire", 1), ("semanas",), ("millones",), ("polos",), ("meses",), ("últimos",), ("hasta",), ("falla",), ("día", 1), ("humano", 1), ("siglos",), ("océano",), ("microbios",), ("imposible",), ("pero",), ("nos",), ("mil",), ("si", 1), ("quién",)])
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
# the hook: full weight on frame one, a pulse while the count falls, then one bell for the one who is left
kick_(0, .6); mus.add(pad_chord(["A2","E3","A3","C4","F4"], TEND+.1, 2600, attack=.005, release=.3), 0, .3); bass.add(bass_note("A2", 1.3, 420), 0, .45)
for i in range(5): kick_(b(TEND+i*(Y0-TEND)/5), .5, i % 2 == 1)
mus.add(pad_chord(["G#3","D4","F4","B4"], Y0-TEND, 1700, attack=.05, release=.2), b(TEND), .16)
mus.add(pad_chord(["A2","E3"], LOS-Y0-.1, 500, attack=.05, release=.4), b(Y0), .19); mus.add(bell("E5", 2.2), b(Y0-.05), .12); mus.add(bell("C5", 2.0), b(Y0+.85), .1)
# eight easy minutes: a stroll in C
k = b(LOS)
for i, c in enumerate(["C", "F", "C", "G"]): 
    if k+i*1.5 < b(ES): chord(c, k+i*1.5, 1.5, pad=.07, key=.15, cut=1600, bs=.32); kick_(k+i*1.5, .4, True)
for i in range(7):
    if k+i*.5 < b(ES): mus.add(pluck([["G4","C5","E5","C5"][i % 4]], .3, 4000), k+i*.5, .09, .3*(-1)**i)
clock(b(ES), b(LLEG), 1); fx.add(riser(1.6), 0, .12, at=BLANCO-1.6)
kick_(b(BLANCO), .65); fx.add(crash(2.0), 0, .08, at=BLANCO); mus.add(pad_chord(["A2","E3","A3","C4","E4"], 1.0, 3000, attack=.01, release=.5), b(BLANCO), .3)
mus.add(pad_chord(["D3","A3","F4"], CUA-DOB, 900, attack=.05, release=.2), b(DOB), .17); kick_(b(CUA), .9); mus.add(pad_chord(["E3","G#3","D4"], PRIM-CUA-.1, 1800, attack=.01, release=.3), b(CUA), .22)
# who falls first: the clock, a layer more each time
clock(b(PRIM), b(DIA)-.4, 3); clock(b(DIA), b(LUZ), 4)
kick_(b(LUZ), .6); mus.add(pad_chord(["A2","E3"], AIRE-LUZ+.6, 420, attack=.02, release=.5), b(LUZ), .2)
clock(b(SEM), b(MILL)-.2, 4); clock(b(MILL), b(POLOS)+.4, 5)
# months: wind and one bell
mus.add(pad_chord(["A2","E3","B3"], ULT-MES, 520, attack=.3, release=.5), b(MES), .19)
for t, n in [(MES, "E5"), (MES+1.0, "C5"), (MES+2.0, "A4")]: mus.add(bell(n, 2), b(t), .12)
# the shelter: a heartbeat
t = ULT
while t < FALLA-.2: kick_(b(t), .42, True); kick_(b(t+.26), .28, True); t += .95 if t < HASTA else .75
for q, (t0, t1, ns) in enumerate([(ULT, ULT+1.8, ["A2","E3","C4"]), (ULT+1.8, HASTA, ["F3","A3","E4"]), (HASTA, FALLA, ["D3","F3","B3"])]): mus.add(pad_chord(ns, t1-t0+.2, 650+150*q, attack=.2, release=.3), b(t0), .15)
mus.add(pad_chord(["G#3","D4","F4","B4"], 1.0, 1900, attack=.01, release=.4), b(FALLA), .2)
# the last light
for t, n in [(UN+.12, "E5"), (UN+.45, "D5"), (UN+1.05, "C5")]: mus.add(bell(n, 2.2), b(t), .15)
mus.add(pad_chord(["A2","C4"], HUM-UN, 420, attack=.2, release=.6), b(UN-.2), .14)
# centuries: hollow, then the small joke
mus.add(pad_chord(["A2","E3","B3"], OCE-SIG+.3, 700, attack=.3, release=.4), b(SIG), .18); mus.add(pad_chord(["F3","C4","E4"], MIC-OCE-.2, 1000, attack=.05, release=.4), b(OCE), .17)
for i in range(8):
    if MIC-.3+i*.3 < IMP-.35: mus.add(pluck([["A4","C5","E5","C5","F4","A4","C5","E5"][i]], .22, 4500), b(MIC-.3+i*.3), .11, .3*(-1)**i); bass.add(bass_note(["A2","F2"][i//4], .16, 500), b(MIC-.3+i*.3), .24 if i % 2 == 0 else 0)
mus.add(pluck(["E5"], .3), b(IMP+.02), .16)
clock(b(PERO), b(NOS)-.2, 2); chord("F", b(NOS), 1.2, pad=.1, key=.15, bs=.35); chord("C", b(MIL), 1.8, pad=.12, key=.18, cut=2000, bs=.4); kick_(b(MIL), .6)
# eight minutes of normal sky
chord("Am", b(SI), 2, pad=.11, key=.2, cut=1100, bs=.25); chord("F", b(SI)+2, 2.4, pad=.11, key=.2, cut=1200, bs=.25)
mus.add(pad_chord(["G3","C4","E4","B4"], 59.4-ASK, 1300, attack=.2, release=.8), b(ASK), .15)
for d, n in [(.0, "E5"), (.8, "G5"), (1.6, "B5"), (2.6, "E5")]: mus.add(bell(n, 2), b(ASK+d), .14)

pump = sidechain(sorted(kicks), drums.x.shape[1], .35, .12)
ir = np.stack([reverb_ir(2.0, .5, seed_=s) for s in (3, 4)]) if reverb_ir().ndim == 1 else reverb_ir(2.0, .5)
wsrc = mus.x*.5 + drums.x*.06 + fx.x*.2; wet = np.stack([signal.fftconvolve(wsrc[c], ir[c])[:wsrc.shape[1]] for c in (0, 1)]); wet *= .35*np.abs(mus.x).max()/(np.abs(wet).max()+1e-9)
bed = drums.x*.8 + bass.x*pump*.75 + mus.x*pump*.9 + fx.x + wet
bed = np.stack([filt(ch, "highpass", 28) for ch in bed])[:, :N]; bed = np.tanh(bed*1.1); bed *= .5/np.abs(bed).max(); f = int(.5*SR); bed[:, -f:] *= np.linspace(1, 0, f)
sf.write(HERE/"music.wav", bed.T, SR, subtype="PCM_24")
P = .6
g = {"bpm": BPM, "period": P, "offset": 0, "beats": [round(P*i, 5) for i in range(100)], "downbeats": [round(P*i, 5) for i in range(0, 100, 4)], "sections": [{"name": n, "beat": round(b(x), 2)} for n, x in (("hook", 0), ("count", TEND), ("alone", Y0), ("white", BLANCO), ("first", PRIM), ("day3", DIA), ("weeks", SEM), ("months", MES), ("last", ULT), ("dark", HUM), ("centuries", SIG), ("ask", SI))], "source": "audio/score.py (synthesized on this grid)", "duration": DUR}
print("ok", bed.shape[1]/SR); (FILM/"beats.json").write_text(json.dumps(g, indent=1))
