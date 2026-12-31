# /// script
# requires-python = ">=3.10"
# dependencies = ["librosa>=0.10", "numpy", "scipy", "soundfile"]
# ///
"""A life without pain: a silly tune over a burning hand -> a fairground offer -> three bars of glory -> an alarm that
gets switched off -> comedy with something wrong underneath -> a quiet true story -> pain comes back as a party. 100 BPM."""
import json, os, sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal
sys.path.insert(0, str(Path(os.environ["MOTION_REEL_SKILL"]) / "scripts"))
from dsp import *  # noqa

HERE = Path(__file__).resolve().parent; FILM = HERE.parent
DUR, BPM = 51.6, 100; BEAT = 60 / BPM; N = int(SR * DUR); seed(11)
drums, bass, mus, fx = (Bus(DUR, BPM) for _ in range(4)); kicks = []
b = lambda t: t / BEAT
C = {"C": ("C3", ["G3", "C4", "E4", "B4"]), "F": ("F2", ["F3", "A3", "C4", "E4"]), "G": ("G2", ["G3", "B3", "D4", "A4"]), "Am": ("A2", ["A3", "C4", "E4", "G4"]), "Dm": ("D3", ["F3", "A3", "D4", "E4"]), "E": ("E2", ["E3", "G#3", "B3", "D4"])}
def bell(n, l=1.4):
    t = tvec(int(l * SR)); f = hz(n); return (np.sin(2*np.pi*f*t + 1.4*np.exp(-t/.12)*np.sin(2*np.pi*f*3.01*t))) * np.exp(-t/(l*.3)) * (1-np.exp(-t/.002))
def kick_(k, g=.8, soft=False): drums.add(kick(soft), k, g); kicks.append(k*BEAT)
def pad(ns, t0, t1, cut, g, a=.1, r=.35): mus.add(pad_chord(ns, max(.2, t1-t0), cut, attack=a, release=r), b(t0), g)
W = json.loads((FILM/"words.js").read_text().split("=", 1)[1].rstrip().rstrip(";"))
def at(w, n=0): return [x[1] for x in W if "".join(c for c in x[0].lower() if c.isalnum()) == w][n]
QUEM, Y, NADA, IMAG, NO, NUNCA, Q, ACEP, ADIOS, TE1, RIE, ERES, PERO, APAG, TE2, ESP, TE3, NI, EXIS, NAC, UNA, SU, LEDOL, VEC, OLOR, ASI, PAL, SE, YN, AUCH, LO, YTU, APA, MAND = (at(*w) for w in [("quemando",), ("y",), ("nada",), ("imagina",), ("no", 1), ("nunca",), ("aceptas",), ("aceptas", 1), ("adiós",), ("te", 1), ("y", 1), ("eres",), ("pero",), ("apagar",), ("te", 3), ("y", 3), ("te", 5), ("y", 4), ("y", 5), ("nacen",), ("una",), ("su",), ("y", 6), ("a", 2), ("olor",), ("así", 1), ("palanca",), ("se", 2), ("y", 7), ("auch",), ("lo", 1), ("y", 8), ("apagarías",), ("mándaselo",)])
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
# frame one: the happy tune is already playing while the hand burns; it curdles when he smells it
groove(0, Y-.1, 3); groove(Y-.1, NADA+.1, 3, ("F", "G"))
pad(["G#3", "D4", "F4", "B4"], NADA+.5, IMAG-.12, 1900, .24, .01, .15)
# the offer: a hushed fairground
for q, (t0, t1, ns) in enumerate([(IMAG, NO-.1, ["A2", "E3", "C4"]), (NO, NUNCA-.1, ["F2", "C3", "A3"]), (NUNCA, Q-.1, ["E2", "B2", "G#3"]), (Q, ACEP-.1, ["E3", "G#3", "D4"])]): pad(ns, t0, t1, 700+170*q, .17, .06)
for i, n in enumerate(["A4", "C5", "E5", "C5", "F4", "A4", "C5", "A4"]):
    if IMAG+.15+i*.42 < NUNCA-.2: mus.add(bell(n, 1.0), b(IMAG+.15+i*.42), .085, .3*(-1)**i)
fx.add(riser(ACEP-Q+.1), 0, .13, at=Q); kick_(b(NUNCA), .7)
# glory
groove(ACEP+.12, TE1, 3); groove(TE1, RIE, 3, ("G", "F")); groove(RIE, ERES, 4, ("C", "G"))
kick_(b(ERES), .7); fx.add(crash(1.6), 0, .08, at=ERES)
for i, (n, d) in enumerate([("C4", 0), ("G4", .3), ("C5", .6)]): mus.add(pad_chord([n, {"C4": "E4", "G4": "B4", "C5": "E5"}[n], "G3"], .5, 3200, attack=.01, release=.25), b(ERES+d), .24)
# the alarm: a pulse, then a hole
t = PERO
while t < APAG+.05: kick_(b(t), .5); bass.add(bass_note("A2", .2, 420), b(t), .42); bass.add(bass_note("A2", .14, 420), b(t+.22), .28); t += .44
pad(["A2", "E3", "C4"], PERO, 18.8, 900, .16); pad(["G#2", "E3", "B3", "D4"], 18.85, APAG+.1, 1300, .19)
pad(["A2", "E3"], APAG+.15, TE2-.05, 330, .15, .05, .2)
# comedy again, but in the minor
groove(TE2, ESP, 2, ("Am",), False); pad(["G#3", "D4", "F4"], ESP, TE3-.4, 1300, .15); groove(ESP, TE3-.3, 1, ("Dm", "E"), False)
pad(["E2", "B2", "G#3"], TE3, NI-.15, 800, .18, .02); groove(NI, EXIS-.2, 4, ("C", "F"))
# the true story: slow, warm, close
def story(t0, t1, c, g=.1, cut=800):
    r, ns = C[c]; pad([r]+ns[:3], t0, t1, cut, g, .18, .4); bass.add(bass_note(r, min(1.4, t1-t0), 260), b(t0), .22)
story(EXIS, NAC-.1, "Am", .15, 600); story(NAC, UNA-.1, "F", .16, 1300); mus.add(bell("E5", 2.4), b(NAC), .12); mus.add(bell("C5", 2.4), b(NAC+.5), .09)
for t0, t1, c in [(UNA, UNA+1.7, "C"), (UNA+1.7, SU-.1, "G"), (SU, SU+1.0, "Am"), (SU+1.0, LEDOL-.1, "E"), (LEDOL, VEC-.1, "F"), (VEC, VEC+1.6, "Dm"), (VEC+1.6, ASI-.15, "E")]: story(t0, t1, c)
seq = ["E4", "G4", "C5", "G4", "D4", "G4", "B4", "G4", "E4", "A4", "C5", "A4", "E4", "G#4", "B4", "G#4", "F4", "A4", "C5", "A4", "F4", "A4", "D5", "A4", "E4", "G#4", "B4", "D5"]
for i, n in enumerate(seq):
    t = UNA + i*(ASI-.4-UNA)/len(seq); mus.add(keys([n], .7), b(t), .1, .2*(-1)**i)
# back on
fx.add(riser(PAL-ASI), 0, .16, at=ASI); pad(["E3", "G#3", "B3", "D4"], ASI, PAL, 1300, .16, .3, .1)
kick_(b(PAL+.05), .85); groove(PAL+.3, SE, 3, ("Am",), False); groove(SE, YN-.1, 2, ("G",), False)
pad(["G2", "D3", "F4", "B4"], YN, AUCH-.06, 1500, .17, .05, .05)
fx.add(crash(1.8), 0, .09, at=AUCH); groove(AUCH, LO, 4, ("C",)); groove(LO, YTU-.1, 4, ("F", "G", "C"))
# your turn
pad(["A2", "E3", "C4", "G4"], YTU, APA, 1100, .15); pad(["F2", "C4", "E4", "A4"], APA, MAND-.1, 1300, .15)
for d, n in [(0, "E5"), (.45, "G5"), (.9, "B5")]: mus.add(bell(n, 1.6), b(APA+d), .1)
groove(MAND, 51.0, 3, ("F", "G", "C", "C")); mus.add(pad_chord(["C3", "G3", "E4", "C5"], .5, 2600, attack=.01, release=.4), b(50.95), .22); kick_(b(50.95), .6)

pump = sidechain(sorted(kicks), drums.x.shape[1], .35, .12)
ir = np.stack([reverb_ir(1.7, .5, seed_=s) for s in (3, 4)]) if reverb_ir().ndim == 1 else reverb_ir(1.7, .5)
wsrc = mus.x*.45 + drums.x*.06 + fx.x*.2; wet = np.stack([signal.fftconvolve(wsrc[c], ir[c])[:wsrc.shape[1]] for c in (0, 1)]); wet *= .28*np.abs(mus.x).max()/(np.abs(wet).max()+1e-9)
bed = drums.x*.8 + bass.x*pump*.75 + mus.x*pump*.9 + fx.x + wet
bed = np.stack([filt(ch, "highpass", 28) for ch in bed])[:, :N]; bed = np.tanh(bed*1.1); bed *= .5/np.abs(bed).max(); f = int(.4*SR); bed[:, -f:] *= np.linspace(1, 0, f)
sf.write(HERE/"music.wav", bed.T, SR, subtype="PCM_24")
P = .6
g = {"bpm": BPM, "period": P, "offset": 0, "beats": [round(P*i, 5) for i in range(86)], "downbeats": [round(P*i, 5) for i in range(0, 86, 4)], "sections": [{"name": n, "beat": round(b(x), 2)} for n, x in (("hook", 0), ("offer", IMAG), ("glory", ACEP), ("alarm", PERO), ("price", TE2), ("true", EXIS), ("back", ASI), ("ask", YTU))], "source": "audio/score.py (synthesized on this grid)", "duration": DUR}
print("ok", bed.shape[1]/SR); (FILM/"beats.json").write_text(json.dumps(g, indent=1))
