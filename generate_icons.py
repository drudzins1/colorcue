#!/usr/bin/env python3
"""Generates ColorCue extension icons (16, 32, 48, 128 px) using only stdlib."""
import struct, zlib, math, os

def make_chunk(chunk_type, data):
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack('>I', len(data)) + chunk_type + data + struct.pack('>I', crc)

def write_png(width, height, pixels):
    sig = b'\x89PNG\r\n\x1a\n'
    ihdr = make_chunk(b'IHDR', struct.pack('>II', width, height) + bytes([8, 6, 0, 0, 0]))
    raw = b''.join(b'\x00' + bytes([c for px in row for c in px]) for row in pixels)
    idat = make_chunk(b'IDAT', zlib.compress(raw, 9))
    iend = make_chunk(b'IEND', b'')
    return sig + ihdr + idat + iend

def lerp(a, b, t):
    return max(0, min(255, int(a + (b - a) * t)))

def in_rrect(x, y, size, cr):
    cx = cy = (size - 1) / 2.0
    px, py = abs(x - cx), abs(y - cy)
    hw = hh = (size - 1) / 2.0
    if px > hw or py > hh:
        return False
    if px <= hw - cr or py <= hh - cr:
        return True
    return math.sqrt((px - (hw - cr))**2 + (py - (hh - cr))**2) <= cr

def create_icon(size):
    cx = cy = (size - 1) / 2.0
    cr = size * 0.22
    c1 = (79, 70, 229)    # #4F46E5
    c2 = (124, 58, 237)   # #7C3AED
    dr = max(1.8, size * 0.148)
    dots = [
        (cx - size * 0.145, cy - size * 0.07, (255, 107, 107)),   # coral
        (cx + size * 0.145, cy - size * 0.07, (52, 211, 153)),    # emerald
        (cx,                 cy + size * 0.16, (255, 255, 255)),   # white
    ]
    pixels = []
    for y in range(size):
        row = []
        for x in range(size):
            if in_rrect(x, y, size, cr):
                t = (x + y) / max(1, 2 * (size - 1))
                bg = (lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t), 255)
                px_color = bg
                for (dx, dy, dc) in dots:
                    if (x - dx)**2 + (y - dy)**2 <= dr**2:
                        px_color = dc + (255,)
                        break
                row.append(px_color)
            else:
                row.append((0, 0, 0, 0))
        pixels.append(row)
    return pixels

os.makedirs('icons', exist_ok=True)
for size in [16, 32, 48, 128]:
    data = write_png(size, size, create_icon(size))
    path = f'icons/icon{size}.png'
    with open(path, 'wb') as f:
        f.write(data)
    print(f'Created {path}')
print('Done.')
