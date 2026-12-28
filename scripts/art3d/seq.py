"""The front-page robot: one turn, in which it comes apart and goes back together. 48 frames, clear background."""
import sys, time; sys.path.insert(0, '/home/user/art3d')
from scenes import *
size, samples, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; frames = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else range(48)
reset(); r = root(); R, P = robot(); lights(key=52); light('AREA', (0, 3.5, .5), 60, 2.4, (1, .97, .95))
camera((-1.55, 3.3, 1.05), (0, 0, .24), 78); setup(size, size, samples)
def ease(t): t = max(0, min(1, t)); return t*t*(3-2*t)
for f in frames:
    t = f/47; k = ease((t-.12)/.3) * (1 - ease((t-.72)/.24)); R.rotation_euler = (0, 0, ease(t)*math.tau); R.scale = (1.95 - .62*k,)*3; explode(P, k*.8); R.location.z = -.14 + .04*k + .015*math.sin(t*math.tau*2)
    s = ease(t)*math.tau*1.5; P['wl'].rotation_euler = (-s, 0, 0); P['wr'].rotation_euler = (-s, 0, 0)
    shoot(f'{out}/f{f:02d}.png'); print('F', f, flush=True)
