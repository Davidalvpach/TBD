"""Sound for the Café Blocky teaser (cafe.html), synthesized from scratch. Usage: python3 sfx_cafe.py out.wav"""
import math, random, sys
import sfx
from sfx import SR, add, step, boing, thud, sparkle, pop

DUR = 21.0

def tone(t0, fr, dur, vol=0.1, decay=4.0):
    add(t0, int(dur * SR), lambda t: vol * math.exp(-t * decay) * (math.sin(2 * math.pi * fr * t) + 0.3 * math.sin(4 * math.pi * fr * t)))

def bell(t0):  # shop door bell: two bright dings
    for k in range(2):
        for fr, v in [(2637, 0.16), (3951, 0.07), (5274, 0.04)]:
            tone(t0 + k * 0.22, fr, 1.2, v, 3.5)

def tin(t0):
    tone(t0, 3136, 0.4, 0.12, 9)

def cricket(t0, n=3):
    for k in range(n):
        for j in range(3):
            tt = t0 + k * 0.5 + j * 0.06
            add(tt, int(0.04 * SR), lambda t: 0.05 * math.sin(2 * math.pi * 4400 * t) * math.sin(math.pi * t / 0.04))

def rattle(t0, t1):  # the machine shaking, growing louder
    random.seed(5)
    n = int((t1 - t0) * SR)
    def f(t):
        g = (t / (t1 - t0)) ** 1.5
        return 0.25 * g * (random.random() * 2 - 1) * (0.5 + 0.5 * math.sin(2 * math.pi * 30 * t))
    add(t0, n, f)
    # rising whistle
    add(t0 + 0.6, int((t1 - t0 - 0.6) * SR), lambda t: 0.08 * (t / (t1 - t0)) * math.sin(2 * math.pi * (900 * t + 600 * t * t) ))

def boom(t0):  # PUM: low boom + noise burst
    random.seed(9)
    add(t0, int(1.2 * SR), lambda t: 0.9 * math.exp(-t * 4) * math.sin(2 * math.pi * (70 - 30 * t) * t))
    add(t0, int(0.5 * SR), lambda t: 0.5 * math.exp(-t * 9) * (random.random() * 2 - 1))

def shimmer(t0):  # antenna lights up
    for k, fr in enumerate([523.3, 784.0, 1046.5, 1568.0, 2093.0]):
        tone(t0 + k * 0.08, fr, 1.6, 0.06, 2.2)

def hit(t0):  # low suspense hit
    add(t0, int(2.0 * SR), lambda t: 0.35 * math.exp(-t * 1.6) * (math.sin(2 * math.pi * 55 * t) + 0.5 * math.sin(2 * math.pi * 82.4 * t)))

def jingle(t0, t1):  # light plucked café tune (stops when Señor Gris walks in)
    notes = [523.3, 659.3, 784.0, 659.3, 587.3, 698.5, 880.0, 698.5, 523.3, 659.3, 784.0, 1046.5, 987.8, 784.0, 659.3, 587.3]
    beat = 0.3
    t, i = t0, 0
    while t < t1 - 0.2:
        tone(t, notes[i % len(notes)], 0.5, 0.07, 6)
        if i % 4 == 0: tone(t, notes[i % len(notes)] / 2, 0.8, 0.05, 3)
        t += beat; i += 1

if __name__ == '__main__':
    sfx.buf = [0.0] * int(SR * DUR)
    jingle(0.2, 11.0)
    boing(5.05)
    tin(8.6)
    bell(11.05)
    t = 11.3 + math.pi / 7 / 2
    while t < 13.8:
        step(t, 0.75); t += math.pi / 7
    cricket(12.2, 4)
    rattle(14.5, 16.6)
    boom(16.6)
    shimmer(17.4)
    hit(17.9)
    hit(19.4)

    sfx.save(sys.argv[1] if len(sys.argv) > 1 else 'sfx_cafe.wav', sfx.buf)
