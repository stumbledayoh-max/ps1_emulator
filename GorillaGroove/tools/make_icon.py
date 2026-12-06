#!/usr/bin/env python3
"""Gera o ícone oficial do Gorilla Groove (512x512 + 256) e o icon.svg do Godot."""
from PIL import Image, ImageDraw, ImageFont
import math, os

OUT = os.path.join(os.path.dirname(__file__), "..")

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def make_icon(size=512):
    img = Image.new("RGB", (size, size), (10, 30, 22))
    d = ImageDraw.Draw(img, "RGBA")
    # fundo gradiente selva (verde escuro -> azul noite)
    top, bot = (8, 24, 40), (18, 64, 38)
    for y in range(size):
        d.line([(0, y), (size, y)], fill=lerp(top, bot, y / size))
    # folhas decorativas (círculos verdes translúcidos nos cantos)
    for (cx, cy, r, c) in [(40, 60, 90, (30, 110, 60, 90)), (size-30, 80, 110, (20, 90, 70, 80)),
                            (60, size-40, 100, (24, 100, 55, 80)), (size-50, size-30, 90, (35, 120, 65, 90))]:
        d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=c)
    # lua
    d.ellipse([size*0.68, size*0.06, size*0.86, size*0.24], fill=(240, 240, 210, 255))
    d.ellipse([size*0.72, size*0.08, size*0.82, size*0.20], fill=(210, 215, 180, 255))

    cx, cy = size // 2, int(size * 0.54)
    R = size * 0.34  # raio da cabeça
    # orelhas
    for sx in (-1, 1):
        ex = cx + sx * R * 0.95
        d.ellipse([ex - R*0.22, cy - R*0.30, ex + R*0.22, cy + R*0.14], fill=(25, 25, 28, 255))
        d.ellipse([ex - R*0.12, cy - R*0.20, ex + R*0.12, cy + R*0.04], fill=(200, 195, 190, 255))
    # cabeça preta
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(22, 22, 26, 255))
    # máscara facial clara (formato de coração de gorila)
    fw, fh = R * 0.62, R * 0.78
    d.ellipse([cx - fw, cy - fh * 0.55, cx + fw, cy + fh * 0.75], fill=(205, 198, 190, 255))
    # focinho
    d.rounded_rectangle([cx - fw*0.42, cy + fh*0.18, cx + fw*0.42, cy + fh*0.72],
                        radius=int(fw*0.2), fill=(190, 182, 174, 255))
    # olhos grandes estilo Gorilla Tag
    for sx in (-1, 1):
        ex, ey = cx + sx * fw * 0.48, cy - fh * 0.18
        d.ellipse([ex - fw*0.30, ey - fw*0.34, ex + fw*0.30, ey + fw*0.34], fill=(255, 255, 255, 255))
        d.ellipse([ex - fw*0.17, ey - fw*0.20, ex + fw*0.17, ey + fw*0.20], fill=(10, 10, 12, 255))
        d.ellipse([ex - fw*0.06, ey - fw*0.10, ex + fw*0.02, ey - fw*0.02], fill=(255, 255, 255, 255))
    # boca
    d.arc([cx - fw*0.28, cy + fh*0.30, cx + fw*0.28, cy + fh*0.62], 20, 160, fill=(60, 55, 52, 255), width=max(3, size//90))
    # barriga clara embaixo (como na capa)
    d.ellipse([cx - R*0.55, cy + R*0.72, cx + R*0.55, cy + R*1.25], fill=(205, 198, 190, 255))
    # braço roxo (referência ao gorila roxo da capa) entrando pela direita
    d.line([(cx + R*0.75, cy + R*0.55), (cx + R*1.35, cy + R*0.15)], fill=(150, 30, 220, 255), width=int(R*0.34))
    d.ellipse([cx + R*1.22, cy - R*0.02, cx + R*1.48, cy + R*0.24], fill=(150, 30, 220, 255))
    # borda arredondada estilo ícone de app
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, size, size], radius=int(size*0.18), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out

for size, name in [(512, "icon.png"), (256, "icon-256.png")]:
    make_icon(size).save(os.path.join(OUT, name))
    make_icon(size).save(os.path.join(OUT, "godot", name))
    make_icon(size).save(os.path.join(OUT, "web", name))
print("icones gerados")

# icon.svg para o Godot (vetor simples do rosto do gorila)
svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#081828"/><stop offset="1" stop-color="#124026"/></linearGradient></defs>
<rect width="512" height="512" rx="92" fill="url(#bg)"/>
<circle cx="392" cy="72" r="46" fill="#f0f0d2"/>
<ellipse cx="256" cy="276" rx="174" ry="174" fill="#16161a"/>
<ellipse cx="82" cy="276" rx="42" ry="48" fill="#16161a"/><ellipse cx="430" cy="276" rx="42" ry="48" fill="#16161a"/>
<ellipse cx="82" cy="276" rx="24" ry="28" fill="#c8c3be"/><ellipse cx="430" cy="276" rx="24" ry="28" fill="#c8c3be"/>
<ellipse cx="256" cy="296" rx="108" ry="136" fill="#cdc6be"/>
<rect x="210" y="330" width="92" height="86" rx="24" fill="#beb6ae"/>
<circle cx="204" cy="250" r="34" fill="#fff"/><circle cx="308" cy="250" r="34" fill="#fff"/>
<circle cx="204" cy="252" r="19" fill="#0a0a0c"/><circle cx="308" cy="252" r="19" fill="#0a0a0c"/>
<path d="M 228 372 Q 256 392 284 372" stroke="#3c3734" stroke-width="8" fill="none" stroke-linecap="round"/>
<path d="M 380 380 L 500 300" stroke="#961edc" stroke-width="52" stroke-linecap="round"/>
</svg>'''
open(os.path.join(OUT, "godot", "icon.svg"), "w").write(svg)
print("icon.svg gerado")
