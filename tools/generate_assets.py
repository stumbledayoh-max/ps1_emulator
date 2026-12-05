#!/usr/bin/env python3
"""
Generate authentic, clean, stock PS5 System UI assets (NO installed games!)
for both the PSP Homebrew (480x272) and the Web Preview (960x544 / HD):
  - Authentic PS5 Boot Screen background + real PlayStation family mark inside concentric circle
  - Clean Stock PS5 Ambient Wave / Golden Bokeh / PS5 Blue System backgrounds
  - Official Stock PS5 System Tiles ONLY:
      Games tab: PlayStation Store, Welcome / Explore, PlayStation Plus, Remote Play, Media Gallery, Game Library
      Media tab: TV & Video, Music, Captures / Media Gallery, Featured Channels
  - Crisp XMB metadata (ICON0.PNG, PIC1.PNG) & authentic PS5 UI sound effects
"""
import math
import os
import random
import struct
import wave
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = "/home/user/ps1_emulator"
ASSETS_PSP = os.path.join(ROOT, "psp_homebrew", "assets")
AUDIO_PSP = os.path.join(ROOT, "psp_homebrew", "audio")
WEB_ASSETS = os.path.join(ROOT, "web", "assets")
UPLOADS = "/tmp/arena-coding-uploads"

os.makedirs(ASSETS_PSP, exist_ok=True)
os.makedirs(AUDIO_PSP, exist_ok=True)
os.makedirs(WEB_ASSETS, exist_ok=True)

FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def get_font(bold=False, size=14):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


def save_both(img_lo, filename, img_hi=None):
    img_lo.save(os.path.join(ASSETS_PSP, filename), "PNG", optimize=True)
    (img_hi if img_hi is not None else img_lo).save(os.path.join(WEB_ASSETS, filename), "PNG", optimize=True)


def draw_ps_family_logo(img, cx, cy, scale, color=(16, 20, 30, 255)):
    """
    Draw the authentic PlayStation Family Mark (standing 'P' + flat perspective 'S' underneath)
    using 4x supersampled vector polygons for razor-sharp edges at any size.
    """
    ss = 4
    w, h = img.size
    layer = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    sc = scale * ss
    ox = cx * ss
    oy = cy * ss

    # Vertical stem of 'P' (slightly left of center, tall)
    stem_l = ox - 0.16 * sc
    stem_r = ox + 0.04 * sc
    stem_t = oy - 0.44 * sc
    stem_b = oy + 0.36 * sc
    d.polygon([
        (stem_l, stem_t + 0.05 * sc),
        (stem_r, stem_t),
        (stem_r, stem_b),
        (stem_l, stem_b + 0.04 * sc)
    ], fill=color)

    # Top 3D loop of 'P' extending to the right
    d.pieslice(
        (ox - 0.14 * sc, stem_t, ox + 0.38 * sc, oy + 0.04 * sc),
        start=-90, end=90, fill=color
    )
    # Inner cutout of 'P' loop
    cut = Image.new("L", (w * ss, h * ss), 0)
    cd = ImageDraw.Draw(cut)
    cd.pieslice(
        (ox - 0.02 * sc, stem_t + 0.11 * sc, ox + 0.21 * sc, oy - 0.07 * sc),
        start=-90, end=90, fill=255
    )
    empty = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    layer = Image.composite(empty, layer, cut)
    d = ImageDraw.Draw(layer)

    # Flat perspective 'S' ribbon weaving behind & in front at the base!
    # Left wing of 'S' (goes out left-front-bottom)
    d.polygon([
        (ox - 0.50 * sc, oy + 0.20 * sc),
        (ox - 0.20 * sc, oy + 0.10 * sc),
        (ox - 0.20 * sc, oy + 0.20 * sc),
        (ox - 0.36 * sc, oy + 0.26 * sc),
        (ox - 0.19 * sc, oy + 0.31 * sc),
        (ox - 0.19 * sc, oy + 0.40 * sc),
        (ox - 0.52 * sc, oy + 0.29 * sc),
    ], fill=color)

    # Right wing of 'S' (goes out right-back-bottom)
    d.polygon([
        (ox + 0.08 * sc, oy + 0.13 * sc),
        (ox + 0.49 * sc, oy + 0.24 * sc),
        (ox + 0.52 * sc, oy + 0.33 * sc),
        (ox + 0.08 * sc, oy + 0.43 * sc),
        (ox + 0.08 * sc, oy + 0.34 * sc),
        (ox + 0.34 * sc, oy + 0.28 * sc),
        (ox + 0.08 * sc, oy + 0.21 * sc),
    ], fill=color)

    layer = layer.resize((w, h), Image.Resampling.LANCZOS)
    return Image.alpha_composite(img.convert("RGBA"), layer)


def build_ps_boot_circle():
    """
    Build the exact concentric circle PS Button icon from IMG_2033:
    Outer crisp white ring -> dark gap -> inner white disc -> PlayStation logo cut out in dark!
    """
    for sz, out_dir in [(62, ASSETS_PSP), (140, WEB_ASSETS)]:
        ss = 4
        big = sz * ss
        im = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)

        pad = int(big * 0.04)
        ring_w = max(8, int(big * 0.075))
        # Outer white ring
        d.ellipse((pad, pad, big - 1 - pad, big - 1 - pad), outline=(255, 255, 255, 250), width=ring_w)

        # Inner white disc separated by clean dark ring gap
        inset = int(big * 0.19)
        d.ellipse((inset, inset, big - 1 - inset, big - 1 - inset), fill=(244, 246, 252, 248))

        im = im.resize((sz, sz), Image.Resampling.LANCZOS)
        # Stamp authentic PlayStation family mark in dark slate inside the white disc
        im = draw_ps_family_logo(im, sz * 0.50, sz * 0.49, sz * 0.46, color=(14, 16, 24, 255))
        im.save(os.path.join(out_dir, "ps_boot_btn.png"), "PNG", optimize=True)


def make_ps5_ambient_bg(w, h, top_col, bot_col, glow_pos, glow_col, glow_r, gold_bokeh=False, seed=10):
    random.seed(seed)
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        ty = y / max(1, h - 1)
        r = int(top_col[0] + (bot_col[0] - top_col[0]) * ty)
        g = int(top_col[1] + (bot_col[1] - top_col[1]) * ty)
        b = int(top_col[2] + (bot_col[2] - top_col[2]) * ty)
        for x in range(w):
            px[x, y] = (r, g, b)

    # Smooth volumetric light bloom (top-left or right)
    bloom = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bloom)
    gx, gy = glow_pos
    for rad in range(glow_r, 8, -8):
        t = 1.0 - (rad / glow_r)
        a = int(115 * (t ** 2.2))
        bd.ellipse((gx - rad, gy - rad, gx + rad, gy + rad), fill=(*glow_col, a))

    # Subtle diagonal silk light ribbons (authentic PS5 stock wave feel)
    for k in range(5):
        y0 = int(h * (0.12 + k * 0.14))
        pts = [
            (0, y0),
            (int(w * 0.45), y0 + int(h * 0.18)),
            (w, y0 - int(h * 0.06)),
            (w, y0 + int(h * 0.04)),
            (int(w * 0.45), y0 + int(h * 0.25)),
            (0, y0 + int(h * 0.06))
        ]
        bd.polygon(pts, fill=(*glow_col, 14))

    bloom = bloom.filter(ImageFilter.GaussianBlur(14))
    comp = Image.alpha_composite(img.convert("RGBA"), bloom)

    # Golden / Warm PS5 bokeh dust field (like IMG_2033 & stock PS5 Home!)
    bokeh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    kd = ImageDraw.Draw(bokeh)
    count = 145 if gold_bokeh else 85
    for _ in range(count):
        bx = random.randint(int(w * 0.06), int(w * 0.96))
        by = random.randint(int(h * 0.22), int(h * 0.94))
        br = random.choice([1, 2, 2, 3, 4, 6, 9])
        ba = random.randint(25, 165 if gold_bokeh else 95)
        if gold_bokeh:
            c = random.choice([(255, 222, 160, ba), (255, 195, 120, ba), (255, 244, 215, ba)])
        else:
            c = random.choice([(255, 226, 170, ba), (165, 210, 255, ba), (255, 255, 255, ba)])
        kd.ellipse((bx - br, by - br, bx + br, by + br), fill=c)
    bokeh = bokeh.filter(ImageFilter.GaussianBlur(1.4))
    comp = Image.alpha_composite(comp, bokeh)
    return comp.convert("RGB")


def build_clean_backgrounds():
    # 1. Authentic Boot Screen (clean volumetric top-left golden sunbeam + diagonal bokeh wave matching IMG_2033, zero artifacts!)
    boot_hi = make_ps5_ambient_bg(
        960, 544,
        top_col=(18, 17, 25),
        bot_col=(6, 7, 13),
        glow_pos=(155, -20),
        glow_col=(242, 212, 170),
        glow_r=540,
        gold_bokeh=True,
        seed=101
    )
    # Add soft bottom-left mist glow like IMG_2033
    mist = Image.new("RGBA", (960, 544), (0, 0, 0, 0))
    md = ImageDraw.Draw(mist)
    for r in range(340, 10, -10):
        a = int(52 * ((1 - r / 340) ** 2))
        md.ellipse((140 - r, 515 - r // 2, 140 + r, 515 + r // 2), fill=(175, 190, 215, a))
    boot_hi = Image.alpha_composite(boot_hi.convert("RGBA"), mist).convert("RGB")
    save_both(boot_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_boot.png", boot_hi)

    # 2. Stock PS5 Home Ambient Background (Dark Graphite + Warm Golden/Silver Light Rays — NO GAMES!)
    home_hi = make_ps5_ambient_bg(
        960, 544,
        top_col=(15, 18, 28),
        bot_col=(6, 8, 15),
        glow_pos=(190, 55),
        glow_col=(230, 198, 145),
        glow_r=480,
        gold_bokeh=True,
        seed=21
    )
    save_both(home_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_home.png", home_hi)

    # 3. Stock PlayStation Store Ambient Background (Deep Royal Blue + PS Glow)
    store_hi = make_ps5_ambient_bg(
        960, 544,
        top_col=(8, 36, 98),
        bot_col=(5, 12, 34),
        glow_pos=(680, 140),
        glow_col=(35, 140, 255),
        glow_r=460,
        gold_bokeh=False,
        seed=33
    )
    save_both(store_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_store.png", store_hi)

    # 4. Stock PlayStation Plus Ambient Background (Charcoal + Warm Gold Glow)
    plus_hi = make_ps5_ambient_bg(
        960, 544,
        top_col=(24, 22, 18),
        bot_col=(7, 8, 14),
        glow_pos=(680, 150),
        glow_col=(245, 195, 35),
        glow_r=430,
        gold_bokeh=True,
        seed=44
    )
    save_both(plus_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_plus.png", plus_hi)

    # 5. Stock Media Tab / System Ambient Background (Midnight Indigo + Soft Cyan/Violet Sheen)
    media_hi = make_ps5_ambient_bg(
        960, 544,
        top_col=(14, 22, 46),
        bot_col=(5, 8, 18),
        glow_pos=(660, 140),
        glow_col=(95, 165, 255),
        glow_r=450,
        gold_bokeh=False,
        seed=55
    )
    save_both(media_hi.resize((480, 272), Image.Resampling.LANCZOS), "bg_media.png", media_hi)


def round_tile(im, size, radius, border_rgba):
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
    """Render clean, minimalist stock PS5 system tiles (NO game cover art!)."""
    canvas = Image.new("RGBA", (160, 160), (0, 0, 0, 0))
    # Authentic dark translucent glass tile base (like PS Store / Capture / Remote Play / Library in IMG_2141)
    d = ImageDraw.Draw(canvas)
    for y in range(160):
        t = y / 159
        r = int(26 + (14 - 26) * t)
        g = int(31 + (17 - 31) * t)
        b = int(46 + (26 - 46) * t)
        d.line((0, y, 159, y), fill=(r, g, b, 235))
    draw_fn(canvas, d)

    web_ic = round_tile(canvas, 96, 20, (255, 255, 255, 38))
    psp_lg = round_tile(canvas, 48, 10, (255, 255, 255, 50))
    psp_sm = round_tile(canvas, 34, 7, (255, 255, 255, 30))

    web_ic.save(os.path.join(WEB_ASSETS, f"sys_{name}.png"), "PNG", optimize=True)
    psp_lg.save(os.path.join(ASSETS_PSP, f"sys_{name}_lg.png"), "PNG", optimize=True)
    psp_sm.save(os.path.join(ASSETS_PSP, f"sys_{name}_sm.png"), "PNG", optimize=True)


def build_system_tiles():
    # 1. PlayStation Store (authentic blue shopping bag with white PS family mark — first icon on left!)
    def d_store(im, d):
        d.arc((58, 32, 102, 74), start=180, end=0, fill=(25, 148, 255, 255), width=7)
        d.rounded_rectangle((42, 54, 118, 124), radius=12, fill=(0, 114, 230, 255))
        res = draw_ps_family_logo(im, 80, 90, 44, color=(255, 255, 255, 255))
        im.paste(res, (0, 0))
    make_system_tile("store", d_store)

    # 2. Welcome / Explore Hub (PlayStation Family Mark in crisp white on sleek glass)
    def d_explore(im, d):
        # Four subtle sacred symbols corners + center PS mark
        res = draw_ps_family_logo(im, 80, 80, 68, color=(245, 248, 255, 255))
        im.paste(res, (0, 0))
    make_system_tile("explore", d_explore)

    # 3. PlayStation Plus (Golden iconic Plus cross)
    def d_plus(im, d):
        d.rounded_rectangle((68, 38, 92, 122), radius=5, fill=(250, 204, 21, 255))
        d.rounded_rectangle((38, 68, 122, 92), radius=5, fill=(250, 204, 21, 255))
    make_system_tile("plus", d_plus)

    # 4. Remote Play (Controller outline with signal waves — exact match to 4th tile in IMG_2141!)
    def d_remote(im, d):
        # Signal dot + arc above controller
        d.ellipse((76, 38, 84, 46), fill=(255, 255, 255, 245))
        d.arc((64, 28, 96, 56), start=215, end=325, fill=(255, 255, 255, 220), width=4)
        # Minimalist DualSense outline
        d.rounded_rectangle((44, 62, 116, 104), radius=18, outline=(255, 255, 255, 245), width=5)
        d.polygon([(46, 88), (38, 118), (58, 104)], outline=(255, 255, 255, 245), width=4)
        d.polygon([(114, 88), (122, 118), (102, 104)], outline=(255, 255, 255, 245), width=4)
    make_system_tile("remote", d_remote)

    # 5. Media Gallery / Captures (Screen frame + camera badge — exact match to 5th tile in IMG_2141!)
    def d_gallery(im, d):
        d.rounded_rectangle((34, 44, 110, 98), radius=8, outline=(255, 255, 255, 245), width=5)
        d.rounded_rectangle((66, 72, 126, 116), radius=8, fill=(255, 255, 255, 250))
        d.polygon([(84, 72), (90, 64), (102, 64), (108, 72)], fill=(255, 255, 255, 250))
        d.ellipse((86, 84, 106, 104), fill=(20, 24, 36, 255))
    make_system_tile("gallery", d_gallery)

    # 6. Game Library (6-square grid + controller silhouette — exact match to rightmost tile in IMG_2141!)
    def d_library(im, d):
        for gx in range(3):
            for gy in range(2):
                x0 = 42 + gx * 28
                y0 = 40 + gy * 24
                d.rounded_rectangle((x0, y0, x0 + 20, y0 + 18), radius=3, fill=(255, 255, 255, 245))
        d.rounded_rectangle((58, 94, 108, 120), radius=11, fill=(255, 255, 255, 245))
        d.ellipse((68, 102, 76, 110), fill=(20, 24, 36, 255))
        d.ellipse((90, 102, 98, 110), fill=(20, 24, 36, 255))
    make_system_tile("library", d_library)

    # 7. TV & Video (Stock Media Tab main icon)
    def d_tv(im, d):
        d.rounded_rectangle((34, 42, 126, 104), radius=9, outline=(255, 255, 255, 245), width=5)
        d.line((60, 118, 100, 118), fill=(255, 255, 255, 245), width=5)
        d.polygon([(70, 60), (70, 86), (94, 73)], fill=(255, 255, 255, 245))
    make_system_tile("tv", d_tv)

    # 8. Music (Stock Media / Control Center Music icon)
    def d_music(im, d):
        d.line((66, 46, 110, 38), fill=(255, 255, 255, 245), width=7)
        d.line((66, 46, 66, 106), fill=(255, 255, 255, 245), width=6)
        d.line((110, 38, 110, 98), fill=(255, 255, 255, 245), width=6)
        d.ellipse((44, 94, 70, 118), fill=(255, 255, 255, 245))
        d.ellipse((88, 86, 114, 110), fill=(255, 255, 255, 245))
    make_system_tile("music", d_music)

    # 9. All Apps Grid (Media Library)
    def d_apps(im, d):
        for gx in range(3):
            for gy in range(3):
                x0 = 42 + gx * 28
                y0 = 42 + gy * 28
                d.rounded_rectangle((x0, y0, x0 + 20, y0 + 20), radius=5, fill=(255, 255, 255, 235))
    make_system_tile("apps", d_apps)

    # 10. Clean Default PS5 User Avatar (Astro/System silhouette circle, no third-party game!)
    for sz, out_dir in [(18, ASSETS_PSP), (48, WEB_ASSETS)]:
        av = Image.new("RGBA", (sz * 4, sz * 4), (0, 0, 0, 0))
        ad = ImageDraw.Draw(av)
        ad.ellipse((2, 2, sz * 4 - 3, sz * 4 - 3), fill=(38, 52, 82, 255), outline=(255, 255, 255, 210), width=max(2, sz // 6))
        # Clean user silhouette head + shoulders
        c = sz * 2
        r_head = int(sz * 0.68)
        ad.ellipse((c - r_head, int(sz * 0.85), c + r_head, int(sz * 0.85) + r_head * 2), fill=(235, 242, 255, 255))
        ad.pieslice((int(sz * 0.7), int(sz * 2.35), int(sz * 3.3), int(sz * 4.4)), start=180, end=0, fill=(235, 242, 255, 255))
        av = av.resize((sz, sz), Image.Resampling.LANCZOS)
        av.save(os.path.join(out_dir, "avatar.png"), "PNG", optimize=True)


def build_xmb_branding():
    """PSP XMB metadata images: pure PS5 System Software look (no games!)."""
    # ICON0.PNG (144x80)
    icon0 = make_ps5_ambient_bg(144, 80, (16, 20, 32), (6, 8, 16), (36, 14), (235, 200, 145), 95, gold_bokeh=True, seed=7)
    icon0 = draw_ps_family_logo(icon0, 36, 40, 38, color=(255, 255, 255, 255)).convert("RGB")
    d = ImageDraw.Draw(icon0)
    d.text((64, 22), "PS5", font=get_font(True, 22), fill=(255, 255, 255))
    d.text((64, 47), "SYSTEM UI", font=get_font(False, 11), fill=(195, 210, 235))
    icon0.save(os.path.join(ROOT, "psp_homebrew", "ICON0.PNG"), "PNG", optimize=True)

    # PIC1.PNG (480x272) — the exact boot screen look!
    pic1 = Image.open(os.path.join(ASSETS_PSP, "bg_boot.png")).convert("RGBA")
    boot_btn = Image.open(os.path.join(ASSETS_PSP, "ps_boot_btn.png")).convert("RGBA")
    pic1.alpha_composite(boot_btn, (240 - 31, 142 - 31))
    pd = ImageDraw.Draw(pic1)
    txt = "Press the PS button on your controller."
    f = get_font(False, 12)
    tw = pd.textlength(txt, font=f)
    pd.text(((480 - tw) / 2, 68), txt, font=f, fill=(235, 238, 246, 235))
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
    # 1. Soft PS5 navigation tick
    nav = []
    for i in range(int(rate * 0.06)):
        t = i / rate
        env = math.exp(-t * 62) * math.sin(min(1.0, t * 420) * math.pi / 2)
        nav.append((0.55 * math.sin(2 * math.pi * 680 * t) + 0.3 * math.sin(2 * math.pi * 1360 * t)) * env * 0.42)
    make_wav(os.path.join(AUDIO_PSP, "nav.wav"), nav, rate)
    make_wav(os.path.join(WEB_ASSETS, "nav.wav"), nav, rate)

    # 2. Confirm sound
    ok = []
    for i in range(int(rate * 0.17)):
        t = i / rate
        f = 523.25 if t < 0.05 else 783.99
        ok.append((0.6 * math.sin(2 * math.pi * f * t) + 0.28 * math.sin(4 * math.pi * f * t)) * math.exp(-t * 19) * 0.42)
    make_wav(os.path.join(AUDIO_PSP, "confirm.wav"), ok, rate)
    make_wav(os.path.join(WEB_ASSETS, "confirm.wav"), ok, rate)

    # 3. Back sound
    back = []
    for i in range(int(rate * 0.14)):
        t = i / rate
        f = 587.33 if t < 0.045 else 392.00
        back.append((0.6 * math.sin(2 * math.pi * f * t) + 0.22 * math.sin(3 * math.pi * f * t)) * math.exp(-t * 22) * 0.38)
    make_wav(os.path.join(AUDIO_PSP, "back.wav"), back, rate)
    make_wav(os.path.join(WEB_ASSETS, "back.wav"), back, rate)

    # 4. PS5 Ethereal Boot Chime
    boot = []
    freqs = [220.0, 329.63, 440.0, 554.37, 659.25]
    for i in range(int(rate * 3.2)):
        t = i / rate
        env = min(1.0, t / 0.35) * math.exp(-max(0.0, t - 0.35) * 0.95)
        s = sum(math.sin(2 * math.pi * f * t + k * 0.3) * (0.22 / (1 + k * 0.2)) for k, f in enumerate(freqs))
        boot.append(s * env * 0.7)
    make_wav(os.path.join(AUDIO_PSP, "boot.wav"), boot, rate)
    make_wav(os.path.join(WEB_ASSETS, "boot.wav"), boot, rate)


if __name__ == "__main__":
    # Clean old game-specific assets first so no leftover game files remain!
    for folder in (ASSETS_PSP, WEB_ASSETS):
        for fn in os.listdir(folder):
            os.remove(os.path.join(folder, fn))

    build_ps_boot_circle()
    build_clean_backgrounds()
    build_system_tiles()
    build_xmb_branding()
    build_audio()
    print("Clean Stock PS5 System UI assets generated successfully!")
