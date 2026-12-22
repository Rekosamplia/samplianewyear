"""Compone el hero del email: render transparente + fondo de marca + números 01-04 sobre los regalos.
Uso: python3 herramientas/compone_email_hero.py <render.png> <posiciones.json> <salida.jpg>
"""
import json, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

RENDER, POS, OUT = sys.argv[1:4]
FONTS = Path.home() / "Library/Fonts"
XB = lambda s: ImageFont.truetype(str(FONTS / "Raleway-ExtraBold.otf"), s)
ROJO, ROJO_I, ROSA_C, ROSA = (239, 59, 80), (199, 51, 70), (241, 216, 222), (220, 151, 173)

ren = Image.open(RENDER).convert("RGBA")
pos = json.load(open(POS))
CROP = (170, 50, 1030, 870)              # encuadre final 860×820 → 1200×1144
ren = ren.crop(CROP)
# sombra más suave: los píxeles semitransparentes del shadow catcher se aclaran
px = ren.load()
for yy in range(ren.height):
    for xx in range(ren.width):
        r, g, b, a = px[xx, yy]
        if a < 235: px[xx, yy] = (r, g, b, int(a * 0.55))
W, H = 1200, round(1200 * ren.height / ren.width)
k = W / ren.width
ren = ren.resize((W, H), Image.LANCZOS)

# fondo: degradado blanco → rosa claro del manual, con la trama de puntos en diagonal desde arriba a la derecha
bg = Image.new("RGBA", (W, H))
d = ImageDraw.Draw(bg)
for y in range(H):
    t = y / H
    c = tuple(round(255 + (r - 255) * min(1, t * 1.25)) for r in ROSA_C)
    d.line((0, y, W, y), fill=c + (255,))
rnd = random.Random(2412)
for i in range(260):
    t = rnd.random() ** 2.2
    x = W - t * W * 0.6 + rnd.gauss(0, 30); y = t * H * 0.38 + rnd.gauss(0, 30)
    r = rnd.choice([2, 3, 4, 5, 7])
    d.ellipse((x - r, y - r, x + r, y + r), fill=rnd.choice([ROJO, ROSA, ROSA]) + (rnd.randint(35, 95),))
bg.alpha_composite(ren)

# números: chapa roja redonda con el número en blanco, como en la landing
d = ImageDraw.Draw(bg)
for i, (x, y) in enumerate(pos):
    x, y = (x - CROP[0]) * k, (y - CROP[1]) * k - 24
    R = 38
    sombra = Image.new("RGBA", bg.size, (0, 0, 0, 0)); ds = ImageDraw.Draw(sombra)
    ds.ellipse((x - R, y - R + 8, x + R, y + R + 8), fill=(199, 51, 70, 90))
    bg.alpha_composite(sombra.filter(ImageFilter.GaussianBlur(8)))
    d = ImageDraw.Draw(bg)
    d.ellipse((x - R, y - R, x + R, y + R), fill=ROJO + (255,), outline=(255, 255, 255, 255), width=5)
    txt = f"0{i + 1}"; f = XB(34)
    w = d.textlength(txt, font=f)
    d.text((x - w / 2, y - 21), txt, font=f, fill=(255, 255, 255, 255))
bg.convert("RGB").save(OUT, quality=84, optimize=True, progressive=True)
print(OUT, bg.size)
