#!/opt/homebrew/bin/python3.10
"""Create light icon variant from a source PNG and export icon sizes."""
import struct
import zlib
from pathlib import Path


SIZES = [16, 32, 48, 128]


def _read_chunks(data):
    pos = 8  # skip PNG signature
    chunks = []
    while pos < len(data):
        length = struct.unpack(">I", data[pos:pos + 4])[0]
        ctype = data[pos + 4:pos + 8]
        chunk = data[pos + 8:pos + 8 + length]
        chunks.append((ctype, chunk))
        pos += 12 + length
    return chunks


def read_png_rgba(path):
    data = Path(path).read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("Not a PNG file")

    width = height = None
    bit_depth = color_type = interlace = None
    idat = b""

    for ctype, chunk in _read_chunks(data):
        if ctype == b"IHDR":
            width, height, bit_depth, color_type, _, _, interlace = struct.unpack(">IIBBBBB", chunk)
        elif ctype == b"IDAT":
            idat += chunk

    if (bit_depth, color_type, interlace) != (8, 6, 0):
        raise ValueError("Only non-interlaced RGBA8 PNG supported")

    raw = zlib.decompress(idat)
    stride = width * 4
    out = bytearray(width * height * 4)
    prev = bytearray(stride)
    i = 0
    o = 0

    for _ in range(height):
        f = raw[i]
        i += 1
        row = bytearray(raw[i:i + stride])
        i += stride

        if f == 1:  # Sub
            for x in range(4, stride):
                row[x] = (row[x] + row[x - 4]) & 0xFF
        elif f == 2:  # Up
            for x in range(stride):
                row[x] = (row[x] + prev[x]) & 0xFF
        elif f == 3:  # Average
            for x in range(stride):
                left = row[x - 4] if x >= 4 else 0
                up = prev[x]
                row[x] = (row[x] + ((left + up) >> 1)) & 0xFF
        elif f == 4:  # Paeth
            for x in range(stride):
                a = row[x - 4] if x >= 4 else 0
                b = prev[x]
                c = prev[x - 4] if x >= 4 else 0
                p = a + b - c
                pa = abs(p - a)
                pb = abs(p - b)
                pc = abs(p - c)
                pr = a if pa <= pb and pa <= pc else (b if pb <= pc else c)
                row[x] = (row[x] + pr) & 0xFF

        out[o:o + stride] = row
        prev = row
        o += stride

    return width, height, out


def _chunk(ctype, payload):
    crc = zlib.crc32(ctype + payload) & 0xFFFFFFFF
    return struct.pack(">I", len(payload)) + ctype + payload + struct.pack(">I", crc)


def write_png_rgba(path, width, height, rgba):
    stride = width * 4
    raw = bytearray()
    for y in range(height):
        raw.append(0)  # filter none
        start = y * stride
        raw.extend(rgba[start:start + stride])

    png = bytearray(b"\x89PNG\r\n\x1a\n")
    png.extend(_chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)))
    png.extend(_chunk(b"IDAT", zlib.compress(bytes(raw), 9)))
    png.extend(_chunk(b"IEND", b""))
    Path(path).write_bytes(png)


def resize_nearest(width, height, rgba, target):
    out = bytearray(target * target * 4)
    for y in range(target):
        sy = int(y * height / target)
        for x in range(target):
            sx = int(x * width / target)
            si = (sy * width + sx) * 4
            di = (y * target + x) * 4
            out[di:di + 4] = rgba[si:si + 4]
    return out


def make_light_variant(rgba):
    out = bytearray(len(rgba))
    for i in range(0, len(rgba), 4):
        r, g, b, a = rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]
        if a == 0:
            out[i:i + 4] = bytes((0, 0, 0, 0))
            continue
        lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
        val = int(228 + (1 - lum / 255) * 27)  # 228..255
        out[i:i + 4] = bytes((val, val, val, a))
    return out


def main():
    project = Path(__file__).resolve().parent
    src = Path("/Users/danielrudzinski/.cursor/projects/Users-danielrudzinski-Documents-Cursor-Extensions-ColorCue-copy/assets/cc_icon-6d8c10ee-28d9-45f5-b190-e7879082c9cb.png")
    icons = project / "icons"
    icons.mkdir(exist_ok=True)

    w, h, rgba = read_png_rgba(src)
    light = make_light_variant(rgba)

    for size in SIZES:
        dark_rgba = resize_nearest(w, h, rgba, size)
        light_rgba = resize_nearest(w, h, light, size)
        write_png_rgba(icons / f"icon{size}.png", size, size, dark_rgba)
        write_png_rgba(icons / f"icon{size}-light.png", size, size, light_rgba)


if __name__ == "__main__":
    main()
