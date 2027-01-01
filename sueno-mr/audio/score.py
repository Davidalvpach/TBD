# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""A music box that should put you to sleep: it keeps playing, goes drunk, goes sour, and only plays straight when he
finally switches the light off. Comedy band for the bad ideas, warm keys for the true story. 100 BPM."""
import json, os, sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal
sys.path.insert(0, str(Path(os.environ["MOTION_REEL_SKILL"]) / "scripts"))
from dsp import *  # noqa

HERE = Path(__file__).resolve().parent; FILM = HERE.parent
DUR, BPM = 57.1, 100; BEAT = 60 / BPM; N = int(SR * DUR); seed(17)
drums, bass, mus, fx = (Bus(DUR, BPM) for _ in range(4)); kicks = []
b = lambda t: t / BEAT
C = {"C": ("C3", ["G3", "C4", "E4", "B4"]), "F": ("F2", ["F3", "A3", "C4", "E4"]), "G": ("G2", ["G3", "B3", "D4", "A4"]), "Am": ("A2", ["A3", "C4", "E4", "G4"]), "Dm": ("D3", ["F3", "A3", "D4", "E4"]), "E": ("E2", ["E3", "G#3", "B3", "D4"])}
def bell(n, l=1.4):
    t = tvec(int(l * SR)); f = hz(n); return (np.sin(2*np.pi*f*t + 1.4*np.exp(-t/.12)*np.sin(2*np.pi*f*3.01*t))) * np.exp(-t/(l*.3)) * (1-np.exp(-t/.002))
def kick_(k, g=.8, soft=False): drums.add(kick(soft), k, g); kicks.append(k*BEAT)
def pad(ns, t0, t1, cut, g, a=.1, r=.35): mus.add(pad_chord(ns, max(.2, t1-t0), cut, attack=a, release=r), b(t0), g)
W = json.loads((FILM/"words.js").read_text().split("=", 1)[1].rstrip().rstrip(";"))
def at(w, n=0): return [x[1] for x in W if "".join(c for c in x[0].lower() if c.isalnum()) == w][n]
T = dict(como=at("cómo"), h17=at("hora"), pero=at("pero"), copas=at("copas"), h24=at("hora", 1), yno=at("y", 1), nada=at("nada"), d2=at("día"), tu1=at("tu", 1), apaga=at("apaga"), con=at("con"), abi=at("abiertos"), yni=at("y", 2), d3=at("día", 1), las=at("las"), alg=at("alguien"), nom=at("nombre"), ynh=at("y", 3), d4=at("día", 2), mal=at("mal"), yalg=at("y", 4), un=at("un"), agu=at("aguantó"), once=at("once"), ycu=at("y", 5), nm=at("nada", 1), pero2=at("pero", 1), el2=at("él"), fact=at("factura"), hoy=at("hoy"), noac=at("no", 2), es=at("es", 1), pel=at("peligroso"), asi=at("así"), luz=at("luz"), yla=at("y", 6), bue=at("buenas"), ytu=at("y", 7), aq=at("a"), mand=at("mándaselo"), dor=at("dormir"), a3=at("tres", 2))
globals().update(T)
TUNE = ["G4", "E4", "C5", "G4", "A4", "F4", "C5", "A4", "G4", "B4", "D5", "B4", "C5", "E5", "G5", "E5"]
def groove(t0, t1, lvl, prog=("C", "F", "G", "C"), tune=True):
    """the bouncy band; lvl 1..4 adds players"""
    k = np.ceil(b(t0) - .01); k0 = k
    while k < b(t1) - .3:
        i = int(k-k0); r, ns = C[prog[(i//2) % len(prog)]]
        if i % 2 == 0: kick_(k, .4+.08*lvl, lvl < 3)
        elif lvl > 1: drums.add(clap(lvl < 4), k, .12+.05*lvl)
        drums.add(hat(), k+.5, .08+.02*lvl, .25)
        bass.add(bass_note(r, .26, 480+80*lvl), k, .38+.03*lvl); bass.add(bass_note(r, .16, 480+80*lvl), k+.5, .22)
        if lvl > 1: mus.add(ks_pluck(hz(ns[1]), .25, .5, .1), k+.5, .16, .3); mus.add(ks_pluck(hz(ns[2]), .25, .5, .1), k+.5, .16, -.3)
        if tune:
            for j in (0, 1): mus.add(pluck([TUNE[(2*i+j) % 16]], .28, 4200), k+j*.5, .09+.012*lvl, .25*(-1)**j)
        k += 1
LUL = ["E5", "E5", "G5", "E5", "E5", "G5", "E5", "G5", "C6", "B5", "A5", "A5", "G5", "D5", "E5", "F5"]
def box(t0, t1, step=.3, g=.09, tr=0, start=0):
    """the music box lullaby"""
    i = 0; t = t0
    while t < t1 - .1:
        n = LUL[(i+start) % 16]; s = bell(n, 1.1); s = s if not tr else np.interp(np.arange(0, len(s), 2**(tr/12)), np.arange(len(s)), s)
        mus.add(s, b(t), g, .25*(-1)**i); i += 1; t += step
# frame one: the lullaby already running over a nervous pulse; the band jumps in when the lamp wakes up
box(0, dor, .2, .1); pad(["A2", "E3", "G#3", "C4"], 0, dor-.02, 1500, .2, .01, .08)
for i in range(4): kick_(b(i*.36), .55); bass.add(bass_note("A2", .18, 420), b(i*.36), .4)
groove(dor+.06, como-.1, 4, ("C", "F")); box(dor+.06, como-.2, .3, .07)
fx.add(riser(h17-como), 0, .09, at=como-.1); pad(["E2", "B2", "G#3", "D4"], como-.1, h17-.15, 1500, .1, .05, .1)
# hour 17: nothing wrong here
groove(h17-.06, pero-.1, 3); groove(pero, copas-.1, 2, ("F", "G")); pad(["G#3", "D4", "F4"], copas, h24-.2, 1700, .17, .01, .2)
# hour 24: the same band, drunk (the whole bus is bent below)
groove(h24-.06, yno, 3, ("C", "F", "G", "C")); box(h24+.3, yno-.2, .3, .06, -12); groove(yno, nada-.05, 2, ("G",))
pad(["C3", "F#3", "A3"], nada+.1, d2-.15, 700, .13, .02, .2)
# day two: half asleep; the music goes out with the bulb
pad(["F2", "C3", "A3", "E4"], d2, tu1-.1, 700, .17, .15); groove(tu1-.06, apaga+.05, 3, ("C",))
box(apaga+.7, abi+.45, .42, .06, -5); pad(["A2", "E3"], apaga+.7, abi+.4, 300, .12, .3, .1)
groove(yni, d3-.15, 2, ("F", "G"))
# day three: the walls
for q, (t0, t1, ns) in enumerate([(d3, las-.05, ["A2", "D#3", "C4"]), (las, alg-.1, ["G#2", "D3", "F4", "B4"]), (alg, nom, ["A2", "D#3", "F#3"]), (nom, ynh-.1, ["A#2", "E3", "G3", "C#4"])]): pad(ns, t0, t1, 620+190*q, .2, .12, .2)
box(d3+.2, alg-.2, .34, .065, -7, 3); box(alg, ynh-.1, .5, .05, -12, 8); pad(["E2", "B2"], ynh, d4-.15, 260, .13, .1, .2)
# day four: tiptoe
k = 0; t = d4
while t < mal - .15:
    n = ["A3", "C4", "E4", "C4", "D4", "F4", "E4", "G#3"][k % 8]; mus.add(ks_pluck(hz(n), .3, .5, .1), b(t), .2, .25*(-1)**k)
    if k % 2 == 0: bass.add(bass_note(["A2", "E2"][(k//2) % 2], .2, 480), b(t), .4)
    else: drums.add(hat(), b(t), .09, .25)
    k += 1; t += .3
pad(["G#2", "D3", "F4", "B4"], mal-.08, yalg-.15, 1700, .15, .01, .1); kick_(b(mal-.08), .7)
# the true story: close and warm
def story(t0, t1, c, g=.1, cut=800):
    r, ns = C[c]; pad([r]+ns[:3], t0, t1, cut, g, .18, .4); bass.add(bass_note(r, min(1.4, t1-t0), 260), b(t0), .22)
for t0, t1, c in [(yalg, un-.1, "Am"), (un, un+1.6, "C"), (un+1.6, agu-.1, "G"), (agu, once+.3, "Am"), (once+.3, ycu-.1, "E"), (ycu, ycu+1.3, "F"), (ycu+1.3, nm-.1, "C"), (pero2, pero2+1.2, "Dm"), (pero2+1.2, el2-.1, "E"), (el2, fact, "Am"), (fact, hoy-.1, "E")]: story(t0, t1, c)
seq = ["E4", "A4", "C5", "A4", "G4", "C5", "E5", "C5", "D4", "G4", "B4", "G4", "E4", "A4", "C5", "A4"]
for i, n in enumerate(seq): t = yalg + i*(ycu-.3-yalg)/len(seq); mus.add(keys([n], .7), b(t), .12, .2*(-1)**i)
for i in range(6): drums.add(hat(), b(agu+i*.3), .08, .2)
box(ycu+.3, nm-.15, .42, .08); groove(nm, pero2-.2, 2, ("C",), False)
for i, n in enumerate(["F4", "A4", "D5", "A4", "E4", "G#4", "B4", "D5", "C5", "A4", "E4", "B3"]): t = pero2 + i*(hoy-.5-pero2)/12; mus.add(keys([n], .8), b(t), .12, .2*(-1)**i)
# no more record: a firm beat, then an alarm
groove(hoy, noac-.05, 2, ("Am",), False); pad(["A2", "E3", "C4", "E4"], noac, es-.1, 1100, .17, .02)
t = es
while t < asi-.3: kick_(b(t), .55); bass.add(bass_note("A2", .2, 420), b(t), .42); bass.add(bass_note("A#2", .14, 420), b(t+.3), .3); t += .6
# the lullaby, at last in tune
story(asi, luz-.05, "C", .12); box(asi, luz-.1, .3, .07); story(luz+.1, bue-.05, "F", .1, 500); box(luz+.35, bue+.45, .42, .09); story(bue, bue+.45, "C", .12)
pad(["G#3", "D4", "F4", "B4"], bue+.52, ytu-.12, 2000, .22, .005, .05)
# your turn
groove(ytu, mand-.1, 3, ("F", "G")); box(aq, mand-.2, .3, .07)
groove(mand, a3+.1, 2, ("Am", "F"), False); pad(["A2", "E3", "G#3", "C4"], a3+.15, 57.1, 1500, .14, .2, .05); box(a3+.2, 57.0, .2, .1)

# bend the tune when he is drunk or seeing things (a slow, deep wow on the tape)
n_ = np.arange(mus.x.shape[1]); tt = n_/SR; dep = np.zeros_like(tt)
for t0, t1, d in [(h24, d2-.1, .0055), (d3, d4-.1, .0075)]: dep = np.maximum(dep, d*np.clip((tt-t0)/.3, 0, 1)*np.clip((t1-tt)/.2, 0, 1))
for X_ in (mus, bass):
    pos = n_ - SR*dep*(1+np.sin(2*np.pi*.9*tt)); X_.x = np.stack([np.interp(pos, n_, ch) for ch in X_.x])

pump = sidechain(sorted(kicks), drums.x.shape[1], .35, .12)
ir = np.stack([reverb_ir(1.7, .5, seed_=s) for s in (3, 4)]) if reverb_ir().ndim == 1 else reverb_ir(1.7, .5)
wsrc = mus.x*.45 + drums.x*.06 + fx.x*.2; wet = np.stack([signal.fftconvolve(wsrc[c], ir[c])[:wsrc.shape[1]] for c in (0, 1)]); wet *= .28*np.abs(mus.x).max()/(np.abs(wet).max()+1e-9)
bed = drums.x*.8 + bass.x*pump*.75 + mus.x*pump*.9 + fx.x + wet
bed = np.stack([filt(ch, "highpass", 28) for ch in bed])[:, :N]; bed = np.tanh(bed*1.1); bed *= .5/np.abs(bed).max(); f = int(.4*SR); bed[:, -f:] *= np.linspace(1, 0, f)
sf.write(HERE/"music.wav", bed.T, SR, subtype="PCM_24")
P = .6
g = {"bpm": BPM, "period": P, "offset": 0, "beats": [round(P*i, 5) for i in range(95)], "downbeats": [round(P*i, 5) for i in range(0, 95, 4)], "sections": [{"name": n, "beat": round(b(x), 2)} for n, x in (("hook", 0), ("17h", h17), ("24h", h24), ("day2", d2), ("day3", d3), ("day4", d4), ("true", yalg), ("record", hoy), ("sleep", asi), ("ask", ytu))], "source": "audio/score.py (synthesized on this grid)", "duration": DUR}
print("ok", bed.shape[1]/SR); (FILM/"beats.json").write_text(json.dumps(g, indent=1))
