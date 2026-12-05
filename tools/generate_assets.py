#!/usr/bin/env python3
"""
Generate hyper-authentic PlayStation 5 System Software UI assets for BOTH:
  - Native PSP MIPS GU Executable (480x272)
  - Interactive Web Preview (960x544)

Every detail is modeled directly on real PS5 firmware screenshots (zero installed games):
  1. Boot Screen: Diagonal warm champagne-gold sunbeam from top-left, soft slate mist
     at bottom-left, delicate diagonal bokeh stream, solid crisp white PS button disc
     with official PlayStation Family Mark + thin translucent outer halo ring.
  2. Home / Welcome Hub: Signature PS5 silver-blue 3D silk wave ribbon across upper-right,
     official PlayStation Store blue bag, Welcome 2x2 sacred-symbols grid (□ △ ✕ ○),
     PlayStation Plus golden 3D cross, Media Gallery camera-screen glyph, Remote Play,
     and Game Library 6-square + controller glyph.
  3. Control Center: Authentic white vector icons (Home, Switcher, Notifications bell,
     Game Base party, Music note, Sound speaker, Mic, DualSense controller, Profile, Power)
     — NO text abbreviations!
  4. Settings Menu: Authentic crisp white category icons (Network globe, Users, System cube,
     Storage cylinder, Sound speaker, Screen & Video monitor, Accessories DualSense).
"""
import math
import os
import random
import struct
import wave
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_PSP = os.path.join(ROOT, "psp_homebrew", "assets")
AUDIO_PSP = os.path.join(ROOT, "psp_homebrew", "audio")
WEB_ASSETS = os.path.join(ROOT, "web", "assets")
INTER_TTF = os.path.join(ROOT, "tools", "fonts", "InterVariable.ttf")

os.makedirs(ASSETS_PSP, exist_ok=True)
os.makedirs(AUDIO_PSP, exist_ok=True)
os.makedirs(WEB_ASSETS, exist_ok=True)


def get_font(size=14, weight=400):
    if os.path.exists(INTER_TTF):
        f = ImageFont.truetype(INTER_TTF, size)
        try:
            f.set_variation_by_axes([max(14, min(32, size)), weight])
        except Exception:
            pass
        return f
    fallback = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if weight >= 600 else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(fallback, size)


def save_both(img_lo, filename, img_hi=None):
    img_lo.save(os.path.join(ASSETS_PSP, filename), "PNG", optimize=True)
    (img_hi if img_hi is not None else img_lo).save(os.path.join(WEB_ASSETS, filename), "PNG", optimize=True)


def draw_ps_family_logo(img, cx, cy, scale, color=(16, 20, 30, 255)):
    """
    Draw the exact official PlayStation Family Mark (standing 'P' + flat perspective 'S' underneath)
    using 6x supersampled vector geometry.
    """
    ss = 6
    w, h = img.size
    layer = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    sc = scale * ss
    ox = cx * ss
    oy = cy * ss

    # Vertical stem of 'P'
    stem_l = ox - 0.14 * sc
    stem_r = ox + 0.04 * sc
    stem_t = oy - 0.44 * sc
    stem_b = oy + 0.39 * sc
    d.polygon([
        (stem_l, stem_t + 0.05 * sc),
        (stem_r, stem_t),
        (stem_r, stem_b),
        (stem_l, stem_b + 0.04 * sc)
    ], fill=color)

    # 3D loop of 'P'
    d.pieslice(
        (ox - 0.12 * sc, stem_t, ox + 0.38 * sc, oy + 0.05 * sc),
        start=-90, end=90, fill=color
    )
    cut = Image.new("L", (w * ss, h * ss), 0)
    cd = ImageDraw.Draw(cut)
    cd.pieslice(
        (ox + 0.02 * sc, stem_t + 0.11 * sc, ox + 0.21 * sc, oy - 0.06 * sc),
        start=-90, end=90, fill=255
    )
    empty = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    layer = Image.composite(empty, layer, cut)
    d = ImageDraw.Draw(layer)

    # Flat perspective 'S' ribbon weaving behind & in front at the base
    d.polygon([
        (ox - 0.50 * sc, oy + 0.21 * sc),
        (ox - 0.18 * sc, oy + 0.10 * sc),
        (ox - 0.18 * sc, oy + 0.19 * sc),
        (ox - 0.35 * sc, oy + 0.25 * sc),
        (ox - 0.18 * sc, oy + 0.31 * sc),
        (ox - 0.18 * sc, oy + 0.40 * sc),
        (ox - 0.52 * sc, oy + 0.29 * sc),
    ], fill=color)

    d.polygon([
        (ox + 0.08 * sc, oy + 0.14 * sc),
        (ox + 0.50 * sc, oy + 0.25 * sc),
        (ox + 0.52 * sc, oy + 0.33 * sc),
        (ox + 0.08 * sc, oy + 0.44 * sc),
        (ox + 0.08 * sc, oy + 0.35 * sc),
        (ox + 0.35 * sc, oy + 0.29 * sc),
        (ox + 0.08 * sc, oy + 0.22 * sc),
    ], fill=color)

    layer = layer.resize((w, h), Image.Resampling.LANCZOS)
    return Image.alpha_composite(img.convert("RGBA"), layer)


def build_ps_boot_circle():
    """
    Authentic PS5 Boot Screen Button:
      - Large delicate 1px translucent outer ring (radius ~48% of canvas)
      - Subtle inner aura glow
      - Crisp solid white central disc (radius ~26% of canvas) with dark PlayStation logo cutout!
    Matches real PS5 boot screen proportions 1:1.
    """
    for sz, out_dir in [(76, ASSETS_PSP), (168, WEB_ASSETS)]:
        ss = 4
        big = sz * ss
        im = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)

        c = big / 2.0
        # Soft radial halo inside the outer ring
        r_outer = big * 0.46
        for rad in range(int(r_outer), 4, -4):
            t = 1.0 - (rad / r_outer)
            a = int(28 * (t ** 1.6))
            d.ellipse((c - rad, c - rad, c + rad, c + rad), fill=(225, 232, 248, a))

        # Delicate 1.2px translucent white outer circle (real PS5 style!)
        ring_w = max(4, int(ss * 1.25))
        d.ellipse((c - r_outer, c - r_outer, c + r_outer, c + r_outer), outline=(255, 255, 255, 135), width=ring_w)

        # Crisp solid white center PS button disc (~54% of outer ring diameter)
        r_disc = big * 0.245
        d.ellipse((c - r_disc, c - r_disc, c + r_disc, c + r_disc), fill=(252, 253, 255, 255))

        im = im.resize((sz, sz), Image.Resampling.LANCZOS)
        # Cut/draw PlayStation family mark cleanly inside the white center disc
        im = draw_ps_family_logo(im, sz * 0.50, sz * 0.495, sz * 0.33, color=(15, 17, 24, 255))
        im.save(os.path.join(out_dir, "ps_boot_btn.png"), "PNG", optimize=True)


def add_ps5_silk_wave_ribbon(base_rgba):
    """
    Draw the iconic PS5 upper-right translucent 3D silver-blue silk wave ribbon
    seen across the PS5 Home Screen!
    """
    w, h = base_rgba.size
    ribbon = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ribbon)

    # Flowing S-curve wave bands across top/upper-middle
    for band in range(3):
        pts_top = []
        pts_bot = []
        steps = 64
        for i in range(steps + 1):
            t = i / steps
            x = int(t * w)
            # Sweeping wave peaking around x=0.72w and dipping gently around x=0.22w
            wave_y = (
                h * (0.23 - 0.04 * band)
                + math.sin(t * math.pi * 1.85 + 0.45 + band * 0.35) * (h * 0.075)
                - (t ** 1.7) * (h * 0.08)
            )
            thickness = h * (0.025 + 0.045 * (t ** 1.2))
            pts_top.append((x, int(wave_y)))
            pts_bot.append((x, int(wave_y + thickness)))

        poly = pts_top + list(reversed(pts_bot))
        cols = [
            (195, 218, 255, 34),
            (130, 175, 245, 26),
            (235, 244, 255, 22),
        ]
        rd.polygon(poly, fill=cols[band])

        # Bright specular edge highlight along the crest of the silk ribbon
        for i in range(len(pts_top) - 1):
            t = i / steps
            a = int(85 * (0.25 + 0.75 * (t ** 1.3)))
            rd.line([pts_top[i], pts_top[i + 1]], fill=(235, 245, 255, a), width=max(1, h // 220))

    ribbon = ribbon.filter(ImageFilter.GaussianBlur(max(2, h // 110)))
    return Image.alpha_composite(base_rgba, ribbon)


def make_boot_and_settings_bg(w, h, with_bokeh=True, seed=101):
    """
    Authentic PS5 Boot / Login / Settings dark background:
      - Deep obsidian black-navy canvas (#08090F -> #04050A)
      - Diagonal volumetric warm champagne sunbeams radiating from top-left (-30, -30)
      - Soft cool-slate mist glow at bottom-left
      - Sweeping diagonal stream of warm golden bokeh particles (bottom-left -> center-right)
    """
    random.seed(seed)
    base = Image.new("RGBA", (w, h), (6, 7, 12, 255))
    px = base.load()
    for y in range(h):
        ty = y / max(1, h - 1)
        for x in range(w):
            tx = x / max(1, w - 1)
            # Subtle radial warmth near top-left
            dist_tl = math.hypot(tx * 1.1, ty * 1.3)
            warm = max(0.0, 1.0 - dist_tl * 1.15) ** 2.2
            # Subtle cool mist near bottom-left
            dist_bl = math.hypot((tx - 0.16) * 1.2, (ty - 0.95) * 2.1)
            mist = max(0.0, 1.0 - dist_bl * 1.25) ** 2.0

            r = int(6 + 68 * warm + 28 * mist)
            g = int(7 + 56 * warm + 34 * mist)
            b = int(12 + 44 * warm + 46 * mist)
            px[x, y] = (min(255, r), min(255, g), min(255, b), 255)

    # Diagonal sunbeam shafts from top-left corner (like real PS5 startup!)
    rays = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rays)
    ox, oy = int(-w * 0.06), int(-h * 0.12)
    ray_angles = [18, 27, 36, 46, 57, 68]
    for ang in ray_angles:
        rad1 = math.radians(ang - 3.2)
        rad2 = math.radians(ang + 3.2)
        length = w * 1.15
        p1 = (ox, oy)
        p2 = (ox + math.cos(rad1) * length, oy + math.sin(rad1) * length)
        p3 = (ox + math.cos(rad2) * length, oy + math.sin(rad2) * length)
        rd.polygon([p1, p2, p3], fill=(248, 220, 182, 22))
    rays = rays.filter(ImageFilter.GaussianBlur(max(10, w // 36)))
    base = Image.alpha_composite(base, rays)

    if with_bokeh:
        bokeh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        kd = ImageDraw.Draw(bokeh)
        # Curved stream rising from bottom-left (y~0.85h) across center (y~0.56h) to right (y~0.44h)
        for i in range(190):
            tx = random.uniform(0.02, 0.98)
            center_y = 0.82 - 0.38 * (tx ** 0.78) + 0.04 * math.sin(tx * 5.0)
            spread = 0.14 + 0.08 * math.sin(tx * math.pi)
            ty = center_y + random.gauss(0, spread * 0.52)
            if not (0.14 <= ty <= 0.98):
                continue
            bx = int(tx * w)
            by = int(ty * h)
            size_roll = random.random()
            if size_roll < 0.72:
                br = max(1, int(w * random.uniform(0.0012, 0.0028)))
                ba = random.randint(65, 195)
            elif size_roll < 0.93:
                br = max(2, int(w * random.uniform(0.0035, 0.0065)))
                ba = random.randint(38, 120)
            else:
                br = max(4, int(w * random.uniform(0.008, 0.014)))
                ba = random.randint(20, 68)
            col = random.choice([
                (255, 224, 172, ba),
                (255, 204, 140, ba),
                (255, 246, 226, ba),
            ])
            kd.ellipse((bx - br, by - br, bx + br, by + br), fill=col)
        bokeh = bokeh.filter(ImageFilter.GaussianBlur(max(1, w // 640)))
        base = Image.alpha_composite(base, bokeh)

    return base.convert("RGB")


def build_clean_backgrounds():
    # 1. Boot & Login Background (exact diagonal sunbeams + golden bokeh stream)
    boot_hi = make_boot_and_settings_bg(960, 544, with_bokeh=True, seed=101)
    save_both(boot_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_boot.png", boot_hi)

    # 2. Settings Background (clean top-left warm spotlight on deep obsidian, NO bokeh clutter — exact match to real PS5 Settings!)
    settings_hi = make_boot_and_settings_bg(960, 544, with_bokeh=False, seed=102)
    save_both(settings_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_settings.png", settings_hi)

    # 3. Welcome / Home Hub Background (Deep midnight PlayStation cosmos + upper-right 3D silk wave ribbon!)
    home_hi = Image.new("RGBA", (960, 544), (5, 8, 18, 255))
    px = home_hi.load()
    for y in range(544):
        ty = y / 543.0
        for x in range(960):
            tx = x / 959.0
            # Subtle deep PlayStation sapphire-indigo aura on upper right, pure dark obsidian on bottom/left for high-contrast widgets
            glow = max(0.0, 1.0 - math.hypot((tx - 0.72) * 1.15, (ty - 0.24) * 1.55)) ** 2.0
            r = int(5 + 14 * glow)
            g = int(7 + 34 * glow)
            b = int(15 + 82 * glow)
            px[x, y] = (r, g, b, 255)
    home_hi = add_ps5_silk_wave_ribbon(home_hi).convert("RGB")
    save_both(home_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_home.png", home_hi)

    # 4. PlayStation Store Tab Background (Rich Royal Blue + Lit 3D Sacred Shapes + PS5 Silk Wave Ribbon!)
    store_hi = Image.new("RGBA", (960, 544), (6, 18, 56, 255))
    spx = store_hi.load()
    for y in range(544):
        ty = y / 543.0
        for x in range(960):
            tx = x / 959.0
            glow = max(0.0, 1.0 - math.hypot((tx - 0.68) * 0.95, (ty - 0.36) * 1.15)) ** 1.5
            r = int(4 + 10 * glow)
            g = int(12 + 78 * glow)
            b = int(38 + 168 * glow)
            spx[x, y] = (r, g, b, 255)
    # Supersampled 3D PlayStation Sacred Shapes with specular rim lighting & drop shadows (like real PS Store!)
    shapes = Image.new("RGBA", (1920, 1088), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shapes)
    # Ambient blue-cyan glow behind shapes
    for rad in range(380, 20, -20):
        a = int(36 * ((1 - rad / 380) ** 2))
        sd.ellipse((1340 - rad, 480 - rad, 1340 + rad, 480 + rad), fill=(35, 165, 255, a))

    # 3D Torus Circle on right (shadow -> Cobalt body -> gold/cyan specular inner rim)
    sd.ellipse((1340, 420, 1710, 790), outline=(4, 16, 52, 160), width=62)
    sd.ellipse((1324, 400, 1694, 770), outline=(14, 92, 228, 235), width=56)
    sd.arc((1324, 400, 1694, 770), start=200, end=355, fill=(95, 195, 255, 210), width=12)
    sd.ellipse((1354, 430, 1664, 740), outline=(235, 195, 115, 135), width=5)

    # 3D Extruded Cross (center-bottom-right, NO outline overlap!)
    cx_arm1 = [(930, 620), (985, 565), (1245, 825), (1190, 880)]
    cx_arm2 = [(1190, 565), (1245, 620), (985, 880), (930, 825)]
    for poly in (cx_arm1, cx_arm2):
        sh = [(x + 14, y + 18) for x, y in poly]
        sd.polygon(sh, fill=(3, 12, 42, 145))
    for poly in (cx_arm1, cx_arm2):
        sd.polygon(poly, fill=(10, 64, 178, 240))
    sd.line([cx_arm1[0], cx_arm1[1]], fill=(88, 185, 255, 200), width=6)
    sd.line([cx_arm2[0], cx_arm2[3]], fill=(88, 185, 255, 180), width=6)

    # 3D Tilted Square floating upper-center-right
    sq_outer = [(1030, 225), (1255, 255), (1220, 425), (995, 395)]
    sq_inner = [(1072, 263), (1210, 282), (1186, 390), (1048, 371)]
    sq_mask = Image.new("L", (1920, 1088), 0)
    smd = ImageDraw.Draw(sq_mask)
    smd.polygon(sq_outer, fill=235)
    smd.polygon(sq_inner, fill=0)
    sq_layer = Image.new("RGBA", (1920, 1088), (18, 104, 235, 255))
    shapes.paste(sq_layer, (0, 0), sq_mask)
    sd.line([sq_outer[0], sq_outer[1]], fill=(120, 210, 255, 215), width=6)

    shapes = shapes.resize((960, 544), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    store_hi = Image.alpha_composite(store_hi, shapes)
    store_hi = add_ps5_silk_wave_ribbon(store_hi).convert("RGB")
    save_both(store_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_store.png", store_hi)

    # 5. PlayStation Plus Tab Background (Deep obsidian + warm golden silk wave + subtle golden Plus emblem)
    plus_hi = Image.new("RGBA", (960, 544), (10, 10, 14, 255))
    ppx = plus_hi.load()
    for y in range(544):
        ty = y / 543.0
        for x in range(960):
            tx = x / 959.0
            glow = max(0.0, 1.0 - math.hypot((tx - 0.68) * 1.1, (ty - 0.38) * 1.3)) ** 1.8
            r = int(8 + 78 * glow)
            g = int(8 + 60 * glow)
            b = int(12 + 12 * glow)
            ppx[x, y] = (r, g, b, 255)
    pshape = Image.new("RGBA", (960, 544), (0, 0, 0, 0))
    psd = ImageDraw.Draw(pshape)
    psd.rounded_rectangle((685, 180, 745, 380), radius=10, fill=(245, 196, 24, 65))
    psd.rounded_rectangle((615, 250, 815, 310), radius=10, fill=(245, 196, 24, 65))
    pshape = pshape.filter(ImageFilter.GaussianBlur(2.0))
    plus_hi = add_ps5_silk_wave_ribbon(Image.alpha_composite(plus_hi, pshape)).convert("RGB")
    save_both(plus_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_plus.png", plus_hi)

    # 6. Media Tab Background (Deep Midnight Slate + Silk Wave Ribbon)
    media_hi = Image.new("RGBA", (960, 544), (7, 11, 24, 255))
    mpx = media_hi.load()
    for y in range(544):
        ty = y / 543.0
        for x in range(960):
            tx = x / 959.0
            glow = max(0.0, 1.0 - math.hypot((tx - 0.66) * 1.1, (ty - 0.32) * 1.35)) ** 1.9
            r = int(6 + 26 * glow)
            g = int(10 + 46 * glow)
            b = int(20 + 96 * glow)
            mpx[x, y] = (r, g, b, 255)
    media_hi = add_ps5_silk_wave_ribbon(media_hi).convert("RGB")
    save_both(media_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_media.png", media_hi)


def round_tile(im, size, radius, border_rgba=None):
    im = im.resize((size, size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (size * 4, size * 4), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=radius * 4, fill=255)
    mask = mask.resize((size, size), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    if border_rgba:
        bd = ImageDraw.Draw(out)
        bd.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, outline=border_rgba, width=1)
    return out


def make_system_tile(name, draw_fn):
    """
    Render authentic dark frosted-glass PS5 top-row tiles!
    Notice in real PS5 screenshots:
      - Unfocused tile: 30x30 (rounded 7px), subtle dark smoked glass
      - Focused tile:   50x50 (rounded 11px), expands downward & outward with crisp border
    """
    canvas = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    for y in range(200):
        t = y / 199.0
        r = int(22 + (11 - 22) * t)
        g = int(26 + (14 - 26) * t)
        b = int(38 + (22 - 38) * t)
        d.line((0, y, 199, y), fill=(r, g, b, 232))
    draw_fn(canvas, d)

    web_ic = round_tile(canvas, 104, 22, (255, 255, 255, 34))
    psp_lg = round_tile(canvas, 50, 11, (255, 255, 255, 45))
    psp_sm = round_tile(canvas, 30, 7, (255, 255, 255, 24))

    web_ic.save(os.path.join(WEB_ASSETS, f"sys_{name}.png"), "PNG", optimize=True)
    psp_lg.save(os.path.join(ASSETS_PSP, f"sys_{name}_lg.png"), "PNG", optimize=True)
    psp_sm.save(os.path.join(ASSETS_PSP, f"sys_{name}_sm.png"), "PNG", optimize=True)


def build_system_tiles():
    # 1. PlayStation Plus (Official 3D Golden Plus Cross — leftmost icon on real PS5!)
    def d_plus(im, d):
        # Subtle shadow + golden cross with warm highlight
        d.rounded_rectangle((84, 48, 116, 152), radius=6, fill=(224, 172, 12, 255))
        d.rounded_rectangle((48, 84, 152, 116), radius=6, fill=(248, 202, 22, 255))
        d.rounded_rectangle((86, 50, 114, 104), radius=5, fill=(255, 222, 68, 255))
    make_system_tile("plus", d_plus)

    # 2. PlayStation Store (Official Blue Shopping Bag with golden/orange handle & white PS mark!)
    def d_store(im, d):
        d.arc((76, 42, 124, 88), start=180, end=0, fill=(245, 178, 38, 255), width=9)
        d.polygon([(56, 68), (144, 68), (150, 152), (50, 152)], fill=(0, 122, 235, 255))
        d.polygon([(56, 68), (144, 68), (140, 82), (56, 82)], fill=(38, 158, 255, 255))
        res = draw_ps_family_logo(im, 100, 113, 52, color=(255, 255, 255, 255))
        im.paste(res, (0, 0))
    make_system_tile("store", d_store)

    # 3. Welcome Hub (EXACT 2x2 Sacred PlayStation Symbols Grid from real PS5:
    #    Top-Left = Square □, Top-Right = Triangle △, Bottom-Left = Cross ✕, Bottom-Right = Circle ○!)
    def d_welcome(im, d):
        w_col = (255, 255, 255, 250)
        sw = 9
        # Top-Left: Square (center 73, 73)
        d.rectangle((53, 53, 93, 93), outline=w_col, width=sw)
        # Top-Right: Triangle (center 127, 73)
        d.polygon([(127, 51), (149, 92), (105, 92)], outline=w_col, width=sw)
        # Bottom-Left: Cross X (center 73, 127)
        d.line((54, 108, 92, 146), fill=w_col, width=sw)
        d.line((92, 108, 54, 146), fill=w_col, width=sw)
        # Bottom-Right: Circle O (center 127, 127)
        d.ellipse((106, 106, 148, 148), outline=w_col, width=sw)
    make_system_tile("explore", d_welcome)

    # 4. Media Gallery (EXACT PS5 screen rectangle + bottom-right solid white camera badge!)
    def d_gallery(im, d):
        w_col = (255, 255, 255, 250)
        d.rounded_rectangle((40, 54, 138, 126), radius=9, outline=w_col, width=7)
        # Clear dark cutout around camera badge
        d.rounded_rectangle((82, 86, 162, 146), radius=10, fill=(16, 20, 30, 255))
        d.rounded_rectangle((88, 94, 156, 140), radius=8, fill=w_col)
        d.polygon([(108, 94), (114, 85), (130, 85), (136, 94)], fill=w_col)
        d.ellipse((111, 106, 133, 128), fill=(16, 20, 30, 255))
    make_system_tile("gallery", d_gallery)

    # 5. Remote Play (Screen + glowing DualSense controller silhouette)
    def d_remote(im, d):
        w_col = (255, 255, 255, 248)
        d.rounded_rectangle((44, 48, 156, 114), radius=9, outline=w_col, width=6)
        d.arc((82, 64, 118, 98), start=210, end=330, fill=w_col, width=5)
        d.ellipse((96, 78, 104, 86), fill=w_col)
        # Controller silhouette in front bottom
        d.rounded_rectangle((64, 106, 136, 142), radius=15, fill=w_col)
        d.polygon([(66, 124), (56, 152), (80, 140)], fill=w_col)
        d.polygon([(134, 124), (144, 152), (120, 140)], fill=w_col)
    make_system_tile("remote", d_remote)

    # 6. Game Library (EXACT 3x2 vertical bars/squares + controller silhouette in bottom-right!)
    def d_library(im, d):
        w_col = (255, 255, 255, 248)
        for gx in range(3):
            for gy in range(2):
                if gx == 2 and gy == 1:
                    continue
                x0 = 50 + gx * 34
                y0 = 48 + gy * 34
                d.rounded_rectangle((x0, y0, x0 + 24, y0 + 24), radius=4, fill=w_col)
        # Small controller at bottom-right
        d.rounded_rectangle((96, 108, 152, 138), radius=12, fill=w_col)
        d.polygon([(98, 124), (90, 148), (112, 136)], fill=w_col)
        d.polygon([(150, 124), (158, 148), (136, 136)], fill=w_col)
    make_system_tile("library", d_library)

    # 7. TV & Video
    def d_tv(im, d):
        w_col = (255, 255, 255, 248)
        d.rounded_rectangle((42, 52, 158, 128), radius=10, outline=w_col, width=7)
        d.line((76, 144, 124, 144), fill=w_col, width=7)
        d.polygon([(88, 74), (88, 106), (118, 90)], fill=w_col)
    make_system_tile("tv", d_tv)

    # 8. Music
    def d_music(im, d):
        w_col = (255, 255, 255, 248)
        d.line((82, 56, 138, 46), fill=w_col, width=10)
        d.line((82, 56, 82, 132), fill=w_col, width=8)
        d.line((138, 46, 138, 122), fill=w_col, width=8)
        d.ellipse((54, 116, 88, 146), fill=w_col)
        d.ellipse((110, 106, 144, 136), fill=w_col)
    make_system_tile("music", d_music)

    # 9. All Apps Library
    def d_apps(im, d):
        w_col = (255, 255, 255, 245)
        for gx in range(3):
            for gy in range(3):
                x0 = 50 + gx * 36
                y0 = 50 + gy * 36
                d.rounded_rectangle((x0, y0, x0 + 24, y0 + 24), radius=5, fill=w_col)
    make_system_tile("apps", d_apps)

    # 10. Official PS5 User Avatar (Vibrant Astro-inspired cyan/blue gradient circle + crisp white portrait)
    for sz, out_dir in [(20, ASSETS_PSP), (56, WEB_ASSETS)]:
        av = Image.new("RGBA", (sz * 4, sz * 4), (0, 0, 0, 0))
        ad = ImageDraw.Draw(av)
        big = sz * 4
        ad.ellipse((2, 2, big - 3, big - 3), fill=(32, 92, 196, 255), outline=(255, 255, 255, 230), width=max(3, sz // 5))
        c = big // 2
        rh = int(big * 0.17)
        ad.ellipse((c - rh, int(big * 0.22), c + rh, int(big * 0.22) + rh * 2), fill=(255, 255, 255, 255))
        ad.pieslice((int(big * 0.18), int(big * 0.58), int(big * 0.82), int(big * 1.12)), start=180, end=0, fill=(255, 255, 255, 255))
        av = av.resize((sz, sz), Image.Resampling.LANCZOS)
        av.save(os.path.join(out_dir, "avatar.png"), "PNG", optimize=True)


def build_ui_glyph_sprites():
    """
    Build crisp supersampled white RGBA icons (20x20 for PSP, 40x40 for Web) for:
      - Control Center bottom dock (9 authentic floating PS5 icons: Home, Switcher,
        Notifications, Game Base, Music, Sound, Mic, Accessories/DualSense, Power)
      - Top-right Search & Settings gear icons
      - DualSense & Trophy & Storage widget icons for the Welcome Hub!
    """
    def make_icon(name, fn, psp_sz=18):
        big = 128
        im = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        fn(im, d, (255, 255, 255, 255))
        im.resize((psp_sz, psp_sz), Image.Resampling.LANCZOS).save(os.path.join(ASSETS_PSP, f"ic_{name}.png"), "PNG", optimize=True)
        im.resize((psp_sz * 2, psp_sz * 2), Image.Resampling.LANCZOS).save(os.path.join(WEB_ASSETS, f"ic_{name}.png"), "PNG", optimize=True)

    # 1. Home (Pentagon house with arched door cutout — exact PS5 Control Center Home icon!)
    def i_home(im, d, c):
        d.polygon([(64, 18), (110, 56), (110, 110), (78, 110), (78, 76), (50, 76), (50, 110), (18, 110), (18, 56)], fill=c)
    make_icon("home", i_home)

    # 2. Switcher (Overlapping rounded cards)
    def i_switch(im, d, c):
        d.rounded_rectangle((20, 34, 86, 100), radius=10, outline=c, width=9)
        d.rounded_rectangle((42, 22, 108, 88), radius=10, fill=c)
    make_icon("switch", i_switch)

    # 3. Notifications (Bell)
    def i_bell(im, d, c):
        d.pieslice((28, 22, 100, 94), start=180, end=0, fill=c)
        d.rectangle((28, 56, 100, 88), fill=c)
        d.rounded_rectangle((18, 82, 110, 94), radius=6, fill=c)
        d.ellipse((52, 96, 76, 114), fill=c)
    make_icon("bell", i_bell)

    # 4. Game Base (Two friends silhouettes)
    def i_gamebase(im, d, c):
        d.ellipse((32, 26, 64, 58), fill=c)
        d.pieslice((14, 62, 82, 118), start=180, end=0, fill=c)
        d.ellipse((68, 34, 96, 62), fill=c)
        d.pieslice((54, 68, 114, 118), start=180, end=0, fill=c)
    make_icon("gamebase", i_gamebase)

    # 5. Music (Beamed Eighth Notes)
    def i_music(im, d, c):
        d.line((46, 28, 102, 20), fill=c, width=12)
        d.line((46, 28, 46, 94), fill=c, width=9)
        d.line((102, 20, 102, 86), fill=c, width=9)
        d.ellipse((20, 78, 52, 108), fill=c)
        d.ellipse((76, 70, 108, 100), fill=c)
    make_icon("music", i_music)

    # 6. Sound (Speaker + 2 sound waves)
    def i_sound(im, d, c):
        d.polygon([(20, 48), (44, 48), (72, 24), (72, 104), (44, 80), (20, 80)], fill=c)
        d.arc((62, 38, 94, 90), start=-55, end=55, fill=c, width=8)
        d.arc((52, 22, 112, 106), start=-55, end=55, fill=c, width=8)
    make_icon("sound", i_sound)

    # 7. Mic (Studio capsule microphone)
    def i_mic(im, d, c):
        d.rounded_rectangle((46, 18, 82, 74), radius=18, fill=c)
        d.arc((30, 38, 98, 92), start=0, end=180, fill=c, width=8)
        d.line((64, 92, 64, 110), fill=c, width=8)
        d.line((44, 110, 84, 110), fill=c, width=8)
    make_icon("mic", i_mic)

    # 8. DualSense Controller (Used in Control Center & Welcome Hub Controller Widget!)
    def i_dualsense(im, d, c):
        d.rounded_rectangle((24, 38, 104, 82), radius=20, fill=c)
        d.polygon([(26, 62), (14, 104), (46, 80)], fill=c)
        d.polygon([(102, 62), (114, 104), (82, 80)], fill=c)
        # Cut out touchpad & sticks in transparent/dark
        cut = Image.new("L", (128, 128), 0)
        cd = ImageDraw.Draw(cut)
        cd.rounded_rectangle((48, 40, 80, 56), radius=4, fill=255)
        cd.ellipse((42, 62, 56, 76), fill=255)
        cd.ellipse((72, 62, 86, 76), fill=255)
        empty = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        res = Image.composite(empty, im, cut)
        im.paste(res, (0, 0))
    make_icon("dualsense", i_dualsense, psp_sz=20)

    # 9. Power Symbol (Circle broken at top + vertical stem)
    def i_power(im, d, c):
        d.arc((24, 28, 104, 108), start=-60, end=240, fill=c, width=10)
        d.line((64, 16, 64, 62), fill=c, width=10)
    make_icon("power", i_power)

    # 10. Search Magnifier (Top Bar)
    def i_search(im, d, c):
        d.ellipse((22, 22, 86, 86), outline=c, width=10)
        d.line((78, 78, 108, 108), fill=c, width=11)
    make_icon("search", i_search, psp_sz=14)

    # 11. Settings Gear (Top Bar & Settings)
    def i_gear(im, d, c):
        for k in range(8):
            ang = math.radians(k * 45)
            x1 = 64 + math.cos(ang) * 30
            y1 = 64 + math.sin(ang) * 30
            x2 = 64 + math.cos(ang) * 48
            y2 = 64 + math.sin(ang) * 48
            d.line((x1, y1, x2, y2), fill=c, width=14)
        d.ellipse((32, 32, 96, 96), fill=c)
        cut = Image.new("L", (128, 128), 0)
        ImageDraw.Draw(cut).ellipse((48, 48, 80, 80), fill=255)
        im.paste(Image.composite(Image.new("RGBA", (128, 128), (0, 0, 0, 0)), im, cut), (0, 0))
    make_icon("gear", i_gear, psp_sz=14)

    # 12. Trophy Cup (For Welcome Hub Trophies Widget: 0 Trophies clean state!)
    def i_trophy(im, d, c):
        d.pieslice((34, 20, 94, 80), start=0, end=180, fill=c)
        d.rectangle((34, 22, 94, 52), fill=c)
        d.arc((18, 28, 44, 62), start=90, end=270, fill=c, width=8)
        d.arc((84, 28, 110, 62), start=-90, end=90, fill=c, width=8)
        d.rectangle((58, 76, 70, 98), fill=c)
        d.rounded_rectangle((40, 96, 88, 108), radius=4, fill=c)
    make_icon("trophy", i_trophy, psp_sz=14)

    # 13. Network Globe (Settings)
    def i_globe(im, d, c):
        d.ellipse((20, 20, 108, 108), outline=c, width=8)
        d.ellipse((42, 20, 86, 108), outline=c, width=7)
        d.line((22, 64, 106, 64), fill=c, width=7)
    make_icon("globe", i_globe, psp_sz=16)

    # 14. Storage Cylinder (Settings & Welcome Hub)
    def i_storage(im, d, c):
        d.ellipse((26, 22, 102, 50), fill=c)
        d.rectangle((26, 36, 102, 92), fill=c)
        d.ellipse((26, 78, 102, 106), fill=c)
        cut = Image.new("L", (128, 128), 0)
        ImageDraw.Draw(cut).arc((26, 36, 102, 64), start=0, end=180, fill=255, width=6)
        im.paste(Image.composite(Image.new("RGBA", (128, 128), (0, 0, 0, 0)), im, cut), (0, 0))
    make_icon("storage", i_storage, psp_sz=14)

    # 15. Welcome Hub PS Store Promo Banner (104x56 for PSP, 208x112 for Web)
    for (bw, bh), out_dir in [((104, 56), ASSETS_PSP), ((208, 112), WEB_ASSETS)]:
        ss = 4
        W, H = bw * ss, bh * ss
        bn = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        bd = ImageDraw.Draw(bn)
        for y in range(H):
            ty = y / max(1, H - 1)
            r = int(8 + 24 * (1 - ty))
            g = int(42 + 88 * (1 - ty))
            b = int(148 + 96 * (1 - ty))
            bd.line((0, y, W - 1, y), fill=(r, g, b, 255))
        # Subtle PlayStation sacred shapes pattern on right half
        bd.ellipse((int(W * 0.60), int(H * 0.16), int(W * 0.94), int(H * 0.84)), outline=(115, 205, 255, 115), width=max(4, ss * 3))
        bd.polygon([(int(W * 0.44), int(H * 0.72)), (int(W * 0.56), int(H * 0.24)), (int(W * 0.68), int(H * 0.72))], outline=(255, 255, 255, 90), width=max(3, ss * 2))
        bn = draw_ps_family_logo(bn, W * 0.22, H * 0.50, H * 0.46, color=(255, 255, 255, 255))
        # Round corners smoothly
        mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, W - 1, H - 1), radius=8 * ss, fill=255)
        out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        out.paste(bn, (0, 0), mask)
        out.resize((bw, bh), Image.Resampling.LANCZOS).save(os.path.join(out_dir, "store_promo.png"), "PNG", optimize=True)

    # 16. Login Screen Large High-Res Circular User Avatar (68x68 for PSP, 144x144 for Web)
    for sz, out_dir in [(68, ASSETS_PSP), (144, WEB_ASSETS)]:
        ss = 4
        big = sz * ss
        av = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        ad = ImageDraw.Draw(av)
        for rad in range(big // 2 - 4, 4, -4):
            t = rad / (big // 2)
            r = int(42 * (1 - t) + 18 * t)
            g = int(124 * (1 - t) + 52 * t)
            b = int(235 * (1 - t) + 128 * t)
            ad.ellipse((big // 2 - rad, big // 2 - rad, big // 2 + rad, big // 2 + rad), fill=(r, g, b, 255))
        c = big // 2
        rh = int(big * 0.165)
        ad.ellipse((c - rh, int(big * 0.23), c + rh, int(big * 0.23) + rh * 2), fill=(246, 250, 255, 255))
        # Mask portrait silhouette cleanly inside circle
        sil = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        ImageDraw.Draw(sil).pieslice((int(big * 0.19), int(big * 0.57), int(big * 0.81), int(big * 1.14)), start=180, end=0, fill=(246, 250, 255, 255))
        cmask = Image.new("L", (big, big), 0)
        ImageDraw.Draw(cmask).ellipse((6, 6, big - 7, big - 7), fill=255)
        av.paste(sil, (0, 0), ImageChops.multiply(sil.split()[3], cmask))
        ad.ellipse((4, 4, big - 5, big - 5), outline=(255, 255, 255, 235), width=max(4, ss * 2))
        av.resize((sz, sz), Image.Resampling.LANCZOS).save(os.path.join(out_dir, "avatar_lg.png"), "PNG", optimize=True)


def build_xmb_branding():
    """PSP XMB metadata images: authentic PS5 System Software look."""
    icon0 = make_boot_and_settings_bg(144, 80, with_bokeh=True, seed=7).convert("RGBA")
    icon0 = draw_ps_family_logo(icon0, 34, 40, 34, color=(255, 255, 255, 255)).convert("RGB")
    d = ImageDraw.Draw(icon0)
    d.text((62, 21), "PS5", font=get_font(22, weight=600), fill=(255, 255, 255))
    d.text((62, 47), "SYSTEM UI", font=get_font(10, weight=400), fill=(195, 210, 235))
    icon0.save(os.path.join(ROOT, "psp_homebrew", "ICON0.PNG"), "PNG", optimize=True)

    pic1 = Image.open(os.path.join(ASSETS_PSP, "bg_boot.png")).convert("RGBA")
    boot_btn = Image.open(os.path.join(ASSETS_PSP, "ps_boot_btn.png")).convert("RGBA")
    pic1.alpha_composite(boot_btn, (240 - 38, 146 - 38))
    pd = ImageDraw.Draw(pic1)
    txt = "Press the PS button on your controller."
    f = get_font(12, weight=300)
    tw = pd.textlength(txt, font=f)
    pd.text(((480 - tw) / 2, 64), txt, font=f, fill=(235, 238, 246, 230))
    pic1.convert("RGB").save(os.path.join(ROOT, "psp_homebrew", "PIC1.PNG"), "PNG", optimize=True)


def make_wav(filepath, samples, rate=22050):
    with wave.open(filepath, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        packed = b"".join(struct.pack("<h", max(-32767, min(32767, int(s * 32767)))) for s in samples)
        wf.writeframes(packed)


def build_audio():
    rate = 22050
    nav = []
    for i in range(int(rate * 0.055)):
        t = i / rate
        env = math.exp(-t * 68) * math.sin(min(1.0, t * 460) * math.pi / 2)
        nav.append((0.55 * math.sin(2 * math.pi * 720 * t) + 0.25 * math.sin(2 * math.pi * 1440 * t)) * env * 0.40)
    make_wav(os.path.join(AUDIO_PSP, "nav.wav"), nav, rate)
    make_wav(os.path.join(WEB_ASSETS, "nav.wav"), nav, rate)

    ok = []
    for i in range(int(rate * 0.16)):
        t = i / rate
        f = 523.25 if t < 0.048 else 783.99
        ok.append((0.58 * math.sin(2 * math.pi * f * t) + 0.26 * math.sin(4 * math.pi * f * t)) * math.exp(-t * 20) * 0.40)
    make_wav(os.path.join(AUDIO_PSP, "confirm.wav"), ok, rate)
    make_wav(os.path.join(WEB_ASSETS, "confirm.wav"), ok, rate)

    back = []
    for i in range(int(rate * 0.14)):
        t = i / rate
        f = 587.33 if t < 0.045 else 392.00
        back.append((0.58 * math.sin(2 * math.pi * f * t) + 0.22 * math.sin(3 * math.pi * f * t)) * math.exp(-t * 22) * 0.38)
    make_wav(os.path.join(AUDIO_PSP, "back.wav"), back, rate)
    make_wav(os.path.join(WEB_ASSETS, "back.wav"), back, rate)

    boot = []
    freqs = [220.0, 329.63, 440.0, 554.37, 659.25]
    for i in range(int(rate * 3.0)):
        t = i / rate
        env = min(1.0, t / 0.35) * math.exp(-max(0.0, t - 0.35) * 0.98)
        s = sum(math.sin(2 * math.pi * f * t + k * 0.3) * (0.22 / (1 + k * 0.2)) for k, f in enumerate(freqs))
        boot.append(s * env * 0.7)
    make_wav(os.path.join(AUDIO_PSP, "boot.wav"), boot, rate)
    make_wav(os.path.join(WEB_ASSETS, "boot.wav"), boot, rate)


if __name__ == "__main__":
    for folder in (ASSETS_PSP, WEB_ASSETS):
        for fn in os.listdir(folder):
            os.remove(os.path.join(folder, fn))

    build_ps_boot_circle()
    build_clean_backgrounds()
    build_system_tiles()
    build_ui_glyph_sprites()
    build_xmb_branding()
    build_audio()
    print("Authentic PS5 System UI assets generated!")
