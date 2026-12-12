#!/usr/bin/env python3
"""
Generador de iconos PNG (192x192 y 512x512, normales y maskable) para FPBlocks
usando únicamente la biblioteca estándar de Python 3 (sin Pillow).
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT_DIR / "icons"

# Polígono del rayo normalizado en coordenadas [0..512]
BOLT_POLY = [
    (286.0, 108.0),
    (164.0, 276.0),
    (248.0, 276.0),
    (222.0, 404.0),
    (348.0, 232.0),
    (264.0, 232.0),
]

PIN_RECTS = [
    (156.0, 48.0, 188.0, 88.0, 10.0),
    (240.0, 48.0, 272.0, 88.0, 10.0),
    (324.0, 48.0, 356.0, 88.0, 10.0),
    (156.0, 424.0, 188.0, 464.0, 10.0),
    (240.0, 424.0, 272.0, 464.0, 10.0),
    (324.0, 424.0, 356.0, 464.0, 10.0),
]


def clamp01(v: float) -> float:
    return 0.0 if v < 0.0 else 1.0 if v > 1.0 else v


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def blend_rgb(
    c1: tuple[float, float, float],
    c2: tuple[float, float, float],
    t: float,
) -> tuple[float, float, float]:
    return (lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t))


def alpha_over(
    dst: tuple[float, float, float, float],
    src_rgb: tuple[float, float, float],
    src_a: float,
) -> tuple[float, float, float, float]:
    sa = clamp01(src_a)
    if sa <= 0.0:
        return dst
    da = dst[3]
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    r = (src_rgb[0] * sa + dst[0] * da * (1.0 - sa)) / out_a
    g = (src_rgb[1] * sa + dst[1] * da * (1.0 - sa)) / out_a
    b = (src_rgb[2] * sa + dst[2] * da * (1.0 - sa)) / out_a
    return (r, g, b, out_a)


def sdf_round_rect(px: float, py: float, x0: float, y0: float, x1: float, y1: float, radius: float) -> float:
    cx = (x0 + x1) * 0.5
    cy = (y0 + y1) * 0.5
    hx = (x1 - x0) * 0.5 - radius
    hy = (y1 - y0) * 0.5 - radius
    dx = abs(px - cx) - hx
    dy = abs(py - cy) - hy
    outside = math.hypot(max(dx, 0.0), max(dy, 0.0))
    inside = min(max(dx, dy), 0.0)
    return outside + inside - radius


def point_in_poly(px: float, py: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def dist_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    vx = bx - ax
    vy = by - ay
    wx = px - ax
    wy = py - ay
    denom = vx * vx + vy * vy
    t = clamp01((wx * vx + wy * vy) / denom) if denom > 1e-12 else 0.0
    dx = px - (ax + vx * t)
    dy = py - (ay + vy * t)
    return math.hypot(dx, dy)


def sdf_poly(px: float, py: float, poly: list[tuple[float, float]]) -> float:
    min_d = 1e9
    n = len(poly)
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[(i + 1) % n]
        d = dist_segment(px, py, ax, ay, bx, by)
        if d < min_d:
            min_d = d
    return -min_d if point_in_poly(px, py, poly) else min_d


def bg_gradient(u: float, v: float) -> tuple[float, float, float]:
    t = clamp01((u + v) * 0.5)
    c0 = (22.0, 54.0, 92.0)     # #16365C
    c1 = (37.0, 99.0, 235.0)    # #2563EB
    c2 = (13.0, 148.0, 136.0)   # #0D9488
    if t < 0.55:
        return blend_rgb(c0, c1, t / 0.55)
    return blend_rgb(c1, c2, (t - 0.55) / 0.45)


def sample_icon(px_norm: float, py_norm: float, maskable: bool, aa_width: float) -> tuple[float, float, float, float]:
    # Fondo en coordenadas [0..512]
    gx = px_norm * 512.0
    gy = py_norm * 512.0
    bg_rgb = bg_gradient(px_norm, py_norm)

    if maskable:
        # Fondo completo sin esquinas transparentes y emblema escalado dentro del ~72% central (~14% margen)
        pixel = (bg_rgb[0], bg_rgb[1], bg_rgb[2], 1.0)
        scale = 0.72
        ex = (gx - 256.0) / scale + 256.0
        ey = (gy - 256.0) / scale + 256.0
    else:
        bg_dist = sdf_round_rect(gx, gy, 0.0, 0.0, 512.0, 512.0, 108.0)
        bg_alpha = clamp01(0.5 - bg_dist / aa_width)
        pixel = (bg_rgb[0], bg_rgb[1], bg_rgb[2], bg_alpha)
        ex, ey = gx, gy

    if pixel[3] <= 0.001:
        return (0.0, 0.0, 0.0, 0.0)

    # Marco interior del chip (x=88..424, stroke=14)
    frame_d = abs(sdf_round_rect(ex, ey, 88.0, 88.0, 424.0, 424.0, 56.0)) - 7.0
    frame_a = clamp01(0.5 - frame_d / aa_width) * 0.22
    pixel = alpha_over(pixel, (255.0, 255.0, 255.0), frame_a)

    # Pines superiores e inferiores
    for x0, y0, x1, y1, rad in PIN_RECTS:
        pin_d = sdf_round_rect(ex, ey, x0, y0, x1, y1, rad)
        pin_a = clamp01(0.5 - pin_d / aa_width) * 0.34
        if pin_a > 0.0:
            pixel = alpha_over(pixel, (255.0, 255.0, 255.0), pin_a)

    # Sombra/borde sutil del rayo y relleno degradado blanco -> ámbar claro
    bolt_d = sdf_poly(ex, ey, BOLT_POLY)
    stroke_a = clamp01(0.5 - (bolt_d - 4.0) / aa_width) * 0.20
    if stroke_a > 0.0:
        pixel = alpha_over(pixel, (15.0, 23.0, 42.0), stroke_a)

    bolt_a = clamp01(0.5 - bolt_d / aa_width)
    if bolt_a > 0.0:
        bt = clamp01((ey - 108.0) / (404.0 - 108.0))
        bolt_rgb = blend_rgb((255.0, 255.0, 255.0), (253.0, 230.0, 138.0), bt)
        pixel = alpha_over(pixel, bolt_rgb, bolt_a)

    return pixel


def write_png(path: Path, size: int, maskable: bool) -> None:
    aa_width = 512.0 / size * 1.15
    sub_offsets = (0.25, 0.75)
    raw = bytearray()

    for y in range(size):
        raw.append(0)  # Filter type None
        for x in range(size):
            r_acc = g_acc = b_acc = a_acc = 0.0
            for oy in sub_offsets:
                for ox in sub_offsets:
                    px = (x + ox) / size
                    py = (y + oy) / size
                    r, g, b, a = sample_icon(px, py, maskable, aa_width)
                    r_acc += r * a
                    g_acc += g * a
                    b_acc += b * a
                    a_acc += a
            a_avg = a_acc * 0.25
            if a_avg > 1e-6:
                r_out = int(round(min(255.0, max(0.0, r_acc * 0.25 / a_avg))))
                g_out = int(round(min(255.0, max(0.0, g_acc * 0.25 / a_avg))))
                b_out = int(round(min(255.0, max(0.0, b_acc * 0.25 / a_avg))))
                a_out = int(round(min(255.0, max(0.0, a_avg * 255.0))))
            else:
                r_out = g_out = b_out = a_out = 0
            raw.extend((r_out, g_out, b_out, a_out))

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    png_bytes = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
    path.write_bytes(png_bytes)


def main() -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    targets = [
        (ICONS_DIR / "icon-192.png", 192, False),
        (ICONS_DIR / "icon-512.png", 512, False),
        (ICONS_DIR / "icon-192-maskable.png", 192, True),
        (ICONS_DIR / "icon-512-maskable.png", 512, True),
    ]
    for path, size, maskable in targets:
        write_png(path, size, maskable)
        print(f"OK: {path.relative_to(ROOT_DIR)} ({size}x{size}, maskable={maskable})")


if __name__ == "__main__":
    main()
