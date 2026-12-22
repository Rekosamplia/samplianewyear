# Cara del regalo: rojo Samplia con el corte diagonal del isotipo y la S oficial bien visible
import sys
from PIL import Image, ImageDraw
iso = Image.open(sys.argv[1]).convert("RGBA"); out = sys.argv[2]
N = 1024
RED, RED_L = (239, 59, 80, 255), (240, 83, 103, 255)
im = Image.new("RGBA", (N, N), RED); d = ImageDraw.Draw(im)
# la diagonal del isotipo va de (0.02,0.86) a (0.97,0.12) dentro del símbolo; se prolonga a toda la cara
s = 0.80; o = (1 - s) / 2
def P(u, v): return ((o + u * s) * N, (o + v * s) * N)
(x1, y1), (x2, y2) = P(0.02, 0.86), P(0.97, 0.12)
k = (y2 - y1) / (x2 - x1)
d.polygon([(0, 0), (N, 0), (N, y1 + k * (N - x1)), (0, y1 + k * (0 - x1))], fill=RED_L)
iz = iso.resize((int(N * s), int(N * s)), Image.LANCZOS)
im.alpha_composite(iz, (int(o * N), int(o * N)))
im.convert("RGB").save(out, quality=92)
