"""Turns me.jpg into assets/portrait.svg: the portrait drawn in squares.

Usage: pip install opencv-python-headless numpy && python design/portrait.py

To use a new photo, replace me.jpg with a 600x600 head-and-shoulders shot on a
white background. The suit and tie masks below are tuned to the current photo.
"""
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).parent
CELLS, LEVELS, SIZE, SEAM = 100, 6, 600, 492  # SEAM: where the black section starts


def cutout(gray, color):
    """Opacity of the person against the white background."""
    mask = np.zeros((SIZE + 2, SIZE + 2), np.uint8)
    flags = 4 | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE | (255 << 8)
    for x in range(0, SIZE, 20):
        if gray[0, x] > 245:
            cv2.floodFill(color.copy(), mask, (x, 0), 0, (9,) * 3, (9,) * 3, flags)
    background = mask[1:-1, 1:-1]
    alpha = np.ones((SIZE, SIZE), np.float32)
    alpha[background > 0] = 0
    edge = (cv2.dilate(background, np.ones((5, 5), np.uint8)) > 0) & (background == 0)
    alpha[edge] = np.clip((255 - gray[edge].astype(np.float32)) / 90, 0, 1)
    return alpha


def darkness(gray, alpha):
    """One value per cell, from 0 (empty) to LEVELS (full square)."""
    yy, xx = np.mgrid[0:SIZE, 0:SIZE]
    light = np.interp(gray / 255, [0, .13, .25, .45, .6, .75, .9, 1],
                      [0, 0, .18, .50, .74, .90, 1, 1]).astype(np.float32)
    for sigma, amount in ((3, .8), (12, .55)):
        light = light + amount * (light - cv2.GaussianBlur(light, (0, 0), sigma))
    light = np.clip(light, 0, 1)
    suit = (gray < 75) & (yy > 395) & (((xx < 222) & (yy > 440)) | (xx < 196) | (xx > 400)
                                       | ((xx > 372) & (yy > 470)))
    light[suit] = 0
    light[(yy > 508) & (xx > 250) & (xx < 342) & (gray < 150)] *= .6
    page = light * alpha + (1 - alpha)
    page = np.where((yy >= 494) & (alpha < .5), 0, page)
    dark = 1 - cv2.resize(page.astype(np.float32), (CELLS, CELLS), interpolation=cv2.INTER_AREA)
    dark = np.where(dark > .86, 1, np.where(dark < .07, 0, dark))
    fade = np.clip((np.arange(CELLS) - 85) / 13 * LEVELS, 0, LEVELS).round()[:, None]
    return np.maximum(np.round(dark * LEVELS), fade).astype(int)


def to_svg(cells):
    pitch, black, shirt = SIZE // CELLS, [], []
    for row in range(CELLS):
        y, col = row * pitch, 0
        while col < CELLS:
            level = cells[row, col]
            if level == LEVELS:
                end = col
                while end < CELLS and cells[row, end] == LEVELS:
                    end += 1
                black.append(f"M{col * pitch} {y}H{end * pitch}v{pitch}H{col * pitch}z")
                col = end
                continue
            if level:
                side = round((level / LEVELS) ** .5 * pitch, 1)
                gap = round((pitch - side) / 2, 2)
                black.append(f"M{col * pitch + gap:g} {y + gap:g}h{side:g}v{side:g}h-{side:g}z")
            # Two rows of overlap, so no hairline shows at fractional sizes
            if y >= SEAM - 2 * pitch and 35 <= col <= 63:
                shirt.append(f"M{col * pitch} {y}h{pitch}v{pitch}h-{pitch}z")
            col += 1
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}">'
            f'<path fill="#fff" d="{"".join(shirt)}"/><path d="{"".join(black)}"/></svg>\n')


color = cv2.imread(str(HERE / "me.jpg"))
gray = cv2.cvtColor(color, cv2.COLOR_BGR2GRAY)
(HERE.parent / "assets" / "portrait.svg").write_text(to_svg(darkness(gray, cutout(gray, color))))
