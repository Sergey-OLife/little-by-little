"""Original voxel props. Dimensions use object-local coordinates."""

from __future__ import annotations

import re


INK = "#27303F"
METAL = "#465569"
GLASS = "#9FDBEA"
GLINT = "#D5F3F5"
RUBBER = "#202631"
IVORY = "#F3ECD3"
WHITE = "#FFFAEC"
WOOD = "#936444"
DARK_WOOD = "#674536"
BURGUNDY = "#894C50"
LEAF = "#557E4A"
MOSS = "#85A653"
GRASS = "#AEC56C"
ROSE = "#E97768"
GOLD = "#F2BC55"


def shade(colour, multiplier):
    channels = (int(colour[start:start + 2], 16) for start in (1, 3, 5))
    return "#" + "".join(f"{min(255, round(channel * multiplier)):02x}" for channel in channels)


def wheels(box, x, positions, radius=0.29, ground=0.0):
    """Stepped octagonal wheels with small contrasting hubs."""
    for side in ((-1, 1) if x else (0,)):
        for y in positions:
            edge = side * x
            box(edge, y, ground, 0.24, radius * 1.35, radius * 0.31, RUBBER)
            box(edge, y, ground + radius * 0.31, 0.24, radius * 2, radius * 1.38, RUBBER)
            box(edge, y, ground + radius * 1.69, 0.24, radius * 1.35, radius * 0.31, RUBBER)
            for outward in ((side,) if side else (-1, 1)):
                box(edge + outward * 0.125, y, ground + radius * 0.69, 0.06, radius * 0.73, radius * 0.62, "#A7B7BA")


def windshield(box, y, bottom, width, height):
    box(0, y, bottom, width, 0.045, height, GLASS)
    box(0, y - 0.026, bottom, 0.065, 0.02, height, METAL)
    box(width * 0.20, y - 0.026, bottom + height * 0.70, width * 0.26, 0.02, 0.055, GLINT)


def headlights(box, y, z, x):
    for side in (-1, 1):
        box(side * x, y, z, 0.21, 0.08, 0.19, "#FFD979")


def train(box, accent):
    box(0, 0.04, 0.41, 2.0, 3.9, 0.2, METAL)
    box(0, 0.16, 0.61, 2.12, 3.62, 1.20, accent)
    box(0, -1.42, 0.61, 1.95, 0.76, 1.2, accent)
    box(0, 0.0, 1.81, 2.12, 3.52, 0.14, shade(accent, 0.72))
    box(0, 0.05, 1.95, 1.76, 3.20, 0.14, shade(accent, 0.85))
    windshield(box, -1.803, 1.12, 1.63, 0.52)
    headlights(box, -1.82, 0.78, 0.69)
    box(0, -1.842, 0.51, 0.54, 0.15, 0.16, INK)
    for side in (-1, 1):
        box(side * 1.072, 0.28, 0.91, 0.035, 3.18, 0.085, IVORY)
        for y in (-1.22, -0.47, 0.32, 1.11):
            box(side * 1.073, y, 1.18, 0.047, 0.52, 0.48, GLASS)
    wheels(box, 0.80, (-1.31, -0.73, 0.80, 1.38), 0.24)


def bus(box, accent):
    box(0, 0, 0.36, 1.99, 3.75, 0.25, METAL)
    box(0, 0, 0.61, 2.0, 3.65, 0.88, accent)
    box(0, 0, 1.49, 2.0, 3.65, 0.49, IVORY)
    box(0, 0, 1.98, 1.84, 3.50, 0.1, WHITE)
    box(0, 1.0, 2.08, 1.16, 0.68, 0.10, "#BDC5BA")
    windshield(box, -1.839, 1.23, 1.65, 0.57)
    box(0, -1.858, 1.83, 0.78, 0.044, 0.115, INK)
    headlights(box, -1.854, 0.82, 0.68)
    for side in (-1, 1):
        for y in (-0.48, 0.24, 0.96, 1.58):
            box(side * 1.01, y, 1.27, 0.042, 0.49, 0.48, GLASS)
    box(1.023, -1.37, 0.58, 0.047, 0.58, 1.18, INK)
    box(1.052, -1.37, 0.86, 0.031, 0.42, 0.8, GLASS)
    box(1.075, -1.37, 0.86, 0.015, 0.05, 0.78, METAL)
    wheels(box, 0.89, (-1.17, 1.12), 0.29)


def car(box, accent):
    box(0, 0, 0.29, 1.89, 2.92, 0.17, INK)
    box(0, 0.16, 0.46, 1.88, 2.67, 0.43, accent)
    box(0, -1.06, 0.44, 1.68, 0.74, 0.38, accent)
    box(0, 0.15, 0.89, 1.55, 1.60, 0.49, shade(accent, 0.80))
    box(0, 0.20, 1.38, 1.50, 1.26, 0.13, accent)
    windshield(box, -0.662, 0.96, 1.3, 0.34)
    headlights(box, -1.45, 0.53, 0.58)
    box(0, -1.452, 0.42, 0.58, 0.055, 0.14, METAL)
    for side in (-1, 1):
        for y in (-0.30, 0.52):
            box(side * 0.786, y, 0.98, 0.035, 0.55, 0.30, GLASS)
    wheels(box, 0.89, (-0.87, 0.94), 0.255)


def truck(box, accent):
    box(0, 0, 0.39, 1.93, 3.92, 0.24, METAL)
    box(0, -1.22, 0.63, 1.95, 1.50, 1.30, accent)
    box(0, -1.48, 1.93, 1.90, 0.87, 0.09, shade(accent, 0.72))
    box(0, 0.74, 0.63, 2.10, 2.37, 1.61, IVORY)
    box(0, 0.74, 2.24, 2.10, 2.42, 0.10, "#CCD0B6")
    for y in (-0.23, 0.15, 0.53, 0.91, 1.29, 1.67):
        box(1.065, y, 0.73, 0.032, 0.05, 1.45, "#D5CAAC")
    box(1.078, 0.77, 1.05, 0.042, 1.55, 0.16, shade(accent, 0.81))
    windshield(box, -1.989, 1.22, 1.62, 0.55)
    box(1.0, -1.27, 1.29, 0.06, 0.64, 0.48, GLASS)
    headlights(box, -2.0, 0.81, 0.66)
    box(0, -1.999, 0.67, 0.64, 0.055, 0.28, INK)
    wheels(box, 0.9, (-1.19, 0.70, 1.27), 0.29)


def bicycle(box, accent):
    wheels(box, 0.0, (-0.87, 0.87), 0.39)
    box(0, -0.87, 0.38, 0.13, 0.11, 0.92, METAL)
    box(0, 0.87, 0.38, 0.13, 0.11, 0.41, METAL)
    box(0, 0.06, 0.64, 0.15, 1.60, 0.12, accent)
    box(0, 0.12, 1.01, 0.15, 1.49, 0.12, accent)
    box(0, 0.30, 0.67, 0.15, 0.14, 0.56, accent)
    box(0, 0.67, 0.75, 0.15, 0.31, 0.13, accent)
    box(0, 0.30, 1.23, 0.39, 0.34, 0.12, INK)
    box(0, -0.88, 1.28, 0.68, 0.12, 0.12, INK)
    box(-0.34, -0.88, 1.29, 0.15, 0.14, 0.12, BURGUNDY)
    box(0.34, -0.88, 1.29, 0.15, 0.14, 0.12, BURGUNDY)
    box(0.23, 0.05, 0.61, 0.33, 0.13, 0.12, METAL)


def trolley(box, accent):
    wheels(box, 0.61, (-0.65, 0.65), 0.18)
    box(0, 0, 0.29, 1.26, 1.63, 0.13, METAL)
    box(0, -0.02, 0.51, 1.48, 1.78, 0.12, accent)
    for side in (-1, 1):
        for y in (-0.75, -0.38, 0, 0.38, 0.75):
            box(side * 0.7, y, 0.63, 0.065, 0.061, 0.68, METAL)
        box(side * 0.7, 0, 1.31, 0.076, 1.80, 0.10, accent)
        box(side * 0.62, 0.82, 0.41, 0.09, 0.08, 1.14, METAL)
    for end in (-1, 1):
        for x in (-0.45, 0, 0.45):
            box(x, end * 0.86, 0.62, 0.063, 0.06, 0.66, METAL)
        box(0, end * 0.86, 1.31, 1.45, 0.067, 0.10, accent)
    box(0, 0.87, 1.56, 1.34, 0.14, 0.14, INK)


def boat(box, accent):
    box(0, 0.18, 0.06, 1.86, 2.92, 0.22, shade(accent, 0.70))
    box(0, 0.04, 0.28, 2.08, 3.16, 0.32, accent)
    box(0, -1.61, 0.28, 1.50, 0.57, 0.32, accent)
    box(0, -1.99, 0.31, 0.84, 0.23, 0.28, accent)
    box(0, 0.01, 0.60, 1.94, 3.24, 0.12, IVORY)
    box(0, 0.46, 0.72, 1.16, 1.48, 0.74, WHITE)
    windshield(box, -0.29, 1.04, 0.98, 0.28)
    box(0.60, 0.45, 1.01, 0.045, 0.75, 0.30, GLASS)
    box(0, 0.49, 1.46, 1.36, 1.60, 0.15, shade(accent, 0.74))
    box(0, 0.82, 1.61, 0.11, 0.11, 0.68, METAL)
    box(0, 1.04, 2.15, 0.12, 0.39, 0.20, ROSE)
    for side in (-1, 1):
        box(side * 0.84, -0.8, 0.72, 0.13, 1.08, 0.10, WHITE)


def plane(box, accent):
    box(0, 0, 0.57, 1.00, 3.35, 0.65, IVORY)
    box(0, -1.75, 0.65, 0.74, 0.33, 0.47, IVORY)
    box(0, -1.96, 0.73, 0.48, 0.18, 0.31, shade(accent, 0.85))
    box(0, -1.04, 1.22, 0.76, 1.08, 0.17, IVORY)
    windshield(box, -1.59, 0.98, 0.65, 0.17)
    box(0, 0.18, 0.79, 3.75, 0.89, 0.18, accent)
    for side in (-1, 1):
        box(side * 2.02, 0.33, 0.79, 0.34, 0.54, 0.18, shade(accent, 0.76))
        box(side * 1.02, 0.09, 0.51, 0.36, 0.62, 0.28, METAL)
        for y in (-0.44, 0.0, 0.44, 0.88):
            box(side * 0.512, y, 0.99, 0.032, 0.19, 0.15, GLASS)
    box(0, 1.35, 1.22, 0.18, 0.72, 0.66, accent)
    box(0, 1.52, 1.88, 0.18, 0.42, 0.21, shade(accent, 0.76))
    box(0, 1.49, 1.15, 1.71, 0.58, 0.12, accent)
    wheels(box, 0.33, (-1.34, 0.45), 0.19)
    box(0, -1.34, 0.35, 0.18, 0.15, 0.26, METAL)
    box(0, 0.45, 0.35, 0.65, 0.15, 0.26, METAL)


def front_window(box, x, y, z, width, height):
    box(x, y + 0.005, z - 0.035, width + 0.11, 0.06, height + 0.09, METAL)
    box(x, y - 0.028, z, width, 0.04, height, GLASS)
    box(x, y - 0.052, z, 0.052, 0.02, height, WHITE)
    box(x + width * 0.27, y - 0.052, z + height * 0.76, width * 0.19, 0.02, 0.05, GLINT)
    box(x, y - 0.06, z - 0.074, width + 0.17, 0.13, 0.055, IVORY)


def side_window(box, x, y, z, width, height):
    box(x, y, z - 0.045, 0.07, width + 0.12, height + 0.09, METAL)
    box(x + 0.039, y, z, 0.032, width, height, GLASS)
    box(x + 0.06, y, z, 0.025, 0.050, height, IVORY)
    box(x + 0.056, y, z - 0.07, 0.14, width + 0.16, 0.055, IVORY)


def door(box, x, y, z, width, height, accent):
    box(x, y + 0.01, z, width + 0.13, 0.09, height + 0.09, METAL)
    box(x, y - 0.045, z + 0.03, width, 0.064, height - 0.03, accent)
    box(x + width * 0.32, y - 0.093, z + height * 0.48, 0.075, 0.045, 0.065, GOLD)


def shop(box, accent):
    box(0, -0.03, 0, 3.35, 2.67, 0.19, "#ABB3A0")
    box(0, 0.04, 0.19, 3.18, 2.42, 1.99, "#E7D6B3")
    box(0, 0.04, 2.18, 3.35, 2.55, 0.14, shade(accent, 0.77))
    box(0, 0.04, 2.32, 3.18, 2.42, 0.19, "#F4E7C9")
    box(0, -1.20, 1.95, 2.42, 0.065, 0.36, accent)
    front_window(box, -0.79, -1.185, 0.58, 1.03, 0.80)
    door(box, 0.82, -1.184, 0.19, 0.66, 1.19, shade(accent, 0.86))
    box(0.82, -1.259, 0.83, 0.49, 0.024, 0.39, GLASS)
    for i in range(7):
        colour = accent if i % 2 == 0 else IVORY
        x = (i - 3) * 0.435
        box(x, -1.414, 1.66, 0.435, 0.58, 0.16, colour)
        box(x, -1.706, 1.57, 0.435, 0.095, 0.16, shade(colour, 0.86))
    side_window(box, 1.60, 0.02, 0.71, 1.03, 0.72)
    box(-0.73, -1.40, 0.29, 0.72, 0.26, 0.23, WOOD)
    for x in (-0.98, -0.75, -0.52):
        box(x, -1.42, 0.52, 0.18, 0.19, 0.19, MOSS)
        box(x, -1.42, 0.71, 0.11, 0.11, 0.09, ROSE if x == -0.75 else GOLD)


def hospital(box, accent):
    box(0, 0, 0.0, 3.49, 2.91, 0.15, "#BCC3B4")
    box(0, 0.12, 0.15, 3.30, 2.52, 2.49, "#EFEBDC")
    box(0, 0.12, 2.64, 3.46, 2.64, 0.16, shade(accent, 0.84))
    box(0.55, 0.78, 2.80, 1.53, 0.94, 0.16, METAL)
    box(0, -1.16, 2.05, 0.62, 0.10, 0.48, WHITE)
    box(0, -1.22, 2.12, 0.15, 0.046, 0.33, "#CB514D")
    box(0, -1.22, 2.21, 0.39, 0.046, 0.14, "#CB514D")
    door(box, 0, -1.16, 0.15, 0.96, 1.37, "#5A8792")
    box(0, -1.248, 0.60, 0.77, 0.025, 0.74, GLASS)
    box(0, -1.269, 0.26, 0.052, 0.014, 1.20, METAL)
    box(0, -1.38, 1.55, 1.39, 0.64, 0.13, accent)
    for x in (-1.09, 1.09):
        front_window(box, x, -1.158, 0.52, 0.55, 0.54)
        front_window(box, x, -1.158, 1.51, 0.55, 0.54)
    for y in (-0.52, 0.58):
        side_window(box, 1.656, y, 0.57, 0.54, 0.55)
        side_window(box, 1.656, y, 1.54, 0.54, 0.55)


def school(box, accent):
    box(0, -0.06, 0.0, 3.78, 2.91, 0.16, "#B8BCA5")
    box(0, 0.08, 0.16, 3.62, 2.65, 1.97, "#BC765D")
    box(0, 0.08, 2.13, 3.79, 2.82, 0.19, "#824640")
    box(0, -0.61, 2.32, 1.15, 1.24, 0.55, "#CB8966")
    box(0, -0.61, 2.87, 1.26, 1.34, 0.14, shade(accent, 0.75))
    box(0, -1.25, 2.42, 0.47, 0.08, 0.32, IVORY)
    box(0.0, -1.299, 2.49, 0.044, 0.023, 0.18, INK)
    box(0.089, -1.30, 2.49, 0.16, 0.024, 0.036, INK)
    door(box, 0, -1.26, 0.16, 0.78, 1.30, accent)
    box(0, -1.43, 1.55, 1.02, 0.42, 0.14, IVORY)
    for x in (-1.13, 1.10):
        front_window(box, x, -1.252, 0.57, 0.89, 0.76)
    box(1.826, 0.12, 1.52, 0.026, 2.60, 0.062, "#E7AC7A")
    for y in (-0.42, 0.55):
        side_window(box, 1.826, y, 0.60, 0.64, 0.76)


def house(box, accent):
    box(0, 0, 0, 3.22, 2.71, 0.14, "#B8BAA1")
    box(0, 0.04, 0.14, 3.0, 2.47, 1.67, "#E7C9A3")
    for i in range(6):
        box(0, 0.04, 1.81 + i * 0.155, 3.32 - i * 0.53, 2.78, 0.155,
            accent if i % 2 else shade(accent, 0.89))
        if i:
            box(0, -1.216, 1.81 + i * 0.155, 3.03 - i * 0.53, 0.16, 0.151, "#E1BA8A")
    box(0.84, 0.62, 2.12, 0.40, 0.46, 0.86, "#9D6858")
    box(0.84, 0.62, 2.98, 0.55, 0.54, 0.14, DARK_WOOD)
    door(box, 0.75, -1.21, 0.14, 0.60, 1.21, shade(accent, 0.76))
    front_window(box, -0.65, -1.204, 0.70, 0.79, 0.59)
    side_window(box, 1.52, 0.38, 0.68, 0.73, 0.61)
    box(0.75, -1.35, 0.03, 0.94, 0.55, 0.12, "#A79078")
    box(0.75, -1.62, 0.02, 0.94, 0.16, 0.07, "#C9B395")


def factory(box, accent):
    box(0, 0, 0.0, 3.78, 3.05, 0.18, "#B1AC99")
    box(0, 0.04, 0.18, 3.59, 2.81, 1.52, "#BD8667")
    for x in (-1.18, 0.02, 1.22):
        for i in range(4):
            box(x + i * 0.12, 0.03, 1.69 + i * 0.14, 1.19 - 0.24 * i, 2.91,
                0.14, shade(accent, 0.73 + 0.06 * i))
    for x in (-1.18, 0.02, 1.22):
        front_window(box, x, -1.375, 0.95, 0.75, 0.38)
    box(0.77, -1.45, 0.19, 1.3, 0.12, 0.56, METAL)
    for i in range(4):
        box(0.77, -1.52, 0.23 + 0.11 * i, 1.16, 0.032, 0.06, "#8F9A96")
    for x, y, height in ((0.88, 0.95, 1.55), (-0.51, 0.99, 1.13)):
        box(x, y, 1.80, 0.39, 0.43, height, "#835745")
        box(x, y, 1.80 + height * 0.5, 0.40, 0.44, 0.17, IVORY)
        box(x, y, 1.80 + height, 0.55, 0.55, 0.13, "#563D37")
    side_window(box, 1.813, 0.36, 0.64, 0.80, 0.64)


def streetlight(box, accent):
    box(0, 0, 0, 0.58, 0.59, 0.13, METAL)
    box(0, 0, 0.13, 0.29, 0.28, 0.18, INK)
    box(0, 0, 0.31, 0.18, 0.18, 2.15, METAL)
    box(0, -0.28, 2.39, 0.18, 0.70, 0.14, METAL)
    box(0, -0.67, 2.34, 0.48, 0.54, 0.17, INK)
    box(0, -0.67, 2.28, 0.39, 0.45, 0.063, "#FBD991")
    box(0, -0.02, 1.22, 0.2, 0.2, 0.08, accent)


def traffic(box, accent):
    box(0, 0, 0, 0.60, 0.6, 0.13, METAL)
    box(0, 0, 0.13, 0.16, 0.16, 2.22, METAL)
    box(0, -0.08, 1.53, 0.51, 0.40, 1.10, INK)
    for z, colour in [(1.68, "#68C486"), (1.99, "#C9994D"), (2.30, "#B55254")]:
        box(0, -0.31, z, 0.24, 0.075, 0.22, colour)
        box(0, -0.344, z + 0.211, 0.32, 0.14, 0.055, RUBBER)
    box(0.0, 0, 0.43, 0.175, 0.175, 0.13, accent)


def rails(box, accent):
    box(0, 0, 0, 2.25, 3.78, 0.10, "#AEA791")
    for y in (-1.57, -1.03, -0.50, 0.03, 0.56, 1.09, 1.63):
        box(0, y, 0.10, 1.98, 0.19, 0.12, DARK_WOOD)
    for x in (-0.68, 0.68):
        box(x, 0, 0.19, 0.15, 3.80, 0.13, METAL)
        box(x, 0, 0.32, 0.115, 3.80, 0.035, "#ADB6B7")


def sign(box, accent):
    box(0, 0, 0, 0.54, 0.52, 0.13, METAL)
    box(0, 0, 0.13, 0.15, 0.15, 1.70, "#7B8274")
    box(0, -0.03, 1.35, 1.16, 0.20, 0.67, INK)
    box(0, -0.142, 1.414, 1.02, 0.055, 0.544, accent)
    box(-0.08, -0.181, 1.648, 0.54, 0.035, 0.13, WHITE)
    for i in range(3):
        box(0.32 + i * 0.068, -0.182, 1.54 + i * 0.042, 0.07, 0.035,
            0.34 - i * 0.084, WHITE)


def fence(box, accent):
    for x in (-1.28, 0, 1.28):
        box(x, 0, 0, 0.22, 0.23, 1.25, DARK_WOOD)
        box(x, 0, 1.25, 0.16, 0.16, 0.09, WOOD)
    for z in (0.35, 0.77):
        box(0, 0.02, z, 2.79, 0.13, 0.13, shade(accent, 0.8))
    for x in (-0.86, -0.43, 0.43, 0.86):
        box(x, -0.045, 0.14, 0.18, 0.15, 0.95, accent)
        box(x, -0.045, 1.09, 0.12, 0.12, 0.085, accent)


def bridge(box, accent):
    for y in (-1.38, 1.38):
        box(0, y, 0, 2.55, 0.57, 0.60, "#8D8B79")
        box(0, y, 0.60, 2.65, 0.63, 0.11, "#B4AA8E")
    box(0, 0, 0.68, 2.53, 3.30, 0.24, METAL)
    for i in range(12):
        box(0, -1.48 + i * 0.268, 0.92, 2.45, 0.258, 0.085, WOOD if i % 2 else "#A7744C")
    for x in (-1.11, 1.11):
        for y in (-1.52, -0.77, 0, 0.77, 1.52):
            box(x, y, 0.96, 0.14, 0.14, 0.65, shade(accent, 0.76))
        box(x, 0, 1.57, 0.20, 3.28, 0.14, accent)


def tree(box, accent):
    box(0, 0, 0, 1.30, 1.24, 0.11, GRASS)
    box(0, 0, 0.11, 0.40, 0.40, 1.45, WOOD)
    box(0.28, -0.02, 1.09, 0.41, 0.24, 0.24, DARK_WOOD)
    box(0, 0, 1.32, 1.62, 1.51, 0.42, LEAF)
    box(-0.08, 0.02, 1.74, 1.91, 1.74, 0.48, MOSS)
    box(0.13, -0.13, 2.22, 1.52, 1.44, 0.36, "#97AB5D")
    box(-0.11, 0.03, 2.58, 1.00, 0.97, 0.27, MOSS)
    box(0.18, 0.08, 2.85, 0.48, 0.48, 0.16, GRASS)
    for x, y, z, colour in [
        (0.72, -0.46, 1.79, LEAF), (-0.65, -0.53, 1.77, LEAF),
        (0.68, -0.33, 2.19, GRASS), (-0.39, -0.72, 2.03, "#97AB5D"),
    ]:
        box(x, y, z, 0.38, 0.37, 0.29, colour)


def bench(box, accent):
    for x in (-0.78, 0.78):
        for y in (-0.27, 0.30):
            box(x, y, 0, 0.17, 0.18, 0.61, METAL)
        box(x, 0, 0.52, 0.18, 0.74, 0.13, INK)
        box(x, 0.35, 0.61, 0.13, 0.13, 0.70, METAL)
        box(x, -0.20, 0.70, 0.12, 0.12, 0.21, METAL)
        box(x, -0.07, 0.91, 0.15, 0.56, 0.09, INK)
    for y in (-0.30, -0.085, 0.13, 0.345):
        box(0, y, 0.64, 1.99, 0.18, 0.11, accent)
    for z in (0.94, 1.20):
        box(0, 0.31, z, 1.99, 0.13, 0.21, shade(accent, 0.89))


def flower(box, accent):
    box(0, 0, 0, 0.91, 0.87, 0.10, "#A3B16D")
    box(0, 0, 0.1, 0.70, 0.68, 0.35, "#AF795F")
    box(0, 0, 0.45, 0.84, 0.82, 0.12, "#C28762")
    box(0, 0.0, 0.57, 0.62, 0.59, 0.045, DARK_WOOD)
    box(0, 0, 0.615, 0.115, 0.11, 0.68, LEAF)
    box(-0.14, 0, 0.81, 0.22, 0.115, 0.08, MOSS)
    box(0.14, 0.04, 0.93, 0.22, 0.12, 0.08, LEAF)
    box(0, 0, 1.28, 0.29, 0.19, 0.29, GOLD)
    for x, z in ((-0.24, 1.30), (0.24, 1.30), (0, 1.51), (0, 1.11)):
        box(x, 0.01, z, 0.22, 0.16, 0.21, accent)


def hill(box, accent):
    for x, y, z, w, d, h, colour in [
        (0, 0, 0, 3.54, 2.97, 0.27, GRASS),
        (-0.13, 0.07, 0.27, 3.02, 2.54, 0.31, MOSS),
        (0.14, 0.21, 0.58, 2.58, 2.03, 0.32, "#98AF68"),
        (-0.28, 0.33, 0.90, 1.74, 1.56, 0.36, LEAF),
        (-0.32, 0.44, 1.26, 1.41, 1.29, 0.31, MOSS),
        (-0.57, 0.46, 1.57, 0.82, 0.87, 0.25, "#A5BD6D"),
        (1.08, 0.35, 0.90, 0.63, 0.71, 0.18, GRASS),
        (0.86, -0.37, 0.90, 0.58, 0.46, 0.16, "#B0B29B"),
        (1.13, -0.43, 0.90, 0.36, 0.41, 0.10, "#8C957E"),
    ]:
        box(x, y, z, w, d, h, colour)
    for x, y, z in [(-1.34, -0.75, 0.58), (0.92, -0.71, 0.90), (-0.57, 0.46, 1.82)]:
        box(x, y, z, 0.10, 0.12, 0.12, accent)


def map_prop(box, accent):
    for i, (y, colour) in enumerate(((0.05, IVORY), (-0.02, "#F7F3D6"), (-0.09, IVORY))):
        x = (i - 1) * 0.68
        box(x, y, 0.11 + i * 0.03, 0.72, 0.17, 1.37, colour)
        box(x - 0.18, y - 0.10, 1.12, 0.28, 0.040, 0.18, "#ABBF82")
        box(x + 0.16, y - 0.098, 0.37, 0.26, 0.045, 0.25, "#C4D394")
        box(x + 0.07, y - 0.101, 0.80, 0.12, 0.042, 0.19, "#99B9A0")
        box(x, y - 0.126, 0.94 - i * 0.17, 0.60, 0.035, 0.052, accent)
        if i != 2:
            box(x + 0.27, y - 0.128, 0.78 - i * 0.17, 0.056, 0.033, 0.21, accent)
    box(0.65, -0.233, 0.53, 0.09, 0.046, 0.11, ROSE)
    box(0.65, -0.234, 0.64, 0.21, 0.052, 0.21, ROSE)
    box(0.65, -0.265, 0.70, 0.078, 0.018, 0.078, WHITE)


def ticket(box, accent):
    box(0, 0.01, 0.15, 2.06, 0.091, 0.98, "#C2AD88")
    box(0, 0.007, 0.19, 2.24, 0.093, 0.88, IVORY)
    box(0, -0.046, 0.22, 2.12, 0.05, 0.82, shade(accent, 1.08))
    box(-0.88, -0.077, 0.32, 0.10, 0.03, 0.62, WHITE)
    for z in (0.32, 0.45, 0.58, 0.71, 0.84):
        box(0.55, -0.08, z, 0.042, 0.029, 0.069, IVORY)
    box(-0.29, -0.08, 0.46, 0.48, 0.03, 0.29, WHITE)
    box(-0.29, -0.10, 0.61, 0.31, 0.018, 0.09, GLASS)
    for x in (-0.42, -0.16):
        box(x, -0.103, 0.39, 0.10, 0.020, 0.081, METAL)
    box(0.81, -0.08, 0.52, 0.22, 0.028, 0.19, WHITE)
    box(0.81, -0.101, 0.58, 0.10, 0.016, 0.063, accent)


def suitcase(box, accent):
    for x in (-0.54, 0.54):
        box(x, 0.02, 0, 0.20, 0.40, 0.14, INK)
    box(0, 0, 0.14, 1.57, 0.68, 1.13, accent)
    box(0, 0, 1.27, 1.48, 0.68, 0.13, shade(accent, 0.82))
    box(0, -0.343, 0.27, 1.40, 0.07, 0.92, shade(accent, 1.08))
    for x in (-0.46, 0.46):
        box(x, -0.392, 0.24, 0.12, 0.049, 0.98, DARK_WOOD)
        box(x, -0.419, 0.54, 0.17, 0.029, 0.17, GOLD)
    for x in (-0.24, 0.24):
        box(x, 0.0, 1.40, 0.15, 0.18, 0.22, INK)
    box(0, 0, 1.58, 0.59, 0.19, 0.10, INK)
    box(0.04, -0.399, 0.76, 0.37, 0.045, 0.22, IVORY)
    box(0.04, -0.428, 0.85, 0.17, 0.017, 0.045, ROSE)


def legs(box, spacing, ends, h, colour, hoof=None):
    for x in (-spacing, spacing):
        for y in ends:
            box(x, y, 0, 0.20, 0.23, h, colour)
            if hoof:
                box(x, y - 0.025, 0, 0.225, 0.27, 0.16, hoof)


def dog(box, accent):
    fur = "#BD8456"
    legs(box, 0.33, (-0.47, 0.60), 0.55, fur, DARK_WOOD)
    box(0, 0.15, 0.50, 0.89, 1.47, 0.61, fur)
    box(0, 0.36, 1.10, 0.70, 0.88, 0.15, "#A46745")
    box(0, -0.49, 0.78, 0.64, 0.64, 0.60, "#D8A075")
    box(0, -0.77, 1.10, 0.87, 0.68, 0.61, fur)
    box(0, -1.106, 1.13, 0.57, 0.38, 0.27, IVORY)
    box(0, -1.318, 1.26, 0.23, 0.081, 0.14, INK)
    for x in (-0.33, 0.33):
        box(x, -1.125, 1.46, 0.12, 0.040, 0.13, INK)
        box(x * 1.40, -0.76, 1.23, 0.23, 0.40, 0.49, DARK_WOOD)
    box(0, -0.515, 0.97, 0.68, 0.21, 0.12, accent)
    box(0.26, -0.622, 0.89, 0.18, 0.085, 0.17, GOLD)
    box(0, 0.97, 0.91, 0.20, 0.38, 0.22, fur)
    box(0, 1.16, 1.07, 0.19, 0.22, 0.26, DARK_WOOD)


def cat(box, accent):
    fur = "#8A93A2"
    dark = "#535D69"
    legs(box, 0.22, (-0.41, 0.43), 0.41, fur, dark)
    box(0, 0.07, 0.37, 0.69, 1.14, 0.53, fur)
    box(0, -0.52, 0.62, 0.72, 0.55, 0.54, "#A7ADB7")
    for x in (-0.27, 0.27):
        box(x, -0.54, 1.12, 0.21, 0.23, 0.26, fur)
        box(x, -0.657, 1.17, 0.122, 0.043, 0.14, "#DEA29A")
        box(x * 0.83, -0.807, 0.91, 0.16, 0.039, 0.119, "#BCD264")
        box(x * 0.83, -0.833, 0.92, 0.052, 0.018, 0.09, INK)
    box(0, -0.81, 0.68, 0.34, 0.11, 0.16, "#D9D2C0")
    box(0, -0.878, 0.80, 0.095, 0.03, 0.057, ROSE)
    for x in (-0.27, 0.27):
        box(x, -0.865, 0.752, 0.30, 0.028, 0.024, WHITE)
        box(x, -0.865, 0.70, 0.27, 0.028, 0.024, WHITE)
    box(0, 0.73, 0.60, 0.16, 0.28, 0.17, fur)
    box(0, 0.93, 0.66, 0.16, 0.16, 0.67, fur)
    box(0, 0.83, 1.33, 0.16, 0.34, 0.15, dark)


def bird(box, accent):
    for x in (-0.17, 0.17):
        box(x, -0.02, 0, 0.16, 0.24, 0.08, GOLD)
        box(x, 0.01, 0.08, 0.08, 0.075, 0.26, "#D8A144")
    box(0, 0.1, 0.32, 0.65, 0.82, 0.54, accent)
    box(0, -0.20, 0.55, 0.57, 0.59, 0.50, shade(accent, 1.19))
    box(0, -0.33, 0.41, 0.42, 0.30, 0.38, IVORY)
    for x in (-0.225, 0.225):
        box(x, -0.502, 0.81, 0.096, 0.037, 0.104, INK)
    box(0, -0.54, 0.665, 0.23, 0.21, 0.16, GOLD)
    box(0, -0.675, 0.687, 0.14, 0.07, 0.10, "#E8A84E")
    for x in (-0.40, 0.40):
        box(x, 0.22, 0.40, 0.20, 0.56, 0.31, shade(accent, 0.76))
        box(x, 0.41, 0.51, 0.19, 0.27, 0.08, shade(accent, 1.22))
    box(0, 0.625, 0.525, 0.33, 0.38, 0.21, shade(accent, 0.75))


def horse(box, accent):
    fur = "#A66646"
    hoof = "#443931"
    legs(box, 0.39, (-0.64, 0.82), 1.03, fur, hoof)
    box(0, 0.16, 0.92, 1.04, 1.80, 0.74, fur)
    box(0, 0.19, 1.66, 0.82, 1.47, 0.18, "#B77B51")
    box(0, -0.64, 1.21, 0.66, 0.72, 0.94, fur)
    box(0, -0.81, 2.15, 0.55, 0.55, 0.35, fur)
    box(0, -1.11, 1.97, 0.62, 0.53, 0.45, fur)
    box(0, -1.38, 1.99, 0.57, 0.25, 0.24, "#C48D67")
    box(0, -1.522, 2.065, 0.37, 0.035, 0.085, DARK_WOOD)
    box(0, -0.50, 1.73, 0.20, 0.30, 0.78, DARK_WOOD)
    for x in (-0.23, 0.23):
        box(x, -0.90, 2.42, 0.18, 0.20, 0.27, fur)
        box(x, -1.012, 2.48, 0.088, 0.037, 0.14, "#D69773")
        box(x * 1.04, -1.364, 2.26, 0.11, 0.05, 0.105, INK)
    box(0, 1.15, 1.22, 0.25, 0.22, 0.52, DARK_WOOD)
    box(0, 1.32, 0.71, 0.26, 0.23, 0.62, DARK_WOOD)


def river(box, accent):
    box(0, 0, 0, 3.38, 2.95, 0.13, "#619DAA")
    box(-1.43, 0, 0.13, 0.63, 2.95, 0.11, "#C4BC89")
    box(1.45, 0, 0.13, 0.58, 2.95, 0.11, "#B5BA7B")
    for x, y, w, d, colour in [
        (-0.87, 0.85, 0.51, 0.54, "#70B5B8"), (-0.71, -0.63, 0.58, 0.48, "#76B8BD"),
        (0.50, -0.46, 0.60, 0.35, "#5398AA"), (0.23, 0.54, 0.72, 0.53, "#5998AE"),
        (-0.24, -0.77, 0.77, 0.13, GLASS), (0.58, -0.16, 0.58, 0.117, GLASS),
        (-0.67, 0.20, 0.55, 0.112, GLASS), (0.31, 1.10, 0.58, 0.104, GLASS),
    ]:
        box(x, y, 0.131, w, d, 0.024, colour)
    for x, y in [(-1.40, -0.88), (1.46, 0.63), (1.45, 1.11)]:
        box(x, y, 0.24, 0.22, 0.21, 0.11, LEAF)
        box(x + 0.08, y, 0.24, 0.15, 0.17, 0.18, MOSS)


def fire(box, accent):
    box(0, 0, 0, 1.70, 1.60, 0.12, "#796D66")
    for x, y in [(-0.65, -0.58), (0, -0.69), (0.65, -0.58), (0.72, 0.03),
                 (0.60, 0.62), (0, 0.73), (-0.60, 0.60), (-0.73, 0.02)]:
        box(x, y, 0.12, 0.28, 0.28, 0.19, "#A09B83")
    box(0, 0, 0.125, 1.11, 0.28, 0.21, DARK_WOOD)
    box(0, 0, 0.25, 0.28, 1.10, 0.21, WOOD)
    for x, y, z, w, d, h, colour in [
        (0.02, 0.02, 0.44, 0.72, 0.72, 0.25, "#D86143"),
        (-0.18, -0.13, 0.65, 0.58, 0.48, 0.28, "#F48A48"),
        (0.12, 0.07, 0.65, 0.53, 0.53, 0.42, "#F4A64F"),
        (0.096, -0.075, 1.07, 0.34, 0.34, 0.40, "#F6BE5F"),
        (-0.02, -0.05, 1.47, 0.18, 0.18, 0.24, "#F9D76E"),
        (-0.31, -0.13, 0.93, 0.20, 0.20, 0.27, "#F6974C"),
        (0.42, 0.18, 1.27, 0.11, 0.11, 0.12, "#FFCC6D"),
        (-0.32, -0.32, 1.56, 0.10, 0.10, 0.10, "#F29F55"),
    ]:
        box(x, y, z, w, d, h, colour)


ASSETS = {
    "train": train, "bus": bus, "car": car, "bicycle": bicycle,
    "boat": boat, "plane": plane, "truck": truck, "trolley": trolley,
    "shop": shop, "hospital": hospital, "school": school, "house": house, "factory": factory,
    "streetlight": streetlight, "traffic": traffic, "rails": rails, "sign": sign,
    "fence": fence, "bridge": bridge, "tree": tree, "bench": bench, "flower": flower,
    "hill": hill, "map": map_prop, "ticket": ticket, "suitcase": suitcase,
    "dog": dog, "cat": cat, "bird": bird, "horse": horse, "river": river, "fire": fire,
}
ALIASES = {
    "bike": "bicycle", "airplane": "plane", "aeroplane": "plane",
    "shopping trolley": "trolley", "shopping cart": "trolley", "street light": "streetlight",
    "traffic light": "traffic", "traffic lights": "traffic", "railway": "rails",
    "railway tracks": "rails", "campfire": "fire",
}


def draw(box, name, accent):
    """Draw a known asset using box(x, y, z, w, d, h, hexcolor)."""
    if not isinstance(name, str):
        return False
    label = name.strip().lower().replace("_", " ").replace("-", " ")
    painter = ASSETS.get(ALIASES.get(label, label))
    if painter is None:
        return False
    if isinstance(accent, str) and re.fullmatch(r"#[0-9a-f]{3}", accent, re.I):
        accent = "#" + "".join(channel * 2 for channel in accent[1:])
    if not isinstance(accent, str) or not re.fullmatch(r"#[0-9a-f]{6}", accent, re.I):
        accent = "#6E91A4"
    painter(box, accent)
    return True
