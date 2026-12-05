#!/usr/bin/env python3
"""
Build real Sony PSP deliverables for the PS5 Original System UI:
  1. Native MIPS Allegrex PSP Executable (psp_native/ps5_dashboard.prx)
     compiled with official PSPSDK (psp-gcc, libpspgu, intraFont, libpng, pspaudiolib)
     — 100% official Sony user-mode imports, zero CFW kernel PRX dependencies,
       with all PNG/PGF/WAV assets embedded in RAM so boot never fails!
  2. Custom PARAM.SFO + EBOOT.PBP (with ICON0.PNG, PIC1.PNG, and native MIPS PRX)
  3. PSP Memory Stick ZIP package: web/downloads/PS5_Dashboard_PSP_Homebrew.zip
  4. Bootable PSP UMD ISO image:   web/downloads/PS5_Dashboard_PSP.iso & ./PS5_Dashboard_PSP.iso
"""
import io
import os
import shutil
import struct
import zipfile
import pycdlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HB_DIR = os.path.join(ROOT, "psp_homebrew")
NATIVE_PRX = os.path.join(ROOT, "psp_native", "ps5_dashboard.prx")
WEB_DL_DIR = os.path.join(ROOT, "web", "downloads")
os.makedirs(WEB_DL_DIR, exist_ok=True)


def build_param_sfo(title="PS5 System UI", disc_id="UCUS98799", category="MG", memsize=1):
    """Build a valid Sony PSP PARAM.SFO binary structure (keys sorted alphabetically)."""
    entries = [
        ("BOOTABLE",       0x0404, struct.pack("<I", 1),       4),
        ("CATEGORY",       0x0204, category.encode("utf-8") + b"\x00", 4),
        ("DISC_ID",        0x0204, disc_id.encode("utf-8") + b"\x00", 16),
        ("DISC_VERSION",   0x0204, b"1.00\x00",                8),
        ("MEMSIZE",        0x0404, struct.pack("<I", memsize), 4),
        ("PARENTAL_LEVEL", 0x0404, struct.pack("<I", 1),       4),
        ("PSP_SYSTEM_VER", 0x0204, b"5.00\x00",                8),
        ("REGION",         0x0404, struct.pack("<I", 32768),   4),
        ("TITLE",          0x0204, title.encode("utf-8") + b"\x00", 128),
    ]

    count = len(entries)
    index_table = bytearray()
    key_table = bytearray()
    data_table = bytearray()

    for key, fmt, val_bytes, max_len in entries:
        k_off = len(key_table)
        key_table.extend(key.encode("ascii") + b"\x00")

        d_off = len(data_table)
        length = len(val_bytes)
        padded = val_bytes + b"\x00" * (max_len - length)
        data_table.extend(padded)

        index_table.extend(struct.pack("<HHIII", k_off, fmt, length, max_len, d_off))

    while len(key_table) % 4 != 0:
        key_table.append(0)

    header_size = 20
    key_table_offset = header_size + len(index_table)
    data_table_offset = key_table_offset + len(key_table)

    header = struct.pack("<4sIIII", b"\x00PSF", 0x00000101, key_table_offset, data_table_offset, count)
    return bytes(header + index_table + key_table + data_table)


def build_pbp(param_sfo, icon0_png, pic1_png, data_psp):
    """Pack sections into a standard Sony PSP EBOOT.PBP file."""
    sections = [
        param_sfo,  # 0: PARAM.SFO
        icon0_png,  # 1: ICON0.PNG
        b"",        # 2: ICON1.PMF
        b"",        # 3: PIC0.PNG
        pic1_png,   # 4: PIC1.PNG
        b"",        # 5: SND0.AT3
        data_psp,   # 6: DATA.PSP (Native PSPSDK MIPS PRX/ELF)
        b"",        # 7: DATA.PSAR
    ]
    offsets = []
    cur = 40
    for sec in sections:
        offsets.append(cur)
        cur += len(sec)

    header = struct.pack("<4sI8I", b"\x00PBP", 0x00010000, *offsets)
    return header + b"".join(sections)


def load_native_psp_binary():
    """Load the pure PSPSDK user-mode MIPS PRX executable."""
    if not os.path.exists(NATIVE_PRX):
        raise RuntimeError(f"Native PSP binary not found at {NATIVE_PRX} — run `make -C psp_native` first!")
    data_psp = open(NATIVE_PRX, "rb").read()
    assert data_psp[:4] == b"\x7fELF", "Invalid MIPS ELF/PRX magic"
    return data_psp


def create_umd_iso(iso_path, data_psp, icon0_bytes, pic1_bytes):
    """Create a standard ISO9660 Level 2 Sony PSP UMD image runnable on PPSSPP & PSP."""
    iso = pycdlib.PyCdlib()
    iso.new(
        interchange_level=2,
        vol_ident="PS5_SYSTEM_UI",
        sys_ident="PSP GAME",
        pub_ident_str="PLAYSTATION",
        app_ident_str="PSP GAME",
    )

    def add_bytes(data, iso_p):
        iso.add_fp(io.BytesIO(data), len(data), iso_path=iso_p)

    # Standard UMD_DATA.BIN at disc root (hyphenated DISC_ID format per Sony UMD standard)
    umd_data = b"UCUS-98799|0000000000000000|0001|G  "
    add_bytes(umd_data, "/UMD_DATA.BIN;1")

    iso.add_directory("/PSP_GAME")
    iso.add_directory("/PSP_GAME/SYSDIR")
    iso.add_directory("/PSP_GAME/USRDIR")

    # UMD PARAM.SFO uses CATEGORY="UG" (UMD Game) and unhyphenated 9-char DISC_ID
    umd_sfo = build_param_sfo(title="PS5 System UI", disc_id="UCUS98799", category="UG", memsize=1)
    add_bytes(umd_sfo, "/PSP_GAME/PARAM.SFO;1")
    add_bytes(icon0_bytes, "/PSP_GAME/ICON0.PNG;1")
    add_bytes(pic1_bytes, "/PSP_GAME/PIC1.PNG;1")

    # SYSDIR/EBOOT.BIN & BOOT.BIN (Native PSPSDK MIPS Executable with embedded assets)
    add_bytes(data_psp, "/PSP_GAME/SYSDIR/EBOOT.BIN;1")
    add_bytes(data_psp, "/PSP_GAME/SYSDIR/BOOT.BIN;1")

    # Also place PGF font in USRDIR for external inspection if desired
    pgf_path = os.path.join(HB_DIR, "oneFont.pgf")
    if os.path.exists(pgf_path):
        pgf_bytes = open(pgf_path, "rb").read()
        add_bytes(pgf_bytes, "/PSP_GAME/USRDIR/ONEFONT.PGF;1")

    iso.write(iso_path)
    iso.close()


def main():
    data_psp = load_native_psp_binary()
    icon0_bytes = open(os.path.join(HB_DIR, "ICON0.PNG"), "rb").read()
    pic1_bytes = open(os.path.join(HB_DIR, "PIC1.PNG"), "rb").read()

    # 1. Build EBOOT.PBP
    pbp_sfo = build_param_sfo(title="PS5 System UI", disc_id="UCUS98799", category="MG", memsize=1)
    eboot_bytes = build_pbp(pbp_sfo, icon0_bytes, pic1_bytes, data_psp)
    eboot_path = os.path.join(HB_DIR, "EBOOT.PBP")
    with open(eboot_path, "wb") as f:
        f.write(eboot_bytes)
    print(f"Built EBOOT.PBP ({len(eboot_bytes) / 1024 / 1024:.2f} MB) -> {eboot_path}")

    # 2. Build Memory Stick Homebrew ZIP (PSP/GAME/PS5_Dashboard/...)
    zip_path = os.path.join(WEB_DL_DIR, "PS5_Dashboard_PSP_Homebrew.zip")
    prefix = "PSP/GAME/PS5_Dashboard"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        zf.write(eboot_path, f"{prefix}/EBOOT.PBP")
        pgf_path = os.path.join(HB_DIR, "oneFont.pgf")
        if os.path.exists(pgf_path):
            zf.write(pgf_path, f"{prefix}/oneFont.pgf")
        for sub in ["assets", "audio"]:
            folder = os.path.join(HB_DIR, sub)
            for fname in sorted(os.listdir(folder)):
                fpath = os.path.join(folder, fname)
                if os.path.isfile(fpath):
                    zf.write(fpath, f"{prefix}/{sub}/{fname}")
    print(f"Built Homebrew ZIP ({os.path.getsize(zip_path) / 1024 / 1024:.2f} MB) -> {zip_path}")

    # 3. Build Bootable UMD ISO for PPSSPP & Real PSP
    iso_path = os.path.join(WEB_DL_DIR, "PS5_Dashboard_PSP.iso")
    create_umd_iso(iso_path, data_psp, icon0_bytes, pic1_bytes)
    root_iso_path = os.path.join(ROOT, "PS5_Dashboard_PSP.iso")
    shutil.copyfile(iso_path, root_iso_path)
    print(f"Built UMD ISO ({os.path.getsize(iso_path) / 1024 / 1024:.2f} MB) -> {iso_path} & {root_iso_path}")


if __name__ == "__main__":
    main()
