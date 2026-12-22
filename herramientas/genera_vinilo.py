# -*- coding: utf-8 -*-
"""
Genera el vinilo navideño de la máquina Samplia sobre la plantilla UV de texturas.psb (8192 px).
Cada elemento se guarda como capa PNG a tamaño completo (para montarlas en el PSB)
y además se compone la textura final que usa Blender / la web.

Branding (Manual de Identidad Samplia):
  rojo isotipo  #EF3B50 / #F05367   rojo intenso #C73346
  rosas #DC97AD #F1D8DE   gris #F2F2F2   tinta #222021   tipografía Raleway
"""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

OUT = sys.argv[1]            # carpeta de salida (capas + compuesto)
LOGO = sys.argv[2]           # carpeta con iso.png / imagotipo.png
os.makedirs(OUT + "/capas", exist_ok=True)
W = 8192
FONTS = os.path.expanduser("~/Library/Fonts/")

RED, RED_L, RED_D = (239, 59, 80), (240, 83, 103), (199, 51, 70)
PINK, PINK_L, GRAY, INK, WHITE = (220, 151, 173), (241, 216, 222), (242, 242, 242), (34, 32, 33), (255, 255, 255)
GOLD = (212, 175, 106)

def F(name, size, var=None):
    f = ImageFont.truetype(FONTS + name, size)
    if var: f.set_variation_by_name(var)
    return f
XB = lambda s: F("Raleway-ExtraBold.otf", s)
BD = lambda s: F("Raleway-Bold.otf", s)
SB = lambda s: F("Raleway-SemiBold.otf", s)
LT = lambda s: F("Raleway-Light.otf", s)
IT = lambda s, v="Bold Italic": F("Raleway-Italic-VariableFont_wght.ttf", s, v)

# ---- zonas UV de la carcasa (Shape012), medidas sobre el modelo ----
FRONT = (43, 98, 2213, 4438)     # x: -0.6 -> +0.6 m   (izq. alta de la ola)
RIGHT = (2318, 677, 4127, 4438)  # lateral derecho, borde izquierdo = frontal
BACK = (4127, 98, 6297, 4438)    # trasera completa, esquina a esquina (UV re-mapeada en Blender)
LEFT = (6297, 98, 8105, 4438)    # lateral izquierdo, borde izquierdo = trasera
TOP = (0, 4480, 2260, 6400)      # techo ondulado (tiras)
PXZ = 1702                       # px por metro en vertical
def zy(z): return round(4438 - z * PXZ)
BAND_Z0, BAND_Z1 = 0.92, 1.08    # cinta de regalo que rodea la máquina

layers = []
def new():
    return Image.new("RGBA", (W, W), (0, 0, 0, 0))
def save(img, name):
    p = f"{OUT}/capas/{len(layers):02d}_{name}.png"
    img.save(p, optimize=False, compress_level=3)
    layers.append((name, p))

def text_c(d, cx, y, s, font, fill, track=0):
    """texto centrado con tracking opcional"""
    if track == 0:
        w = d.textlength(s, font=font); d.text((cx - w / 2, y), s, font=font, fill=fill); return
    ws = [d.textlength(ch, font=font) for ch in s]
    tot = sum(ws) + track * (len(s) - 1); x = cx - tot / 2
    for ch, w in zip(s, ws):
        d.text((x, y), ch, font=font, fill=fill); x += w + track

def text_l(d, x, y, s, font, fill, track=0):
    for ch in s:
        d.text((x, y), ch, font=font, fill=fill); x += d.textlength(ch, font=font) + track
    return x

def snowflake(d, cx, cy, r, fill, wdt):
    for k in range(6):
        a = k * math.pi / 3
        x2, y2 = cx + r * math.cos(a), cy + r * math.sin(a)
        d.line((cx, cy, x2, y2), fill=fill, width=wdt)
        for t in (0.45, 0.7):
            bx, by = cx + r * t * math.cos(a), cy + r * t * math.sin(a)
            for s in (-1, 1):
                b = a + s * math.pi / 4
                d.line((bx, by, bx + r * 0.25 * math.cos(b), by + r * 0.25 * math.sin(b)), fill=fill, width=wdt)

rnd = random.Random(2412)

# 1 · Fondo: rojo isotipo con el corte diagonal del logo en cada cara ------------------
bg = Image.new("RGBA", (W, W), RED + (255,))
d = ImageDraw.Draw(bg)
for (x0, y0, x1, y1) in (FRONT, RIGHT, BACK, LEFT):
    # mitad clara arriba-izquierda, como el isotipo
    d.polygon([(x0, y0 - 100), (x1, y0 - 100), (x1, y0 + (y1 - y0) * 0.30), (x0, y0 + (y1 - y0) * 0.78)], fill=RED_L + (255,))
save(bg, "fondo_rojo_corte_diagonal")

# 2 · Trama Samplia convertida en nevada (puntos del manual) ---------------------------
tr = new(); d = ImageDraw.Draw(tr)
for (x0, y0, x1, y1) in (FRONT, RIGHT, BACK, LEFT):
    for i in range(520):
        # trama del manual: nube diagonal que nace en la esquina superior derecha y se deshace
        t = rnd.random() ** 1.8
        x = x1 - t * (x1 - x0) * 0.9 + rnd.gauss(0, (x1 - x0) * 0.06)
        y = y0 + t * (y1 - y0) * 0.55 + rnd.gauss(0, (y1 - y0) * 0.05)
        if not (x0 < x < x1 and y0 < y < y1): continue
        r = rnd.choice([5, 7, 9, 12, 16, 20])
        col = rnd.choice([WHITE, WHITE, PINK_L, PINK])
        a = rnd.randint(60, 170)
        d.ellipse((x - r, y - r, x + r, y + r), fill=col + (a,))
save(tr, "trama_nevada")

# 3 · Copos de nieve -------------------------------------------------------------------
sf = new(); d = ImageDraw.Draw(sf)
for (x0, y0, x1, y1) in (FRONT, RIGHT, BACK, LEFT):
    for i in range(9):
        x = rnd.uniform(x0 + 120, x1 - 120); y = rnd.uniform(y0 + 700, y1 - 700)
        r = rnd.choice([40, 55, 70, 95])
        snowflake(d, x, y, r, WHITE + (150,), max(4, r // 9))
save(sf, "copos")

# 4 · Cinta de regalo que rodea la máquina (satinada, como el producto regalo) ---------
rb = new(); d = ImageDraw.Draw(rb)
ya, yb = zy(BAND_Z1), zy(BAND_Z0)
for (x0, y0, x1, y1) in (FRONT, RIGHT, BACK, LEFT):
    for yy in range(ya, yb):
        t = (yy - ya) / (yb - ya)
        sh = 0.80 + 0.20 * math.sin(t * math.pi) + 0.06 * math.sin(t * 9)   # brillo satinado
        c = tuple(min(255, int(v * sh)) for v in (250, 244, 238))
        d.line((x0, yy, x1, yy), fill=c + (255,))
    d.rectangle((x0, ya, x1, ya + 14), fill=GOLD + (255,))
    d.rectangle((x0, yb - 14, x1, yb), fill=GOLD + (255,))
    # un solo mensaje por cara, centrado, para que no quede ninguna palabra cortada en las esquinas
    text_c(d, (x0 + x1) / 2, ya + (yb - ya) / 2 - 58, "PRUEBA GRATIS  ·  HO HO HO", XB(96), RED_D + (255,), track=10)
# las letras que se salen de cada cara se recortan:
mask = Image.new("L", (W, W), 0); md = ImageDraw.Draw(mask)
for (x0, y0, x1, y1) in (FRONT, RIGHT, BACK, LEFT): md.rectangle((x0, ya - 2, x1, yb + 2), fill=255)
rb.putalpha(ImageChops.multiply(rb.getchannel("A"), mask))
save(rb, "cinta_regalo")

# logotipos oficiales
iso = Image.open(LOGO + "/iso.png").convert("RGBA")
imag = Image.open(LOGO + "/imagotipo.png").convert("RGBA")
# versión blanca del wordmark: el texto (oscuro) pasa a blanco
wm = imag.crop((int(imag.width * 0.33), 0, imag.width, imag.height))
wa = wm.getchannel("A")
wm_white = Image.new("RGBA", wm.size, WHITE + (255,)); wm_white.putalpha(wa)
wm_white = wm_white.crop(wm_white.getbbox())
def put(dst, im, x, y, w):
    h = round(im.height * w / im.width); im2 = im.resize((round(w), h), Image.LANCZOS)
    dst.alpha_composite(im2, (round(x), round(y))); return h
def shadow(layer, off=18, blur=26, a=90):
    s = Image.new("RGBA", layer.size, (90, 10, 25, 0)); s.putalpha(layer.getchannel("A").point(lambda v: v * a // 255))
    s = s.filter(ImageFilter.GaussianBlur(blur)); out = new(); out.alpha_composite(s, (off, off)); out.alpha_composite(layer); return out

# 5 · FRONTAL ---------------------------------------------------------------------------
fr = new(); d = ImageDraw.Draw(fr)
x0, y0, x1, y1 = FRONT; cx = (x0 + x1) / 2; L = x0 + 190
# imagotipo blanco: isotipo + wordmark blanco
ih = put(fr, iso, L, 700, 360)
put(fr, wm_white, L + 420, 700 + 360 * 0.30, 1020)
text_l(d, L, 1210, "EDICIÓN POLO NORTE  ·  Nº 24/12", BD(70), PINK_L + (255,), track=12)
d.line((L, 1330, x1 - 190, 1330), fill=WHITE + (140,), width=6)
text_l(d, L, 1400, "Le hemos", XB(250), WHITE + (255,))
text_l(d, L, 1680, "copiado", IT(270, "ExtraBold Italic"), WHITE + (255,))
text_l(d, L, 1960, "una idea.", XB(250), WHITE + (255,))
for i, line in enumerate(["Al experto en sampling", "más antiguo del mundo."]):
    text_l(d, L, 2290 + i * 120, line, IT(96, "Medium Italic"), PINK_L + (255,))
# llamada a la acción sobre la salida de regalos
# centrado sobre la boca de salida (x = -0.075 m en el modelo -> 43 + 0.525 * 1808 = 992 px)
SALIDA_CX = 992
text_c(d, SALIDA_CX, 3145, "TU REGALO SALE POR AQUÍ", XB(70), WHITE + (255,), track=6)
# nieve acumulada en la base
pts = [(x0, y1)]
for i in range(0, 41):
    xx = x0 + (x1 - x0) * i / 40
    pts.append((xx, 4080 + 50 * math.sin(i * 1.3) + 35 * math.sin(i * 0.47)))
pts += [(x1, y1)]
d.polygon(pts, fill=WHITE + (255,))
text_c(d, cx, 4260, "samplia.com  ·  Turning tryers into buyers", SB(62), RED_D + (255,), track=4)
save(shadow(fr), "frontal_le_hemos_copiado_una_idea")

# 6 · LATERAL DERECHO: el remate de la felicitación -------------------------------------
rt = new(); d = ImageDraw.Draw(rt)
x0, y0, x1, y1 = RIGHT; L = x0 + 170
text_l(d, L, 930, "CONCLUSIÓN FINAL DEL INFORME", BD(62), PINK_L + (255,), track=10)
d.line((L, 1035, x1 - 170, 1035), fill=WHITE + (140,), width=6)
y = 1120
for s, fnt in [("Hay que", XB(205)), ("reconocer", XB(205)), ("que", XB(205)), ("el tío", IT(225, "ExtraBold Italic")),
               ("sabe de", XB(205)), ("sampling.", XB(205))]:
    text_l(d, L, y, s, fnt, WHITE + (255,)); y += 232
# isotipo grande bajo la cinta
put(rt, iso, (x0 + x1) / 2 - 330, zy(BAND_Z0) + 180, 660)
pts = [(x0, y1)] + [(x0 + (x1 - x0) * i / 30, 4120 + 45 * math.sin(i * 1.7)) for i in range(31)] + [(x1, y1)]
d.polygon(pts, fill=WHITE + (255,))
save(shadow(rt), "lateral_derecho_el_tio_sabe_de_sampling")

# 7 · LATERAL IZQUIERDO: el expediente del competidor ------------------------------------
lf = new(); d = ImageDraw.Draw(lf)
x0, y0, x1, y1 = LEFT; L = x0 + 170
text_l(d, L, 420, "EXPEDIENTE Nº 24/12", BD(72), PINK_L + (255,), track=12)
text_l(d, L, 520, "Dpto. Inteligencia Competitiva", IT(70, "Medium Italic"), WHITE + (230,))
d.line((L, 640, x1 - 170, 640), fill=WHITE + (140,), width=6)
items = [("01", "Segmenta", "a su público."), ("02", "Personaliza", "cada entrega."), ("03", "Genera", "expectación."),
         ("04", "Engagement", "extraordinario."), ("05", "Sorprende", "desde el s. IV.")]
y = 760
for n, a, b in items:
    text_l(d, L, y, n, XB(120), PINK_L + (255,))
    text_l(d, L + 210, y - 6, a, XB(120), WHITE + (255,))
    text_l(d, L + 210, y + 128, b, IT(92, "Medium Italic"), WHITE + (235,))
    y += 330
# sello IDENTIFICADO (girado)
st = Image.new("RGBA", (1500, 520), (0, 0, 0, 0)); sd = ImageDraw.Draw(st)
sd.rounded_rectangle((20, 20, 1480, 500), radius=40, outline=WHITE + (255,), width=26)
sd.rounded_rectangle((60, 60, 1440, 460), radius=26, outline=WHITE + (255,), width=8)
text_c(sd, 750, 110, "IDENTIFICADO", XB(168), WHITE + (255,), track=6)
text_c(sd, 750, 345, "CEO · EN ACTIVO DESDE EL S. IV", BD(66), WHITE + (255,), track=8)
st = st.rotate(9, expand=True, resample=Image.BICUBIC)
lf.alpha_composite(st.resize((1300, st.height * 1300 // st.width), Image.LANCZOS), (x0 + 250, zy(BAND_Z0) + 260))
pts = [(x0, y1)] + [(x0 + (x1 - x0) * i / 30, 4110 + 50 * math.sin(i * 1.1)) for i in range(31)] + [(x1, y1)]
d.polygon(pts, fill=WHITE + (255,))
save(shadow(lf), "lateral_izquierdo_expediente")

# 8 · TRASERA: ¡Feliz Navidad! ------------------------------------------------------------
bk = new(); d = ImageDraw.Draw(bk)
x0, y0, x1, y1 = BACK; cx = (x0 + x1) / 2
put(bk, iso, cx - 300, 900, 600)
text_c(d, cx, 1650, "¡Feliz", XB(300), WHITE + (255,))
text_c(d, cx, 1960, "Navidad!", IT(300, "ExtraBold Italic"), WHITE + (255,))
# cierre del capítulo 2 (briefing, p. 7)
text_c(d, cx, zy(BAND_Z0) + 230, "Papá Noel volverá en diciembre.", IT(96, "Medium Italic"), PINK_L + (255,))
text_c(d, cx, zy(BAND_Z0) + 360, "Nosotros estamos aquí", IT(104, "ExtraBold Italic"), WHITE + (255,))
text_c(d, cx, zy(BAND_Z0) + 480, "todo el año.", IT(104, "ExtraBold Italic"), WHITE + (255,))
put(bk, wm_white, cx - 380, zy(BAND_Z0) + 700, 760)
pts = [(x0, y1)] + [(x0 + (x1 - x0) * i / 30, 4100 + 50 * math.sin(i * 0.9)) for i in range(31)] + [(x1, y1)]
d.polygon(pts, fill=WHITE + (255,))
save(shadow(bk), "trasera_feliz_navidad")

# 9 · TECHO: nieve ------------------------------------------------------------------------
tp = new(); d = ImageDraw.Draw(tp)
d.rectangle(TOP, fill=WHITE + (255,))
for i in range(700):
    x = rnd.uniform(TOP[0], TOP[2]); y = rnd.uniform(TOP[1], TOP[3]); r = rnd.choice([4, 6, 9])
    d.ellipse((x - r, y - r, x + r, y + r), fill=PINK_L + (255,))
# la rejilla de ventilación de la trasera (lamas) apunta a este punto de la plantilla: nieve, no rayas rosas
d.rectangle((880, 6405, 1880, 6460), fill=WHITE + (255,))
save(tp, "techo_nieve")

# ---- compuesto final ----
comp = Image.new("RGBA", (W, W))
for name, p in layers:
    comp.alpha_composite(Image.open(p))
comp = comp.convert("RGB")
comp.save(OUT + "/textura_maquina_navidad_8k.png")
comp.resize((4096, 4096), Image.LANCZOS).save(OUT + "/textura_maquina_navidad_4k.jpg", quality=90)
comp.resize((1024, 1024), Image.LANCZOS).save(OUT + "/preview_1k.jpg", quality=85)
print("\n".join(n for n, _ in layers))
