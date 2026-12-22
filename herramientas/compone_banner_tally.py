"""Banner de portada del formulario de Tally «Confirma tu regalo» (2000×400).
Todo el mensaje va centrado en ancho y alto (en móvil Tally recorta los lados);
la máquina y los regalos decoran los laterales.
Uso: python3 herramientas/compone_banner_tally.py <render.png> <iso.png> <salida.jpg>
"""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

RENDER, ISO, OUT = sys.argv[1:4]
assert OUT.lower().endswith((".jpg", ".jpeg")), "la salida debe ser un .jpg"
FONTS = Path.home() / "Library/Fonts"
def F(n, s):
    """Raleway: estáticas instaladas o, para Black / ExtraBold Italic, la variable con su peso."""
    var = {"Black": ("Raleway-VariableFont_wght.ttf", 900), "ExtraBoldItalic": ("Raleway-Italic-VariableFont_wght.ttf", 800)}
    if n in var:
        f = ImageFont.truetype(str(FONTS / var[n][0]), s)
        f.set_variation_by_axes([var[n][1]])
        return f
    return ImageFont.truetype(str(FONTS / f"Raleway-{n}.otf"), s)
ROJO, ROJO_I, ROSA_C, ROSA, TINTA = (239, 59, 80), (199, 51, 70), (241, 216, 222), (220, 151, 173), (34, 32, 33)
W, H = 2000, 400
CX = W // 2

# fondo: rosa claro del manual con un foco blanco en el centro, detrás del texto
bg = Image.new("RGBA", (W, H))
px = bg.load()
for y in range(H):
    for x in range(W):
        dx, dy = (x - CX) / 620, (y - H * 0.45) / 300
        t = min(1, math.sqrt(dx * dx + dy * dy))
        px[x, y] = tuple(round(255 + (c - 255) * (0.25 + 0.75 * t)) for c in ROSA_C) + (255,)
d = ImageDraw.Draw(bg)
# trama del manual convertida en nevada, sin tocar la zona del mensaje
rnd = random.Random(2412)
for _ in range(520):
    x, y = rnd.uniform(0, W), rnd.uniform(0, H * 0.88)
    if abs(x - CX) < 380 and 40 < y < 340: continue
    r = rnd.choice([2, 2, 3, 4, 5])
    col = rnd.choice([ROJO, ROSA, ROSA, (255, 255, 255), (255, 255, 255)])
    d.ellipse((x - r, y - r, x + r, y + r), fill=col + (rnd.randint(40, 120),))

def limpio(im):
    """Quita el velo gris del shadow catcher y suaviza la sombra."""
    p = im.load()
    for yy in range(im.height):
        for xx in range(im.width):
            r, g, b, a = p[xx, yy]
            if a < 235: p[xx, yy] = (r, g, b, int(max(0, a - 16) * 0.6))
    return im

ren = Image.open(RENDER).convert("RGBA")
# derecha: la máquina con sus regalos
maq = limpio(ren.crop((170, 40, 1030, 860)))
k = 380 / maq.height
maq = maq.resize((round(maq.width * k), 380), Image.LANCZOS)
bg.alpha_composite(maq, (1395, 6))
# izquierda: los regalos 01 (lazo blanco) y 04 (lazo dorado) recortados sin sombra, con una sombra propia
def regalo(caja, alto):
    im = ren.crop(caja)
    p = im.load()
    for yy in range(im.height):
        for xx in range(im.width):
            r, g, b, a = p[xx, yy]
            if a < 235: p[xx, yy] = (r, g, b, 0)
    im = im.crop(im.getbbox())
    return im.resize((round(im.width * alto / im.height), alto), Image.LANCZOS)
for caja, alto, x in [((300, 640, 400, 800), 104, 430), ((752, 670, 840, 800), 88, 532)]:
    g = regalo(caja, alto)
    base = 335
    s = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(s).ellipse((x - 8, base - 10, x + g.width + 18, base + 10), fill=ROJO_I + (80,))
    bg.alpha_composite(s.filter(ImageFilter.GaussianBlur(7)))
    bg.alpha_composite(g, (x, base - g.height))

# nieve acumulada abajo, de lado a lado
pts = [(0, H)] + [(x, H - 30 - 10 * math.sin(x / 90) - 7 * abs(math.sin(x / 41 + 1.3))) for x in range(0, W + 1, 8)] + [(W, H)]
sombra = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(sombra).polygon([(x, y - 4) for x, y in pts], fill=ROJO_I + (70,))
bg.alpha_composite(sombra.filter(ImageFilter.GaussianBlur(6)))
nieve = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(nieve).polygon(pts, fill=(255, 255, 255, 255))
bg.alpha_composite(nieve)

# mensaje centrado: isotipo · kicker · titular · condiciones
iso = Image.open(ISO).convert("RGBA").resize((58, 58), Image.LANCZOS)
bg.alpha_composite(iso, (CX - 29, 52))
d = ImageDraw.Draw(bg)
def centrado(y, partes, track=0):
    """partes: [(texto, fuente, color)] en una sola línea, centrada en CX."""
    anchos = [d.textlength(t, font=f) + track * len(t) for t, f, _ in partes]
    x = CX - sum(anchos) / 2
    for (t, f, c), w in zip(partes, anchos):
        if track:
            for ch in t:
                d.text((x, y), ch, font=f, fill=c); x += d.textlength(ch, font=f) + track
        else:
            d.text((x, y), t, font=f, fill=c); x += w
centrado(128, [("LE HEMOS COPIADO UNA IDEA", F("ExtraBold", 18), ROJO)], track=3.2)
centrado(152, [("Elige tu ", F("Black", 84), TINTA), ("regalo.", F("ExtraBoldItalic", 84), ROJO)])
centrado(266, [("Para tus campañas de 2027 · Un regalo por cliente", F("SemiBold", 21), (98, 91, 94))])

bg.convert("RGB").save(OUT, quality=88, optimize=True, progressive=True)
print(OUT, bg.size)
