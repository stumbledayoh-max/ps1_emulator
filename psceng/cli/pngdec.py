"""Decodificador PNG mínimo (somente stdlib) para assets do PsEng.

Suporta: 8 bits por canal, cores Gray, RGB, Palette, Gray+Alpha, RGBA,
sem entrelaçamento. Retorna (largura, altura, bytes RGBA).
"""
import struct
import zlib


class PngError(Exception):
    pass


def _paeth(a, b, c):
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    return b if pb <= pc else c


def decode_png(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise PngError("não é PNG")
    pos = 8
    width = height = depth = ctype = interlace = None
    palette = None
    trns = None
    idat = []
    while pos < len(data):
        length, = struct.unpack(">I", data[pos:pos + 4])
        kind = data[pos + 4:pos + 8]
        chunk = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if kind == b"IHDR":
            width, height, depth, ctype, _, _, interlace = struct.unpack(">IIBBBBB", chunk)
        elif kind == b"PLTE":
            palette = chunk
        elif kind == b"tRNS":
            trns = chunk
        elif kind == b"IDAT":
            idat.append(chunk)
        elif kind == b"IEND":
            break
    if width is None:
        raise PngError("IHDR ausente")
    if depth != 8:
        raise PngError(f"profundidade {depth} não suportada (use 8 bits)")
    if interlace:
        raise PngError("PNG entrelaçado não suportado")
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}.get(ctype)
    if channels is None:
        raise PngError(f"tipo de cor {ctype} inválido")
    bpp = channels
    stride = width * bpp
    raw = zlib.decompress(b"".join(idat))
    rows = []
    prev = bytearray(stride)
    p = 0
    for _ in range(height):
        ft = raw[p]
        line = bytearray(raw[p + 1:p + 1 + stride])
        p += 1 + stride
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b = prev[i]
            c = prev[i - bpp] if i >= bpp else 0
            if ft == 1:
                line[i] = (line[i] + a) & 0xFF
            elif ft == 2:
                line[i] = (line[i] + b) & 0xFF
            elif ft == 3:
                line[i] = (line[i] + ((a + b) >> 1)) & 0xFF
            elif ft == 4:
                line[i] = (line[i] + _paeth(a, b, c)) & 0xFF
            elif ft != 0:
                raise PngError(f"filtro {ft} inválido")
        rows.append(line)
        prev = line

    out = bytearray(width * height * 4)
    o = 0
    for line in rows:
        for x in range(width):
            if ctype == 6:
                r, g, b, a = line[x*4:x*4+4]
            elif ctype == 2:
                r, g, b = line[x*3:x*3+3]; a = 255
            elif ctype == 0:
                r = g = b = line[x]; a = 255
            elif ctype == 4:
                r = g = b = line[x*2]; a = line[x*2+1]
            else:  # palette
                idx = line[x]
                if palette is None or idx * 3 + 3 > len(palette):
                    raise PngError("índice de paleta inválido")
                r, g, b = palette[idx*3:idx*3+3]
                a = trns[idx] if trns and idx < len(trns) else 255
            out[o] = r; out[o+1] = g; out[o+2] = b; out[o+3] = a
            o += 4
    return width, height, bytes(out)
