"""Music + sound effects for Episode 1 (episode1.html), synthesized from scratch.
Voices are NOT included: they are added in CapCut following episodios/ep01-guion-voces.md.
Music is kept quiet so the voices sit on top. Usage: python3 sfx_ep1.py out.wav"""
import math, random, sys
import sfx
from sfx import SR, add, step, boing, thud, sparkle, pop
from sfx_cafe import tone, bell, tin, cricket, boom, shimmer, hit

DUR = 77.0
sfx.buf = [0.0] * int(SR * DUR)

def jingle(t0, t1, vol=0.05):
    notes = [523.3, 659.3, 784.0, 659.3, 587.3, 698.5, 880.0, 698.5, 523.3, 659.3, 784.0, 1046.5, 987.8, 784.0, 659.3, 587.3]
    t, i = t0, 0
    while t < t1 - 0.2:
        tone(t, notes[i % len(notes)], 0.5, vol, 6)
        if i % 4 == 0: tone(t, notes[i % len(notes)] / 2, 0.8, vol * 0.7, 3)
        t += 0.3; i += 1

def piano(t0, t1, vol=0.05):  # slow, tender arpeggio for the twist (A minor -> F -> C -> G)
    chords = [[220.0, 261.6, 329.6, 440.0], [174.6, 220.0, 261.6, 349.2], [261.6, 329.6, 392.0, 523.3], [196.0, 246.9, 293.7, 392.0]]
    t, i = t0, 0
    while t < t1 - 0.3:
        ch = chords[(i // 4) % 4]
        tone(t, ch[i % 4], 1.6, vol, 1.8)
        t += 0.55; i += 1

def nope(t0):  # "no" head-shake bloop
    add(t0, int(0.25 * SR), lambda t: 0.18 * math.exp(-t * 10) * math.sin(2 * math.pi * (330 - 200 * t) * t))

def rattle(t0, t1):
    random.seed(5)
    d = t1 - t0
    add(t0, int(d * SR), lambda t: 0.22 * (t / d) ** 1.5 * (random.random() * 2 - 1) * (0.5 + 0.5 * math.sin(2 * math.pi * 30 * t)))
    add(t0 + 1.0, int((d - 1.0) * SR), lambda t: 0.07 * (t / d) * math.sin(2 * math.pi * (900 * t + 380 * t * t)))

def sizzle(t0, t1):
    random.seed(13)
    d = t1 - t0
    add(t0, int(d * SR), lambda t: 0.035 * min(1, t * 2, (d - t) * 2) * (random.random() * 2 - 1))

def beep(t0):
    add(t0, int(0.18 * SR), lambda t: 0.12 * math.sin(2 * math.pi * 1760 * t) * min(1, (0.18 - t) * 30))

hit(0.2)                       # hook
jingle(3.4, 17.0)              # happy morning
boing(11.35); tin(15.9)        # giant cup / tiny cup
bell(17.05)
t = 17.3 + math.pi / 7 / 2
while t < 19.8: step(t, 0.75); t += math.pi / 7
cricket(19.8, 3)
for a, b in [(24.5, 27.0), (27.0, 29.5), (29.5, 32.0)]: nope(a + 1.4); nope(a + 1.75)
for q in [25.3, 27.8, 30.2]:   # queue footsteps
    t = q + 0.2
    while t < q + 2.2: step(t, 1.15); t += 0.39
rattle(34.5, 39.6)
boom(39.6)
shimmer(42.5)
t = 46.2
while t < 47.6: step(t, 1.05); t += 0.35
sizzle(47.6, 51.0)
t = 51.2
while t < 52.4: step(t, 1.05); t += 0.35
sparkle(54.0)
piano(55.0, 66.0)
jingle(66.2, 72.0, 0.06)
boing(67.25)
for k in range(5): beep(72.3 + k * 0.9)
hit(75.5)

sfx.save(sys.argv[1] if len(sys.argv) > 1 else 'sfx_ep1.wav', sfx.buf)
