#!/usr/bin/env python3
"""
Build real Sony PSP deliverables for the PS5 OS Dashboard Homebrew:
  1. Custom PARAM.SFO + EBOOT.PBP (with ICON0.PNG, PIC1.PNG, and ONElua v4R1 MIPS ELF engine)
  2. PSP Memory Stick ZIP package: dist/PS5_Dashboard_PSP_Homebrew.zip (PSP/GAME/PS5_Dashboard/...)
  3. Bootable PSP UMD ISO image:   dist/PS5_Dashboard_PSP.iso (for direct 1-click open in PPSSPP!)
"""
import glob
import io
import os
import shutil
import struct
import zipfile
import pycdlib

ROOT = "/home/user/ps1_emulator"
HB_DIR = os.path.join(ROOT, "psp_homebrew")
WEB_DL_DIR = os.path.join(ROOT, "web", "downloads")
os.makedirs(WEB_DL_DIR, exist_ok=True)


def build_param_sfo(title="PS5 OS Dashboard", disc_id="PS5UI0001", category="MG", memsize=1):
    """Build a valid Sony PSP PARAM.SFO binary structure."""
    # Keys must be sorted alphabetically per Sony SFO specification!
    entries = [
        ("BOOTABLE",       0x0404, struct.pack("<I", 1),       4),
        ("CATEGORY",       0x0204, category.encode("utf-8") + b"\x00", 4),
        ("DISC_ID",        0x0204, disc_id.encode("utf-8") + b"\x00", 16),
        ("DISC_VERSION",   0x0204, b"1.00\x00",                8),
        ("MEMSIZE",        0x0404, struct.pack("<I", memsize), 4),
        ("PARENTAL_LEVEL", 0x0404, struct.pack("<I", 1),       4),
        ("PSP_SYSTEM_VER", 0x0204, b"1.00\x00",                8),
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

    # Align key_table to 4 bytes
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
        data_psp,   # 6: DATA.PSP (MIPS ELF)
        b"",        # 7: DATA.PSAR
    ]
    offsets = []
    cur = 40  # 8 bytes magic/ver + 8*4 bytes offset table
    for sec in sections:
        offsets.append(cur)
        cur += len(sec)

    header = struct.pack("<4sI8I", b"\x00PBP", 0x00010000, *offsets)
    return header + b"".join(sections)


def extract_onelua_engine():
    """Extract clean ONElua v4R1 MIPS ELF (DATA.PSP) and compact PGF font."""
    ref_pbps = glob.glob("/tmp/bs_ref/BatterySteve-*/EBOOT.PBP") + glob.glob("/tmp/onelua_ref/OneLua-ECS-Boilerplate-*/EBOOT.PBP")
    if not ref_pbps:
        raise RuntimeError("Reference ONElua EBOOT.PBP not found in /tmp")
    raw = open(ref_pbps[0], "rb").read()
    offsets = struct.unpack("<8I", raw[8:40])
    data_psp = raw[offsets[6]:offsets[7]]
    assert data_psp[:4] == b"\x7fELF", "Invalid DATA.PSP ELF header"

    # Also copy compact oneFont.pgf (35 KB) so screen.print looks crisp on PSP!
    pgf_candidates = glob.glob("/tmp/bs_ref/BatterySteve-*/onefont.pgf")
    if pgf_candidates:
        shutil.copyfile(pgf_candidates[0], os.path.join(HB_DIR, "oneFont.pgf"))
    return data_psp


def create_umd_iso(iso_path, data_psp, icon0_bytes, pic1_bytes):
    """Create a real Sony PSP UMD ISO 9660 image runnable directly in PPSSPP."""
    iso = pycdlib.PyCdlib()
    # Rock Ridge / Joliet disabled or Level 2 ISO9660 with long filenames for PSP compatibility
    iso.new(interchange_level=4, vol_ident="PS5_DASHBOARD", sys_ident="PSP GAME", pub_ident_str="PLAYSTATION5_UI")

    def add_bytes(data, iso_p):
        iso.add_fp(io.BytesIO(data), len(data), iso_path=iso_p)

    # UMD_DATA.BIN at disc root (required by PSP / PPSSPP UMD loader)
    umd_data = b"PS5U-00001|0000000000000000|0001|G"
    add_bytes(umd_data, "/UMD_DATA.BIN")

    iso.add_directory("/PSP_GAME")
    iso.add_directory("/PSP_GAME/SYSDIR")
    iso.add_directory("/PSP_GAME/USRDIR")
    iso.add_directory("/PSP_GAME/USRDIR/assets")
    iso.add_directory("/PSP_GAME/USRDIR/audio")

    # UMD PARAM.SFO uses CATEGORY="UG" (UMD Game)
    umd_sfo = build_param_sfo(title="PS5 OS Dashboard", disc_id="PS5U00001", category="UG", memsize=1)
    add_bytes(umd_sfo, "/PSP_GAME/PARAM.SFO")
    add_bytes(icon0_bytes, "/PSP_GAME/ICON0.PNG")
    add_bytes(pic1_bytes, "/PSP_GAME/PIC1.PNG")

    # SYSDIR/EBOOT.BIN & BOOT.BIN (MIPS ELF)
    add_bytes(data_psp, "/PSP_GAME/SYSDIR/EBOOT.BIN")
    add_bytes(data_psp, "/PSP_GAME/SYSDIR/BOOT.BIN")

    # Copy script.lua + oneFont.pgf to BOTH USRDIR and root so any working-dir resolution finds them immediately!
    script_bytes = open(os.path.join(HB_DIR, "script.lua"), "rb").read()
    add_bytes(script_bytes, "/PSP_GAME/USRDIR/script.lua")
    add_bytes(script_bytes, "/PSP_GAME/SYSDIR/script.lua")

    pgf_path = os.path.join(HB_DIR, "oneFont.pgf")
    if os.path.exists(pgf_path):
        pgf_bytes = open(pgf_path, "rb").read()
        add_bytes(pgf_bytes, "/PSP_GAME/USRDIR/oneFont.pgf")

    for sub in ["assets", "audio"]:
        folder = os.path.join(HB_DIR, sub)
        for fname in sorted(os.listdir(folder)):
            fpath = os.path.join(folder, fname)
            if os.path.isfile(fpath):
                fbytes = open(fpath, "rb").read()
                add_bytes(fbytes, f"/PSP_GAME/USRDIR/{sub}/{fname}")

    iso.write(iso_path)
    iso.close()


def main():
    data_psp = extract_onelua_engine()
    icon0_bytes = open(os.path.join(HB_DIR, "ICON0.PNG"), "rb").read()
    pic1_bytes = open(os.path.join(HB_DIR, "PIC1.PNG"), "rb").read()

    # 1. Build EBOOT.PBP
    pbp_sfo = build_param_sfo(title="PS5 OS Dashboard", disc_id="PS5UI0001", category="MG", memsize=1)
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
        zf.write(os.path.join(HB_DIR, "script.lua"), f"{prefix}/script.lua")
        # Also include uppercase SCRIPT.LUA alias if needed? Actually FAT32/PPSSPP is case-insensitive, one script.lua is clean!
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

    # 3. Build Bootable UMD ISO for PPSSPP
    iso_path = os.path.join(WEB_DL_DIR, "PS5_Dashboard_PSP.iso")
    create_umd_iso(iso_path, data_psp, icon0_bytes, pic1_bytes)
    print(f"Built UMD ISO ({os.path.getsize(iso_path) / 1024 / 1024:.2f} MB) -> {iso_path}")


if __name__ == "__main__":
    main()
