# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""Falling music: a runaway ostinato that loses its breath, wakes up, floats, and sprints for the trees. Two quiet true
stories in the middle (a low night march, a warm waltz-like rocking), then the sprint and a question. 100 BPM."""
import json, os, sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal
sys.path.insert(0, str(Path(os.environ["MOTION_REEL_SKILL"]) / "scripts"))
from dsp import *  # noqa

HERE = Path(__file__).resolve().parent; FILM = HERE.parent
DUR, BPM = 59.3, 100; BEAT = 60 / BPM; N = int(SR * DUR); seed(23)
drums, bass, mus, fx = (Bus(DUR, BPM) for _ in range(4)); kicks = []
b = lambda t: t / BEAT
C = {"Dm": ("D2", ["D3", "F3", "A3", "D4"]), "Bb": ("A#1", ["D3", "F3", "A#3", "D4"]), "F": ("F2", ["C3", "F3", "A3", "C4"]), "C": ("C2", ["C3", "E3", "G3", "C4"]), "Gm": ("G2", ["D3", "G3", "A#3", "D4"]), "A": ("A1", ["C#3", "E3", "A3", "C#4"]), "Am": ("A2", ["C3", "E3", "A3", "C4"])}
def bell(n, l=1.4):
    t = tvec(int(l * SR)); f = hz(n); return (np.sin(2*np.pi*f*t + 1.4*np.exp(-t/.12)*np.sin(2*np.pi*f*3.01*t))) * np.exp(-t/(l*.3)) * (1-np.exp(-t/.002))
def kick_(t, g=.8, soft=False): drums.add(kick(soft), b(t), g); kicks.append(t)
def pad(ns, t0, t1, cut, g, a=.1, r=.35): mus.add(pad_chord(ns, max(.2, t1-t0), cut, attack=a, release=r), b(t0), g)
W = json.loads((FILM/"words.js").read_text().split("=", 1)[1].rstrip().rstrip(";"))
def at(w, n=0): return [x[1] for x in W if "".join(c for c in x[0].lower() if c.isalnum()) == w][n]
y_, para, te, aqui, en1, des, pero, desp, buena, el, mala, ahi, caes, mala2, noal, cam, unp, suerte, pin, ese = at("y"), at("paracaídas"), at("te"), at("aquí"), at("en", 1), at("desmayas"), at("pero"), at("despiertas"), at("la"), at("el"), at("la", 1), at("ahí"), at("caes"), at("mala", 1), at("no", 3), at("camino"), at("un", 2), at("suerte"), at("pinos"), at("ése")
e44, salto, su, cayo, sobre, nieve, term, e72, una, dentro, est, viv, mas, pero2, nico, apu, pin3, logra, ytu, agua2, mand, volar = at("en", 3), at("saltó"), at("su", 1), at("cayó"), at("sobre"), at("nieve", 1), at("terminó"), at("1972"), at("una", 1), at("dentro"), at("estuvo"), at("vivió"), at("más", 2), at("pero", 1), at("nico"), at("apunta"), at("pinos", 2), at("logra"), at("tú"), at("agua", 1), at("mándaselo"), at("volar")
def run(t0, t1, lvl, prog=("Dm", "Bb", "F", "C"), bars=2.4, cut=3600):
    """the falling figure: sixteenth plucks tumbling down the chord over a galloping bass"""
    t = t0; i = 0
    while t < t1 - .08:
        r, ns = C[prog[int((t-t0)/bars) % len(prog)]]; s = i % 8
        up = [n[:-1]+str(int(n[-1])+1) for n in ns]; seq = [up[3], up[2], up[1], up[0], up[2], up[1], up[0], ns[3]]
        mus.add(pluck([seq[s]], .24, cut), b(t), .075+.012*lvl, .35*np.cos(i*.8))
        if s in (0, 3, 6): bass.add(bass_note(r, .2, 420+70*lvl), b(t), .36+.03*lvl)
        if lvl > 1 and s % 4 == 0: kick_(t, .42+.08*lvl, lvl < 3)
        if lvl > 2 and s == 4: drums.add(clap(False), b(t), .2)
        if lvl > 1: drums.add(hat(), b(t), .05+.02*(s % 2), .3*(-1)**i)
        t += .15; i += 1
def bounce(t0, t1, prog, lvl=2, tune=("A4", "D5", "F5", "D5", "A4", "C5", "F5", "E5")):
    t = t0; i = 0
    while t < t1 - .15:
        r, ns = C[prog[(i//4) % len(prog)]]
        if i % 2 == 0: bass.add(bass_note(r, .24, 520), b(t), .42); kick_(t, .5, lvl < 3)
        else: [mus.add(ks_pluck(hz(n), .22, .5, .1), b(t), .15, .3*(-1)**j) for j, n in enumerate(ns[1:3])]; drums.add(hat(), b(t), .09, .2)
        mus.add(pluck([tune[i % len(tune)]], .26, 4200), b(t), .1, .2*(-1)**i); t += .3; i += 1
def warm(t0, t1, c, g=.11, cut=800): r, ns = C[c]; pad([r]+ns[:3], t0, t1, cut, g, .15, .4); bass.add(bass_note(r, min(1.3, t1-t0), 260), b(t0), .24)
# the fall
kick_(0, .9); pad(["D2", "A2", "F3", "A3"], 0, 1.2, 1700, .2, .005, .3); run(0, y_-.05, 4); bounce(y_, para-.12, ("F", "C")); run(para-.1, para+.75, 3, ("Dm",)); pad(["C#3", "G3", "A#3"], para+.85, te-.15, 1100, .14, .02, .3)
run(te-.06, aqui-.1, 3)
# no air: the figure thins out and slows down, then stops
t = aqui; g = .2
for i in range(40):
    n = ["A4", "F4", "D4", "C#4"][i % 4]; mus.add(keys([n], .5), b(t), .12*(1-i/48), .3*(-1)**i); t += .17*1.065**i
    if t > des: break
pad(["D2", "A2", "C#3"], aqui, des, 420, .17, .2, .3); [(kick_(x, .5, True), kick_(x+.17, .3, True)) for x in np.arange(aqui, des-.2, .85)]
pad(["A#2", "F3", "D4", "A4"], des+.05, desp-.15, 620, .13, .3, .1); [mus.add(bell(n, 1.0), b(pero+i*.25), .06, .3*(-1)**i) for i, n in enumerate(["D5", "F5", "A5", "D6", "A5"])]
pad(["C#3", "G3", "A#3", "E4"], desp, buena-.15, 2200, .2, .005, .08); kick_(desp, .8)
# lounge, lift, dread
bounce(buena-.05, el-.1, ("F", "Dm", "Gm", "C"), 1, ("A4", "C5", "F5", "A5", "G5", "F5", "D5", "C5")); run(el, mala-.15, 2, ("Bb", "C"), 1.2, 4600); pad(["G#2", "D3", "F3", "B3"], mala-.05, ahi-.1, 900, .17, .01, .1); run(ahi-.05, caes-.1, 4, ("Dm", "A"), .6)
# three landings
bounce(caes, mala2-.1, ("F",), 1); run(mala2-.05, noal-.6, 3, ("Gm",)); bounce(noal-.5, cam-.02, ("Gm", "A"), 2, ("D5", "D5", "E5", "E5", "F5", "F5", "G5", "G#5")); pad(["C#3", "G3"], cam+.12, unp-.1, 500, .1, .05, .1)
bounce(unp, suerte+.25, ("C", "F")); [mus.add(ks_pluck(hz(n), .5, .5, .1), b(suerte+.55+i*.2), .18) for i, n in enumerate(["E4", "D#4", "D4"])]
pad(["F2", "C3", "A3", "C4", "E4"], pin-.05, ese-.1, 1800, .17, .25, .1); [mus.add(bell(n, 1.2), b(pin+i*.12), .07, .3*(-1)**i) for i, n in enumerate(["C5", "E5", "A5", "C6", "E6"])]; bounce(ese-.05, e44-.1, ("F",), 3)
# 1944
for t0, t1, c in [(e44-.05, salto-.1, "Dm"), (salto-.1, su-.1, "Bb"), (su-.05, cayo-.1, "A")]: warm(t0, t1, c, .14, 620)
t = e44
while t < cayo-.2: kick_(t, .4, True); drums.add(hat(), b(t+.3), .07); drums.add(hat(), b(t+.45), .05); t += .6
run(cayo-.05, sobre+.2, 2, ("Dm", "A"), 1.2, 1800); warm(nieve+.3, term+.9, "F", .1); warm(term+.95, e72-.3, "C", .11); [mus.add(keys([n], .7), b(term+i*.3), .13, .2*(-1)**i) for i, n in enumerate(["A4", "C5", "F5", "C5", "E5", "G5"])]
# 1972
warm(e72-.2, una-.1, "Gm", .12, 1000); run(una-.05, est-.15, 2, ("Dm", "Bb"), 1.8, 2200); pad(["A2", "E3", "C4"], est, viv-.1, 420, .13, .1, .1)
for t0, t1, c in [(viv-.05, viv+1.1, "F"), (viv+1.1, pero2-.1, "C")]: warm(t0, t1, c, .14, 1300)
[mus.add(keys([n], .7), b(viv+i*.2), .13, .2*(-1)**i) for i, n in enumerate(["C5", "F5", "A5", "G5", "C5", "E5", "G5", "C6", "G5"])]
# the sprint
pad(["A#2", "F3", "D4"], pero2, nico-.1, 900, .15, .05, .1); [kick_(x, .45, True) for x in np.arange(pero2, nico-.2, .6)]; run(nico-.05, pin3+.28, 4, ("Dm", "A"), .6)
pad(["F2", "C3", "A3", "F4", "C5"], logra-.05, ytu-.25, 3000, .2, .005, .1); kick_(logra-.05, .9); [mus.add(bell(n, 1.0), b(logra+i*.08), .09, .3*(-1)**i) for i, n in enumerate(["F5", "A5", "C6", "F6"])]
bounce(ytu-.15, mand-.1, ("F", "Dm", "Bb", "C"), 3); bounce(mand, volar+.4, ("Gm", "A"), 2, ("D5", "D#5", "E5", "F5")); [mus.add(pluck([n], .2, 5000), b(volar+.45+i*.1), .1) for i, n in enumerate(["F5", "A5", "C6", "A5"])]; fx.add(riser(.55), 0, .14, at=DUR-.6); run(DUR-.5, DUR, 4)

pump = sidechain(sorted(kicks), drums.x.shape[1], .32, .12)
ir = np.stack([reverb_ir(1.7, .5, seed_=s) for s in (3, 4)]) if reverb_ir().ndim == 1 else reverb_ir(1.7, .5)
wsrc = mus.x*.45 + drums.x*.06 + fx.x*.2; wet = np.stack([signal.fftconvolve(wsrc[c], ir[c])[:wsrc.shape[1]] for c in (0, 1)]); wet *= .28*np.abs(mus.x).max()/(np.abs(wet).max()+1e-9)
# wind: one long breath of filtered noise, loud while falling, gone indoors
n_ = drums.x.shape[1]; tt = np.arange(n_)/SR; rg = np.random.default_rng(5); lev = np.interp(tt, [0, te, aqui, des, pero, desp, buena, el, mala, ahi+.9, caes-.05, caes, mala2-.1, mala2, noal-.6, noal-.55, ese-.15, ese, e44-.1, e44, sobre-.15, sobre, una-.1, una, est-.1, est, pero2-.1, pero2, pin3+.3, pin3+.4, DUR-.55, DUR-.45, DUR], [1, .8, .5, .5, .6, .7, .5, .9, .6, 1.2, 1.2, 0, 0, 1, 1, 0, 0, .7, .7, .5, .9, .1, .1, .9, .8, 0, 0, .7, 1.2, 0, 0, 1, 1])
wind = np.stack([signal.sosfilt(signal.butter(2, [220, 1500], "band", fs=SR, output="sos"), rg.standard_normal(n_)) * (.8+.2*np.sin(2*np.pi*.7*tt+c)+.1*np.sin(2*np.pi*3.3*tt)) for c in (0, 1)]) * np.minimum(1, lev); wind *= .05/np.sqrt((wind**2).mean())
bed = drums.x*.8 + bass.x*pump*.75 + mus.x*pump*.9 + fx.x + wet; bed = bed*.8/np.abs(bed).max() + wind*.38
bed = np.stack([filt(ch, "highpass", 28) for ch in bed])[:, :N]; bed = np.tanh(bed*1.1); bed *= .5/np.abs(bed).max(); f = int(.03*SR); bed[:, -f:] *= np.linspace(1, 0, f)
sf.write(HERE/"music.wav", bed.T, SR, subtype="PCM_24")
P = .6
g = {"bpm": BPM, "period": P, "offset": 0, "beats": [round(P*i, 5) for i in range(98)], "downbeats": [round(P*i, 5) for i in range(0, 98, 4)], "sections": [{"name": n, "beat": round(b(x), 2)} for n, x in (("hook", 0), ("clock", te), ("air", aqui), ("awake", desp), ("good", buena), ("bad", mala), ("landings", caes), ("1944", e44), ("1972", e72), ("sprint", nico), ("ask", ytu))], "source": "audio/score.py (synthesized on this grid)", "duration": DUR, "energy": []}
print("ok", bed.shape[1]/SR); (FILM/"beats.json").write_text(json.dumps(g, indent=1))
