"""
@project AncestorTree
@file docs/04-build/game-art/draw_nhan_vat.py
@description Character design sheet: gender x age x outfit, clothing colour variants,
             movement directions + walk frames. Sprites are built from parameters so the
             same rules can later drive the 3D character customiser.
             Pure Python (no deps). Outputs 1x PNG + 3x preview.
@version 0.1.0
@updated 2026-12-02
"""

import os
import struct
import sys
import zlib

W, H = 360, 300
BG = (246, 240, 228); GRID = (232, 224, 208); LABEL = (90, 70, 60); HEAD_C = (150, 60, 40)

SKIN = (240, 200, 160); SKIN_D = (214, 170, 130)
HAIR = (36, 30, 28); HAIR_L = (70, 58, 54); GRAY = (196, 196, 202); GRAY_D = (150, 150, 158)
EYE = (40, 30, 30); MOUTH = (190, 110, 100); BLUSH = (236, 160, 150)
SHOE = (54, 42, 38); WHITE_PANTS = (238, 238, 240); CANE = (120, 84, 50); KHAN = (34, 40, 90)

# (top, bottom) clothing palettes — names shown in the sheet
PALETTES = [
    ('XANH', (60, 110, 190), (44, 52, 72)),
    ('TRANG', (236, 236, 232), (64, 64, 74)),
    ('DO', (200, 52, 52), (52, 52, 62)),
    ('VANG', (236, 190, 60), (70, 90, 130)),
    ('LA', (70, 150, 90), (196, 176, 136)),
    ('TIM', (130, 80, 170), (42, 42, 52)),
]
AO_DAI_M = (40, 50, 110)
AO_DAI_F = (200, 40, 60)

AGES = {  # head radius, torso height, leg height, body width
    'child': dict(head=5, torso=7, legs=7, bw=8),
    'youth': dict(head=6, torso=10, legs=12, bw=8),
    'adult': dict(head=6, torso=11, legs=12, bw=10),
    'elder': dict(head=6, torso=10, legs=11, bw=10),
}

px = [[BG] * W for _ in range(H)]


def mul(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c)


# ─── Sprite builder ───────────────────────────────────────────────────────────
class Sprite:
    def __init__(self):
        self.p = {}

    def put(self, x, y, c):
        self.p[(int(x), int(y))] = c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1)):
            for x in range(int(x0), int(x1)):
                self.p[(x, y)] = c

    def disc(self, cx, cy, r, c, cond=None):
        for y in range(int(cy - r), int(cy + r) + 1):
            for x in range(int(cx - r), int(cx + r) + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.6 and (cond is None or cond(x, y)):
                    self.p[(x, y)] = c

    def outlined(self):
        out = dict(self.p)
        for (x, y), c in self.p.items():
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in self.p and q not in out:
                    out[q] = mul(c, 0.42)
        return out


def make_sprite(gender, age, top, bottom, outfit='casual', direction='down', frame=0):
    a = AGES[age]
    s = Sprite()
    cx, feet = 16, 46
    leg_top = feet - a['legs']
    torso_top = leg_top - a['torso']
    hr = a['head']
    hy = torso_top - hr + 1
    bw = a['bw'] if direction in ('down', 'up') else a['bw'] - 3
    elder, child = age == 'elder', age == 'child'
    hair_c = GRAY if elder else HAIR
    hair_l = GRAY_D if elder else HAIR_L
    aodai = outfit == 'aodai'
    if aodai:
        top = AO_DAI_M if gender == 'M' else AO_DAI_F
    lstep = 1 if frame == 1 else 0
    rstep = 1 if frame == 2 else 0

    # Legs
    leg_c = WHITE_PANTS if aodai else (SKIN if gender == 'F' else bottom)
    if direction in ('down', 'up'):
        s.rect(cx - 3, leg_top, cx, feet - lstep, leg_c)
        s.rect(cx + 1, leg_top, cx + 4, feet - rstep, leg_c)
        s.rect(cx - 3, feet - 2 - lstep, cx, feet - lstep, SHOE)
        s.rect(cx + 1, feet - 2 - rstep, cx + 4, feet - rstep, SHOE)
    else:
        off = (frame == 1) * 2 - (frame == 2) * 2
        s.rect(cx - 2 + off, leg_top, cx + 1 + off, feet, mul(leg_c, 0.85))
        s.rect(cx - 1 - off, leg_top, cx + 2 - off, feet, leg_c)
        s.rect(cx - 3 + off, feet - 2, cx + 1 + off, feet, SHOE)
        s.rect(cx - 2 - off, feet - 2, cx + 2 - off, feet, SHOE)
    if gender == 'M' and not aodai:
        s.rect(cx - bw // 2, leg_top, cx + bw - bw // 2, leg_top + 2, bottom)  # hips/belt area
        s.put(cx, leg_top + 1, mul(bottom, 0.7))

    # Skirt (female casual) or ao dai tunic lower panel
    if gender == 'F' and not aodai:
        sk = int(a['legs'] * (0.6 if child else 0.55))
        for i in range(sk):
            w = bw // 2 + 1 + i // 3
            s.rect(cx - w, leg_top + i, cx + w + (bw % 2), leg_top + i + 1, bottom if i % 4 else mul(bottom, 0.9))
    if aodai:
        ln = int(a['legs'] * 0.65)
        for i in range(ln):
            w = (bw // 2 - 1) + i // 4
            s.rect(cx - w, leg_top + i, cx + w + 1, leg_top + i + 1, top)
        s.rect(cx, leg_top + 2, cx + 1, leg_top + ln, mul(top, 0.8))  # panel seam

    # Torso
    tw0, tw1 = cx - bw // 2, cx + bw - bw // 2
    if gender == 'F' and not child:
        s.rect(tw0, torso_top, tw1, leg_top - 3, top); s.rect(tw0 + 1, leg_top - 3, tw1 - 1, leg_top + 1, top)
    else:
        s.rect(tw0, torso_top, tw1, leg_top + (0 if gender == 'M' else 1), top)
    s.rect(tw1 - 1, torso_top + 1, tw1, leg_top, mul(top, 0.8))
    s.rect(tw0, torso_top + 1, tw0 + 1, leg_top - 2, mul(top, 1.12))
    if direction == 'down':
        if aodai:
            s.rect(cx - 1, torso_top, cx + 2, torso_top + 2, mul(top, 0.7))  # mandarin collar
            s.rect(cx + 1, torso_top + 2, cx + 2, torso_top + 6, mul(top, 0.8))  # buttoned flap
        else:
            s.put(cx, torso_top, SKIN); s.put(cx + 1, torso_top, SKIN); s.put(cx, torso_top + 1, SKIN)
            if gender == 'M':
                for y in range(torso_top + 3, leg_top - 1, 3):
                    s.put(cx, y, mul(top, 0.7))  # shirt buttons
    if elder:
        for k in range(2):  # slight stoop: shift shoulders forward a pixel
            s.put(tw0 - 1, torso_top + 1 + k, top)

    # Arms
    arm_len = a['torso'] - 1
    if direction in ('down', 'up'):
        for side, step in ((-1, lstep), (1, rstep)):
            ax0 = tw0 - 2 if side < 0 else tw1
            ln = arm_len - step + (1 if (side < 0 and rstep) or (side > 0 and lstep) else 0)
            s.rect(ax0, torso_top + 1, ax0 + 2, torso_top + 1 + ln, mul(top, 0.92))
            s.rect(ax0, torso_top + 1 + ln, ax0 + 2, torso_top + 3 + ln, SKIN)
    else:
        sw = (frame == 1) - (frame == 2)
        s.rect(cx - 1 + sw, torso_top + 1, cx + 1 + sw, torso_top + 1 + arm_len, mul(top, 0.9))
        s.rect(cx - 1 + sw, torso_top + 1 + arm_len, cx + 1 + sw, torso_top + 3 + arm_len, SKIN)
    if elder and direction == 'down':
        s.rect(tw1 + 2, torso_top + arm_len - 1, tw1 + 3, feet, CANE)  # walking cane
        s.rect(tw1 + 1, torso_top + arm_len - 1, tw1 + 4, torso_top + arm_len, CANE)

    # Head
    s.disc(cx, hy, hr, SKIN)
    s.disc(cx + 1, hy + 1, hr - 1, SKIN_D, cond=lambda x, y: (x - cx) + (y - hy) > hr - 1)
    s.put(cx, hy + hr, SKIN)  # neck

    above = lambda y0: (lambda x, y: y < y0)
    if direction == 'down':
        # hair
        s.disc(cx, hy, hr, hair_c, cond=above(hy - 1))
        s.put(cx - hr, hy, hair_c); s.put(cx + hr, hy, hair_c)
        s.put(cx - 1, hy - hr + 1, hair_l); s.put(cx - 2, hy - hr + 2, hair_l)
        s.rect(cx - hr + 1, hy - 2, cx + hr, hy - 1, hair_c)  # fringe
        if gender == 'M' and not elder:
            s.put(cx + 1, hy - 1, hair_c); s.put(cx + 2, hy - 1, hair_c)  # side-swept bangs
        if gender == 'F':
            if child:  # pigtails with red ties
                for d in (-1, 1):
                    s.disc(cx + d * (hr + 1), hy + 1, 2, hair_c)
                    s.put(cx + d * (hr + 1), hy - 1, (220, 60, 60))
            elif age == 'youth':  # long straight hair
                s.rect(cx - hr - 1, hy - 1, cx - hr + 1, torso_top + 6, hair_c)
                s.rect(cx + hr, hy - 1, cx + hr + 2, torso_top + 6, hair_c)
            else:  # bun
                s.disc(cx, hy - hr - 1, 2.5, hair_c)
                s.rect(cx - hr - 1, hy - 1, cx - hr + 1, hy + 3, hair_c)
                s.rect(cx + hr, hy - 1, cx + hr + 2, hy + 3, hair_c)
        if aodai and gender == 'M' and age in ('adult', 'elder'):  # khan dong (headwrap)
            for y in range(hy - hr - 1, hy - 1):
                s.rect(cx - hr - 1, y, cx + hr + 2, y + 1, KHAN if (y - hy) % 2 else mul(KHAN, 1.4))
        # face
        if elder:
            s.rect(cx - 3, hy + 1, cx - 1, hy + 2, EYE); s.rect(cx + 2, hy + 1, cx + 4, hy + 2, EYE)
            s.rect(cx - 3, hy - 1, cx - 1, hy, GRAY_D); s.rect(cx + 2, hy - 1, cx + 4, hy, GRAY_D)
        else:
            s.put(cx - 2, hy + 1, EYE); s.put(cx + 2, hy + 1, EYE)
            if gender == 'F':
                s.put(cx - 3, hy, EYE); s.put(cx + 3, hy, EYE)
        if child or gender == 'F':
            s.put(cx - 3, hy + 2, BLUSH); s.put(cx + 3, hy + 2, BLUSH)
        s.put(cx, hy + 3, MOUTH)
        if elder and gender == 'M':
            s.rect(cx - 1, hy + 3, cx + 2, hy + 4, GRAY)
            s.rect(cx - 1, hy + 4, cx + 2, hy + 7, GRAY); s.put(cx, hy + 7, GRAY)
    elif direction == 'up':
        s.disc(cx, hy, hr, hair_c)
        s.put(cx - 1, hy - hr + 1, hair_l); s.put(cx + 1, hy - 2, hair_l)
        if gender == 'F':
            if age == 'youth':
                s.rect(cx - hr, hy, cx + hr + 1, torso_top + 7, hair_c)
            elif child:
                for d in (-1, 1):
                    s.disc(cx + d * (hr + 1), hy + 1, 2, hair_c)
            else:
                s.disc(cx, hy - 1, 3, hair_l); s.disc(cx, hy - 1, 2, hair_c)
        if aodai and gender == 'M' and age in ('adult', 'elder'):
            for y in range(hy - hr - 1, hy + 1):
                s.rect(cx - hr - 1, y, cx + hr + 2, y + 1, KHAN if (y - hy) % 2 else mul(KHAN, 1.4))
    else:  # 'left' (right is mirrored)
        s.disc(cx, hy, hr, hair_c, cond=lambda x, y: y < hy - 1 or x > cx + 1)
        s.put(cx - hr - 1, hy + 1, SKIN)  # nose
        s.put(cx - 3, hy + 1, EYE)
        s.put(cx - 3, hy + 3, MOUTH)
        if gender == 'F' and age == 'youth':
            s.rect(cx + 1, hy, cx + hr + 1, torso_top + 6, hair_c)
        elif gender == 'F' and not child:
            s.disc(cx + hr, hy - 2, 2.5, hair_c)
        elif gender == 'F' and child:
            s.disc(cx + hr + 1, hy + 1, 2, hair_c)
        if elder and gender == 'M':
            s.rect(cx - 3, hy + 3, cx, hy + 6, GRAY)

    sprite = s.outlined()
    if direction == 'right':
        sprite = {(32 - x, y): c for (x, y), c in sprite.items()}
    return sprite


# ─── Sheet drawing ────────────────────────────────────────────────────────────
def put(x, y, c):
    if 0 <= x < W and 0 <= y < H:
        px[y][x] = c


def rect(x0, y0, x1, y1, c):
    for y in range(max(0, y0), min(H, y1)):
        for x in range(max(0, x0), min(W, x1)):
            px[y][x] = c


def blit(sprite, ox, oy):
    for (x, y), c in sprite.items():
        put(ox + x, oy + y, c)
    for x in range(ox + 9, ox + 24):  # ground shadow
        if 0 <= oy + 47 < H:
            px[oy + 47][x] = mul(px[oy + 47][x], 0.85)


FONT = {
    'A': "010101111101101", 'B': "110101110101110", 'C': "011100100100011", 'D': "110101101101110",
    'E': "111100110100111", 'G': "011100101101011", 'H': "101101111101101", 'I': "111010010010111",
    'K': "101101110101101", 'L': "100100100100111", 'M': "101111111101101", 'N': "111101101101101",
    'O': "111101101101111", 'P': "111101111100100", 'R': "110101110101101", 'S': "011100010001110",
    'T': "111010010010010", 'U': "101101101101111", 'V': "101101101101010", 'X': "101101010101101",
    'Y': "101101010010010", 'Q': "111101101111001", '/': "001001010100100", ' ': "000000000000000",
    '1': "010110010010111", '2': "110001010100111", '3': "110001010001110", '4': "101101111001001",
}


def text(x, y, s, c=LABEL):
    for ch in s:
        bits = FONT.get(ch, FONT[' '])
        for i, b in enumerate(bits):
            if b == '1':
                put(x + i % 3, y + i // 3, c)
        x += 4


def swatch(x, y, c):
    rect(x, y, x + 6, y + 4, c)
    for i in range(6):
        put(x + i, y + 4, mul(c, 0.5))


def draw():
    # light grid
    for y in range(0, H, 12):
        rect(0, y, W, y + 1, GRID)
    for x in range(0, W, 12):
        rect(x, 0, x + 1, H, GRID)

    # Section A: gender x age x outfit
    text(8, 6, "GIOI TINH / DO TUOI / TRANG PHUC", HEAD_C)
    cols = [('M', 'casual', 'NAM', 'THUONG'), ('F', 'casual', 'NU', 'THUONG'),
            ('M', 'aodai', 'NAM', 'AO DAI'), ('F', 'aodai', 'NU', 'AO DAI')]
    rows = [('child', 'TRE EM'), ('youth', 'THANH NIEN'), ('adult', 'TRUNG NIEN'), ('elder', 'CAO TUOI')]
    X0, Y0, CW, CH = 50, 26, 36, 52
    for j, (g, o, l1, l2) in enumerate(cols):
        text(X0 + j * CW + 10, Y0 - 12 + 0, l1)
        text(X0 + j * CW + 4, Y0 - 6, l2)
    female_tops = [(230, 110, 140), (236, 170, 60), (110, 170, 200), (150, 110, 180)]
    for i, (age, label) in enumerate(rows):
        text(4, Y0 + i * CH + 26, label)
        for j, (g, o, _, _) in enumerate(cols):
            top = PALETTES[0][1] if g == 'M' else female_tops[i]
            bottom = PALETTES[0][2] if g == 'M' else (60, 80, 140)
            blit(make_sprite(g, age, top, bottom, o), X0 + j * CW, Y0 + i * CH)

    # Section B: clothing colour palettes
    BX = 214
    text(BX, 6, "MAU QUAN AO", HEAD_C)
    for k, (name, top, bottom) in enumerate(PALETTES):
        r, c = divmod(k, 2)
        ox, oy = BX + c * 72, 22 + r * 66
        blit(make_sprite('M', 'adult', top, bottom), ox, oy)
        blit(make_sprite('F', 'adult', top, bottom), ox + 30, oy)
        text(ox + 10, oy + 52, name)
        swatch(ox + 34, oy + 52, top); swatch(ox + 42, oy + 52, bottom)

    # Section C: directions + walk frames
    text(8, 240, "HUONG DI / BUOC DI", HEAD_C)
    seq = [('down', 0), ('down', 1), ('down', 2), ('up', 0), ('left', 0), ('left', 1), ('right', 0), ('right', 2)]
    for k, (d, f) in enumerate(seq):
        blit(make_sprite('M', 'youth', PALETTES[2][1], PALETTES[2][2], 'casual', d, f), 4 + k * 26, 248)
    seqf = [('down', 0), ('up', 0), ('left', 0), ('right', 0)]
    for k, (d, f) in enumerate(seqf):
        blit(make_sprite('F', 'youth', (236, 236, 232), (40, 60, 120), 'casual', d, f), 214 + k * 34, 248)


def save_png(path, scale=1):
    w, h = W * scale, H * scale
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        row = px[y // scale]
        for x in range(w):
            raw.extend(row[x // scale])

    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
    data += chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(data)


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
    draw()
    save_png(os.path.join(out, 'nhan-vat-draft-v1.png'))
    save_png(os.path.join(out, 'nhan-vat-draft-v1@3x.png'), 3)
    print('ok')
