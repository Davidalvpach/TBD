"""Synthesizes the demo's sound effects (no external samples) into sfx.wav, timed to scene.html."""
import math, random, struct, wave, sys

SR = 44100
DUR = 14.0
buf = [0.0] * int(SR * DUR)
random.seed(3)

def add(t0, n, fn):
    s0 = int(t0 * SR)
    for i in range(n):
        j = s0 + i
        if 0 <= j < len(buf):
            buf[j] += fn(i / SR)

def step(t0, pitch=1.0):  # soft plastic tap
    add(t0, int(0.09 * SR), lambda t: 0.35 * math.exp(-t * 55) * (math.sin(2 * math.pi * 170 * pitch * t) + 0.3 * (random.random() * 2 - 1)))

def boing(t0):  # springy jump: rising sweep with wobble
    def f(t):
        fr = 180 + 520 * t + 40 * math.sin(2 * math.pi * 14 * t)
        return 0.32 * math.exp(-t * 3.2) * math.sin(2 * math.pi * fr * t)
    add(t0, int(0.6 * SR), f)

def thud(t0):  # landing
    add(t0, int(0.25 * SR), lambda t: 0.6 * math.exp(-t * 22) * math.sin(2 * math.pi * (95 - 60 * t) * t))

def sparkle(t0):  # little chime arpeggio for the wave
    for k, fr in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
        add(t0 + k * 0.07, int(0.5 * SR), lambda t, fr=fr: 0.12 * math.exp(-t * 7) * math.sin(2 * math.pi * fr * t))

def pop(t0):  # speech bubble pop
    add(t0, int(0.12 * SR), lambda t: 0.4 * math.exp(-t * 40) * math.sin(2 * math.pi * (600 + 2200 * t) * t))

def save(out, buf=buf):
    peak = max(abs(x) for x in buf) or 1
    scale = 0.85 / peak
    with wave.open(out, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x * scale)) * 32767)) for x in buf))
    print('wrote', out)


if __name__ == '__main__':
    # footsteps: one per half walk cycle (phase rate 9.5 rad/s -> every pi/9.5 s)
    t = 0.3 + math.pi / 9.5 / 2
    k = 0
    while t < 3.85:
        step(t, 1.0 if k % 2 else 1.12); t += math.pi / 9.5; k += 1
    sparkle(5.15)
    boing(7.98)
    thud(8.85)
    pop(10.12)
    sparkle(10.2)

    save(sys.argv[1] if len(sys.argv) > 1 else 'sfx.wav')
