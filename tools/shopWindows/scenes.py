"""What stands in each picture. FRONTS are displays just behind the glass, MIDDLES the furniture of the room, BACKS its far wall."""
import math

from mathutils import Matrix

from things import *

ARMS = [("L UpperArm", "Y", 36), ("R UpperArm", "Y", -36), ("L Forearm", "Y", 6), ("R Forearm", "Y", -6)]
SEATED = [("L Thigh", "X", -86), ("R Thigh", "X", -82), ("L Calf", "X", 84), ("R Calf", "X", 72), ("L UpperArm", "Y", 38), ("R UpperArm", "Y", -38), ("L UpperArm", "X", -32), ("R UpperArm", "X", -24), ("L Forearm", "X", -52), ("R Forearm", "X", -62), ("L Forearm", "Z", -18), ("R Forearm", "Z", 22), ("Head", "X", 8)]
RESTING = SEATED[:4] + [("L UpperArm", "Y", 42), ("R UpperArm", "Y", -42), ("L UpperArm", "X", -14), ("R UpperArm", "X", -10), ("L Forearm", "X", -50), ("R Forearm", "X", -46), ("L Forearm", "Z", -34), ("R Forearm", "Z", 38), ("Head", "X", 6)]
AT_WORK = [("L UpperArm", "Y", 36), ("R UpperArm", "Y", -36), ("L UpperArm", "X", -20), ("R UpperArm", "X", -24), ("L Forearm", "X", -58), ("R Forearm", "X", -64), ("L Forearm", "Z", -25), ("R Forearm", "Z", 25), ("Head", "X", 14)]
PLACE = 2 / 3
EXTRAS = ("pack", "bag", "cup")
WARM = ["#7a2a30", "#2f3d57", "#7a4428", "#c9b79a", "#3f5a48", "#8c8578", "#24262c", "#b98a2e"]


def dummy(s, who, coat, trousers="#34363c", scarf=CREAM, hat=True):
    white = s.paint("#7a766f", 0.5)
    colours = {"skin": white, "gloves": white, "coat": coat, "trousers": trousers, "shoes": "#2a2320", "scarf": scarf, "hat": scarf}
    return s.figure(f"work/{who}.glb", ARMS, colours, hide=EXTRAS + (() if hat else ("hat",)))


def coats(s):
    """The coats alone, for hangers."""
    others = ("skin", "gloves", "trousers", "shoes", "scarf", "hat") + EXTRAS
    pose = [("L UpperArm", "Y", 46), ("R UpperArm", "Y", -46)]
    return [s.figure(f"work/{who}.glb", pose, hide=others) for who in ("w1", "m1", "m7")]


def guest(s, who, pose=SEATED):
    return s.figure(f"rb-{who}/{who}.fbx", pose)


def soft_lamps(s):
    """For shop dummies. A lamp close to their heads makes them white."""
    s.light(0, -3.2, 2.6, 2.2, 150, "#fff4e6", (0, 0, 0.7))
    s.light(-2.4, -1.2, 2.2, 0.8, 34, "#ffeeda", (0, 0, 0.9))


def lamps(s, reach=1.2, power=60):
    s.light(0, -1.6, 2.6, 1.6, power, "#fff4e6", (0, 0, 0.3))
    for x in (-reach, 0, reach):
        s.light(x, -0.3, 1.9, 0.25, power * 0.35, "#ffeeda", (x, 0.05, 0))


# Displays at the glass, 2.4 m wide

def cafe_a(s):
    s.put("potted_plant_04", -1.0, 0.1, height=0.5)
    top = stand(s, -0.55, 0.0, 0, 0.17, 0.16)
    s.put("carrot_cake", -0.55, 0, top, width=0.28)
    for x, y in ((-0.25, -0.12), (-0.1, 0.06)):
        cup(s, x, y, 0)
    s.put("croissant", -0.22, 0.12, 0.012, width=0.17, turn=0.4)
    menu_board(s, 0.22, 0.16, 0, 0.34, 0.46, ["MENÜÜ", "kohv", "kakao", "glögi", "kook"], 0.1)
    s.put("brass_candleholders", 0.56, 0.05, height=0.34, only="_01")
    spruce(s, 0.93, 0.08, 0, 0.66)
    bauble(s, 0.72, -0.15, 0, 0.045, RED)


def cafe_b(s):
    spruce(s, -0.98, 0.1, 0, 0.55)
    for x, h in ((-0.62, 0.2), (-0.52, 0.13), (-0.7, 0.1)):
        candle(s, x, -0.02 + h * 0.4, 0, h, r=0.034)
    s.put("tea_set_01", -0.1, 0.0, width=0.62)
    top = stand(s, 0.48, 0.05, 0, 0.16, 0.2)
    s.put("strawberry_chocolate_cake", 0.48, 0.05, top, width=0.26)
    s.put("potted_plant_01", 0.95, 0.12, height=0.62)
    for x in (0.18, 0.3, 0.72):
        bauble(s, x, -0.18, 0, 0.035)


def restaurant(s):
    for x in (-0.95, 0.55):
        bottle(s, x, 0.1, 0)
        bottle(s, x + 0.1, 0.16, 0)
    for x in (-0.72, -0.6, 0.8, 0.92):
        goblet(s, x, 0.02 + 0.05 * (x > 0), 0, "#5a0f1a" if x < 0 else "#d8c060")
    s.put("brass_candleholders", -0.28, 0.06, height=0.46, only="_02")
    s.put("ceramic_vase_03", 0.1, 0.1, height=0.3)
    s.put("fir_sapling", 0.1, 0.1, 0.2, height=0.42, only="_a")
    for x in (-0.45, 0.32):
        candle(s, x, -0.1, 0, 0.09, r=0.03)
    for x in (-0.12, -0.02, 0.22):
        bauble(s, x, -0.16, 0, 0.034)


def standing(s, x, who, coat, legs, scarf, hat=True, turn=0.0):
    s.turned(x, 0, 0, [(0.001, 0), (0.2, 0), (0.2, 0.012), (0.001, 0.014)], s.paint(STEEL, 0.25, 0.9))
    s.place(dummy(s, who, coat, legs, scarf, hat=hat), x, 0, 0.014, turn=turn)


# Each picture has three places of 0.67 m. The page picks places one by one and changes strong colours, so nothing may reach
# into the next place, and what must keep its colour has to be nearly grey.

def clothes_a(s):
    standing(s, -PLACE, "w1", "#7a2a30", "#2b2d33", "#d8cbb0", turn=0.3)
    standing(s, 0, "m1", "#2f3d57", "#4a4d55", "#a3382e", hat=False, turn=-0.25)
    standing(s, PLACE, "m7", "#6f4a2c", "#33363c", "#8f8a80", turn=0.15)


def clothes_b(s):
    standing(s, -PLACE, "w1", "#a5814f", "#23252b", "#4d5b46", turn=-0.4)
    s.box(0, 0.05, 0, 0.42, 0.36, 0.62, s.paint("#a8a49c", 0.6))
    folded(s, 0, 0.03, 0.62, 5, ["#8c2f36", "#b8ab92", "#33465c", "#a58a5e"])
    s.put("vintage_suitcase", 0.0, -0.3, width=0.5)
    spruce(s, 0, 0.4, 0.62, 0.85, 40, only="_a")
    for x, who, coat, turn in ((PLACE - 0.14, "c4", "#8f3a3a", 0.3), (PLACE + 0.14, "c1", "#3a5a78", -0.3)):
        s.place(dummy(s, who, coat, "#33363c", "#9a958a"), x, 0.04 if who == "c4" else -0.06, 0, height=1.22 if who == "c4" else 1.06, turn=turn)


def books_a(s):
    for x in (-1.0, -0.8, -0.6):
        book(s, x, 0.12, 0, h=0.25, w=0.17)
    top = pile(s, -0.28, 0.05, 0, 7)
    book(s, -0.28, 0.05, top, w=0.14, h=0.2)
    s.put("wooden_lantern_01", 0.03, 0.08, height=0.36)
    for x in (0.27, 0.47):
        book(s, x, -0.05, 0, turn=-0.15)
    s.box(0.72, 0.16, 0, 0.42, 0.22, 0.2, s.paint(DARK_WOOD, 0.5))
    for x in (0.6, 0.82):
        book(s, x, 0.12, 0.2, h=0.24)
    book(s, 0.72, -0.1, 0, w=0.2, h=0.15, lean=0.35)
    spruce(s, 1.02, 0.02, 0, 0.5, 18)


def books_b(s):
    pile(s, -0.98, 0.08, 0, 9)
    s.put("chess_set", -0.55, -0.02, width=0.4, turn=0.3)
    for k, x in enumerate((-0.2, 0.0, 0.2)):
        s.box(x, 0.2 - 0.0 * k, 0, 0.2, 0.12, 0.14 + 0.09 * (k % 2), s.paint(PALE_WOOD, 0.5))
        book(s, x, 0.18, 0.14 + 0.09 * (k % 2), h=0.23)
        book(s, x + 0.02, -0.08, 0, h=0.2, w=0.14)
    s.put("book_encyclopedia_set_01", 0.66, 0.1, height=0.26)
    s.put("mantel_clock_01", 0.62, -0.1, height=0.18)
    pile(s, 1.02, 0.06, 0, 5)
    for x in (-0.78, 0.4):
        bauble(s, x, -0.14, 0, 0.04)


def bakery_a(s):
    s.put("wicker_basket_01", -0.92, 0.06, width=0.42)
    for k in range(7):
        s.put("croissant", -1.02 + 0.07 * (k % 4), 0.02 + 0.08 * (k // 4), 0.13 + 0.03 * (k // 4), width=0.17, turn=s.random.uniform(-1, 1))
    top = stand(s, -0.42, 0.02, 0, 0.17, 0.24)
    s.put("strawberry_chocolate_cake", -0.42, 0.02, top, width=0.27)
    for x, z in ((-0.12, 0), (0.12, 0), (0.0, 0.11)):
        loaf(s, x, 0.08, z, 0.3, pick(s, ["#a9682f", "#7d4a22", "#c08646"]), s.random.uniform(-0.3, 0.3))
    top = stand(s, 0.46, 0.05, 0, 0.18, 0.14)
    for k in range(8):
        a = k * math.pi / 4
        s.put("hamburger_buns", 0.46 + 0.1 * math.cos(a), 0.05 + 0.1 * math.sin(a), top, width=0.1, only="_01")
    for k, x in enumerate((0.75, 0.93, 1.1)):
        heart(s, x, 0.1 - 0.05 * (k % 2), 0, 0.2)
    for x in (-0.66, 0.24, 0.66):
        bauble(s, x, -0.16, 0, 0.034)


def gingerbread_house(s, x, y, z, w):
    brown, icing = s.paint("#8a5228", 0.85), s.paint("#f7f2ea", 0.6)
    h = w * 0.62
    s.box(x, y, z, w, w * 0.7, h, brown)
    s.flat(x, y - w * 0.35, z + h, [(-w / 2, 0), (w / 2, 0), (0, w * 0.52)], brown, 0.02)
    for side in (-1, 1):
        o = s.box(0, 0, 0, w * 0.82, w * 0.84, 0.018, s.paint("#6f3f1e", 0.85))
        o.matrix_world = Matrix.Translation((x + side * w * 0.28, y, z + h + w * 0.22)) @ Matrix.Rotation(side * 0.8, 4, "Y")
        for k in range(9):
            s.ball(x + side * w * 0.56 * k / 8, y - w * 0.43, z + h + w * 0.53 - w * 0.55 * k / 8, w * 0.034, icing)
    for u in (-0.27, 0.27):
        s.box(x + u * w, y - w * 0.352, z + h * 0.35, w * 0.2, 0.008, w * 0.22, icing)
        s.box(x + u * w, y - w * 0.357, z + h * 0.39, w * 0.15, 0.008, w * 0.17, s.paint("#ffb85a", 0.6, glow=2))
    s.box(x, y - w * 0.352, z, w * 0.2, 0.012, h * 0.62, icing)
    for k in range(11):
        s.ball(x - w / 2 + w * k / 10, y - w * 0.36, z + 0.012, w * 0.03, icing)


def bakery_b(s):
    for k, x in enumerate((-1.08, -0.92)):
        heart(s, x, 0.08, 0, 0.18)
    s.put("wicker_basket_02", -0.62, 0.08, width=0.36)
    for k in range(5):
        loaf(s, -0.72 + 0.05 * k, 0.05 + 0.03 * (k % 2), 0.16 + 0.03 * (k % 3), 0.26, pick(s, ["#a9682f", "#7d4a22"]), 0.3 - 0.15 * k)
    s.box(0.0, 0.05, 0, 0.62, 0.42, 0.05, s.paint("#f4f1ea", 0.9), soft=0.02)
    gingerbread_house(s, 0.0, 0.08, 0.05, 0.36)
    for x in (-0.24, 0.25):
        cone_tree(s, x, -0.04, 0.05, 0.19, GREEN)
    top = stand(s, 0.58, 0.04, 0, 0.17, 0.2)
    s.put("carrot_cake", 0.58, 0.04, top, width=0.28)
    for k, x in enumerate((0.86, 1.02)):
        jar(s, x, 0.08, 0, 0.26 - 0.05 * k, pick(s, ["#a86a34", "#d9b98a", "#8a4a2a"]))


def gifts_a(s):
    s.put("carved_wooden_elephant", -1.02, 0, height=0.2)
    s.put("ceramic_vase_02", -0.78, 0.12, height=0.34)
    for x, h, c in ((-0.56, 0.34, "#3f6b4c"), (-0.44, 0.24, "#7c9a7c"), (-0.62, 0.17, WHITE)):
        cone_tree(s, x, 0.02 + h * 0.3, 0, h, c)
    s.put("wooden_candlestick", -0.24, 0.1, height=0.3)
    s.put("dutch_ship_medium", 0.12, 0.12, height=0.5)
    s.put("wooden_bowl_01", 0.42, -0.06, width=0.24)
    for k in range(6):
        bauble(s, 0.36 + 0.055 * (k % 3), -0.1 + 0.07 * (k // 3), 0.07, 0.034)
    s.box(0.82, 0.14, 0, 0.42, 0.24, 0.18, s.paint(PALE_WOOD, 0.6))
    s.put("horse_statue_01", 0.72, 0.12, 0.18, height=0.26)
    s.put("ceramic_vase_04", 0.94, 0.14, 0.18, height=0.27)
    heart(s, 0.68, -0.12, 0, 0.13)
    gift(s, 0.94, -0.12, 0, 0.17, 0.11)


def gifts_b(s):
    for x, w, h in ((-0.98, 0.3, 0.22), (-0.68, 0.22, 0.32), (0.92, 0.32, 0.2)):
        gift(s, x, 0.08, 0, w, h)
    gift(s, -0.98, 0.08, 0.22, 0.2, 0.14)
    gift(s, 0.9, 0.08, 0.2, 0.22, 0.16)
    s.put("rubber_duck_toy", -0.42, -0.06, height=0.17, turn=0.5)
    s.put("chess_set", -0.05, 0.0, width=0.44, turn=0.2)
    s.put("standing_picture_frame_01", 0.36, 0.12, height=0.3, turn=math.pi / 2)
    s.put("mantel_clock_01", 0.62, 0.05, height=0.26)
    spruce(s, -0.36, 0.26, 0, 0.7, 30)
    for x in (0.28, 0.46, -0.76):
        bauble(s, x, -0.15, 0, 0.042)


def gifts_c(s):
    s.put("brass_vase_01", -1.0, 0.1, height=0.52)
    s.put("wooden_lantern_01", -0.7, 0.0, height=0.36)
    candle(s, -0.7, 0.0, 0.05, 0.12)
    s.put("ceramic_vase_01", -0.42, 0.12, height=0.38)
    s.put("fir_sapling", -0.42, 0.12, 0.28, height=0.4, only="_a")
    s.put("throw_pillows_01", 0.06, 0.12, width=0.6)
    s.put("brass_goblets", 0.0, -0.2, width=0.28)
    s.put("antique_ceramic_vase_01", 0.55, 0.08, height=0.4)
    s.put("postcard_set_01", 0.42, -0.18, width=0.3)
    s.put("brass_candleholders", 0.8, 0.05, height=0.42, only="_03")
    s.put("ceramic_pot", 1.02, 0.0, height=0.2)
    star(s, -0.2, 0.24, 0.62, 0.17, "#c9974a", lit=0.3)


def poinsettia(s, x, y, z, h, colour="#b3141e"):
    s.turned(x, y, z, [(0.001, 0), (h * 0.2, 0), (h * 0.26, h * 0.4), (0.001, h * 0.4)], s.paint(pick(s, ["#e8e0d2", "#9a5a3c", "#c9a24a"]), 0.6))
    for level, (r, c, n) in enumerate(((0.5, "#23502c", 9), (0.45, colour, 9), (0.3, colour, 7))):
        for k in range(n):
            a = 2 * math.pi * k / n + level * 0.35
            q = r * h
            o = s.flat(0, 0, 0, [(0, 0), (q * 0.22, q * 0.42), (0.001, q), (-q * 0.22, q * 0.42)], s.paint(c, 0.6), 0.003)
            o.matrix_world = Matrix.Translation((x, y, z + h * (0.6 + 0.13 * level))) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(0.25 + 0.16 * level, 4, "X")
    for k in range(5):
        s.ball(x + 0.012 * math.cos(k), y - 0.01 + 0.012 * math.sin(k), z + h * 0.9, 0.009, s.paint("#d9b52f", 0.6))


def flowers_a(s):
    poinsettia(s, -0.98, 0.0, 0, 0.42)
    s.put("anthurium_botany_01", -0.6, 0.12, 0.12, height=0.46, only="_a")
    s.turned(-0.6, 0.12, 0, [(0.001, 0), (0.1, 0), (0.13, 0.18), (0.001, 0.17)], s.paint("#d9d4ca", 0.5))
    poinsettia(s, -0.24, -0.05, 0, 0.36, "#e9d9cf")
    s.put("potted_plant_02", 0.12, 0.14, height=0.6)
    poinsettia(s, 0.44, -0.04, 0, 0.4)
    s.turned(0.76, 0.14, 0, [(0.001, 0), (0.09, 0), (0.12, 0.16), (0.001, 0.15)], s.paint("#4b5a50", 0.5))
    s.put("calathea_orbifolia_01", 0.76, 0.14, 0.12, height=0.4, only="_a")
    spruce(s, 1.03, 0.0, 0, 0.46, 14)


def flowers_b(s):
    for x, leaf in ((-0.98, "fir_sapling"), (0.98, "pine_sapling_small")):
        s.put("wooden_bucket_01", x, 0.1, height=0.28)
        for k in range(3):
            s.put(leaf, x + 0.07 * (k - 1), 0.1, 0.14, height=0.5 + 0.06 * k, only="_a", turn=k * 2.0, tilt=Matrix.Rotation(0.25 * (k - 1), 4, "Y"))
    wreath(s, -0.36, 0.12, 0.38, 0.25)
    poinsettia(s, 0.08, 0.02, 0, 0.42)
    s.put("watering_can_metal_01", 0.42, 0.08, height=0.28, turn=math.pi / 2)
    s.put("periwinkle_plant", 0.7, 0.02, 0.1, height=0.3, only="_plant_01")
    s.turned(0.7, 0.02, 0, [(0.001, 0), (0.08, 0), (0.1, 0.14), (0.001, 0.13)], s.paint("#b5643c", 0.7))
    s.put("ceramic_vase_01", -0.76, 0.0, height=0.3)


def pharmacy(s):
    white, mint = s.paint(WHITE, 0.4), "#5aa58a"
    for x, h in ((-0.8, 0.14), (0.0, 0.26), (0.8, 0.14)):
        s.box(x, 0.16, 0, 0.62, 0.24, h, white)
        for k in range(4):
            carton(s, x - 0.21 + 0.14 * k, 0.14, h, 0.1, s.random.uniform(0.13, 0.2), pick(s, [WHITE, "#dfeee8", "#f0e6d8"]), pick(s, [mint, "#3f7fa6", "#c4622d"]), s.random.uniform(-0.15, 0.15))
    for x in (-0.95, -0.82, -0.7, 0.62, 0.76, 0.98):
        jar(s, x, -0.08, 0, s.random.uniform(0.09, 0.15), pick(s, ["#7a4a22", "#e8efe9", "#cfe3da"]), WHITE)
    s.put("potted_plant_04", 0.4, 0.05, height=0.4)
    gift(s, -0.4, -0.02, 0, 0.18, 0.12, WHITE, "#5aa58a")
    for x in (-0.12, 0.05, 0.16):
        bauble(s, x, -0.12, 0, 0.034, pick(s, ["#d8d8d8", mint]))


def beauty(s):
    for x, h, c in ((-0.86, 0.3, "#d9b9a8"), (-0.45, 0.16, "#efe6dc"), (0.1, 0.36, "#efe6dc"), (0.5, 0.2, "#d9b9a8"), (0.92, 0.3, "#efe6dc")):
        s.box(x, 0.1, 0, 0.34, 0.26, h, s.paint(c, 0.4))
        for k in (-0.09, 0.05):
            r, tall = s.random.uniform(0.025, 0.04), s.random.uniform(0.09, 0.16)
            s.turned(x + k, 0.08, h, [(0.001, 0), (r, 0), (r, tall * 0.7), (r * 0.45, tall * 0.74), (r * 0.45, tall), (0.001, tall)], s.paint(pick(s, ["#c98a7a", "#e8c9a0", "#7c9a8c", "#b8a0c0", "#e9e4dc"]), 0.12))
    for x in (-0.2, 0.3, 0.72):
        gift(s, x, -0.14, 0, 0.15, 0.09, pick(s, ["#e8d3c4", CREAM]), GOLD)
    for x in (-0.66, -0.05, 1.08):
        bauble(s, x, -0.12, 0, 0.04, pick(s, [GOLD, "#d8d8d8"]))


def optics(s):
    white = s.paint(WHITE, 0.35)
    for x, h in ((-0.92, 0.12), (-0.62, 0.24), (-0.32, 0.36), (0.32, 0.36), (0.62, 0.24), (0.92, 0.12)):
        s.box(x, 0.12, 0, 0.26, 0.26, h, white)
        s.put("round_spectacles", x, 0.06, h, width=0.17, turn=s.random.uniform(-0.3, 0.3))
        s.put("round_spectacles", x, -0.14, 0, width=0.17, turn=s.random.uniform(-0.4, 0.4))
    s.put("ornate_mirror_01", 0.0, 0.16, height=0.52)
    for x in (-0.12, 0.1):
        bauble(s, x, -0.1, 0, 0.045, pick(s, ["#d8d8d8", GOLD]))


def hair(s):
    for x in (-1.0, -0.88, -0.76, 0.7, 0.84):
        r, tall, c = 0.036, s.random.uniform(0.18, 0.25), pick(s, ["#2a2a2e", "#c9a45c", "#8f3f4c", "#e6e0d6", "#5b7a80"])
        s.turned(x, 0.05, 0, [(0.001, 0), (r, 0), (r, tall * 0.78), (0.012, tall * 0.84), (0.012, tall), (0.001, tall)], s.paint(c, 0.25))
        s.box(x - 0.015, 0.03, tall, 0.05, 0.012, 0.012, s.paint(BLACK, 0.3))
    s.put("fancy_picture_frame_01", -0.38, 0.16, height=0.42)
    s.turned(0.02, 0.02, 0, [(0.001, 0), (0.045, 0), (0.045, 0.11), (0.04, 0.11), (0.001, 0.02)], s.paint("#cfe0e4", 0.1))
    for k in range(5):
        s.stick((0.01 * (k - 2) + 0.02, 0.02, 0.02), (0.02 + 0.035 * (k - 2), 0.02, 0.23 + 0.02 * (k % 2)), 0.006, s.paint(pick(s, [BLACK, "#7a4428", STEEL]), 0.4))
    s.put("potted_plant_01", 0.38, 0.12, height=0.55)
    spruce(s, 1.05, 0.05, 0, 0.44, 14)


def wine_a(s):
    s.put("wooden_crate_01", -0.86, 0.08, width=0.5)
    for k in range(4):
        bottle(s, -1.02 + 0.105 * k, 0.08, 0.1)
    for k in range(5):
        bottle(s, -0.42 + 0.12 * k, 0.02 + 0.1 * (k % 2), 0, h=s.random.uniform(0.29, 0.34))
    gift(s, 0.32, 0.1, 0, 0.11, 0.35, RED, GOLD)
    crate(s, 0.72, 0.1, 0, 0.44, 0.3, 0.24)
    for k in range(3):
        bottle(s, 0.6 + 0.12 * k, 0.1, 0.24, glass=pick(s, ["#a86a24", "#c8b878", "#e4e8e6"]))
    for x in (0.98, 1.08):
        goblet(s, x, -0.02, 0, "#5a0f1a")
    for x in (0.18, 0.5, -0.6):
        bauble(s, x, -0.14, 0, 0.036)


def wine_b(s):
    s.put("wine_barrel_01", -0.72, 0.18, height=0.62)
    for x in (-0.84, -0.7, -0.58):
        bottle(s, x, 0.12, 0.62)
    s.put("wine_bottles_01", 0.0, 0.05, height=0.32)
    for k in range(4):
        bottle(s, 0.46 + 0.11 * k, 0.1, 0, glass=pick(s, ["#a86a24", "#8a4a1a", "#e4e8e6", "#26180f"]), h=0.28)
    s.put("fir_sapling", 1.03, 0.1, 0, height=0.5, only="_a")
    candle(s, -0.3, -0.12, 0, 0.12)
    for x in (0.4, 0.94):
        bauble(s, x, -0.12, 0, 0.036)


def grocery(s):
    for x, name, n in ((-0.86, "food_apple_01", 14), (-0.28, "lemon", 14), (0.3, "food_pomegranate_01", 10)):
        crate(s, x, 0.1, 0, 0.5, 0.34, 0.2)
        for k in range(n):
            s.put(name, x - 0.17 + 0.085 * (k % 5), 0.02 + 0.08 * (k // 5 % 3), 0.2 + 0.02 * (k % 3), width=0.085, turn=k)
    s.put("bananas", 0.76, 0.0, width=0.34)
    for k in range(3):
        jar(s, 0.7 + 0.13 * k, 0.2, 0, 0.17, pick(s, ["#8a1f2a", "#c98a2e", "#5a6b2e"]), RED)
    carton(s, 1.06, 0.1, 0, 0.13, 0.27, "#2f5a74", CREAM)


def sill(s):
    """Plants and paper on the sill of an office."""
    s.put("potted_plant_04", -0.85, 0.05, height=0.42)
    for k in range(5):
        s.box(-0.3 + 0.05 * k, 0.1, 0, 0.042, 0.24, 0.3, s.paint(pick(s, ["#3a4a5a", "#7a2f2a", "#d8d4ca", "#46553f"]), 0.5))
    s.put("potted_plant_01", 0.42, 0.08, height=0.62)
    cup(s, 0.75, -0.05, 0)
    spruce(s, 1.02, 0.05, 0, 0.42, 16)


# Decoration at the top of the glass, 2.4 m wide. The picture hangs from z = 1.08.

def garland(s):
    for k in range(64):
        x = -1.2 + 2.4 * (k + 0.5) / 64
        z = 0.98 - 0.2 * math.sin(math.pi * ((x + 1.2) % 1.2) / 1.2)
        s.put("fir_sapling", x, 0.03 * math.sin(k * 2.4), z - 0.08, height=0.2, only="_a", turn=k * 1.7, tilt=Matrix.Rotation(math.pi / 2 + 0.6 * math.sin(k * 1.9), 4, "Y"))
        if k % 2:
            s.ball(x, -0.08, z + 0.05 * math.sin(k), 0.0075, s.paint("#ffd08a", 0.5, glow=9))
        if k % 9 == 4:
            bauble(s, x, -0.07, z - 0.12, 0.035, pick(s, [RED, GOLD]))


def stars(s):
    thread = s.paint("#cfc8ba", 0.8)
    for x, z, r, c in ((-0.95, 0.72, 0.15, "#d9b87a"), (-0.52, 0.5, 0.2, "#c8372c"), (0.0, 0.76, 0.13, "#d9b87a"), (0.45, 0.56, 0.17, "#d9b87a"), (0.93, 0.7, 0.16, "#c8372c")):
        star(s, x, 0, z, r, c, lit=0.55)
        s.stick((x, 0, z), (x, 0, 1.2), 0.0015, thread)
    for x, z in ((-0.74, 0.82), (-0.25, 0.62), (0.22, 0.86), (0.7, 0.8), (1.12, 0.85)):
        bauble(s, x, 0, z, 0.034)
        s.stick((x, 0, z + 0.07), (x, 0, 1.2), 0.0015, thread)


# Furniture of the room, 4.8 m wide

def seat(s, x, y, turn, who=None, pose=SEATED):
    s.put("dining_chair_02", x, y, height=0.86, turn=turn)
    if who:
        s.place(guest(s, who, pose), x + 0.16 * math.sin(turn), y - 0.16 * math.cos(turn), 0.0, turn=turn)


# Tables for cafés and restaurants, each 1.6 m wide. The page puts them in another order in each room, and turns some around.
# `aside` sits at the left side, and `behind` looks to the street. None is an empty chair.
# There are two pictures of each table, because the page shows those `behind` farther away than the rest.

def cafe_table(s, x, aside, food=None):
    table(s, x + 0.12, -0.05, 0.36, top=WOOD)
    candle(s, x + 0.12, -0.05, 0.74, 0.07, r=0.028)
    for u in (-0.08, 0.3):
        cup(s, x + u, -0.2, 0.74)
    if food:
        s.put(food, x + 0.12, -0.24, 0.745, width=0.15)
    seat(s, x - 0.46, 0.0, 1.35, aside)


def dinner_table(s, x, aside):
    s.box(x + 0.14, 0, 0.72, 0.78, 0.62, 0.03, s.paint("#c9c2b4", 0.9), soft=0.008)
    s.box(x + 0.14, 0, 0.5, 0.77, 0.61, 0.23, s.paint("#c4bcab", 0.9), soft=0.01)
    s.stick((x + 0.14, 0, 0), (x + 0.14, 0, 0.6), 0.04, s.paint(DARK_WOOD))
    for u in (-0.08, 0.36):
        s.turned(x + u, -0.12, 0.75, [(0.001, 0), (0.07, 0.002), (0.11, 0.014), (0.001, 0.006)], s.paint("#c9c5bc", 0.2))
        goblet(s, x + u, 0.12, 0.75, "#5a0f1a")
    bottle(s, x + 0.14, 0.2, 0.75)
    candle(s, x + 0.14, -0.2, 0.75, 0.14, r=0.012)
    seat(s, x - 0.46, 0.0, 1.35, aside)


def plain_seat(s, x, y, turn, who=None, pose=SEATED):
    """A moulded chair on thin legs."""
    shell, metal = s.paint("#8f2f24", 0.45), s.paint(STEEL, 0.3, 0.8)
    c, n = math.cos(turn), math.sin(turn)
    s.box(x, y, 0.44, 0.44, 0.42, 0.03, shell, turn, soft=0.012)
    s.box(x - 0.2 * n, y + 0.2 * c, 0.52, 0.42, 0.03, 0.36, shell, turn, soft=0.012)
    for a in (-0.18, 0.18):
        for b in (-0.17, 0.17):
            foot = (x + a * c - b * n, y + a * n + b * c)
            s.stick((*foot, 0), (*foot, 0.45), 0.011, metal)
    if who:
        s.place(guest(s, who, pose), x + 0.16 * n, y - 0.16 * c, 0.0, turn=turn)


def tray(s, x, y, z):
    """A tray with a burger, fries and a drink."""
    s.box(x, y, z, 0.36, 0.26, 0.012, s.paint("#6b4a3a", 0.6))
    s.box(x, y, z + 0.012, 0.32, 0.22, 0.001, s.paint("#e9e2d2", 0.9), soft=0)
    s.put("hamburger_buns", x - 0.09, y - 0.03, z + 0.013, width=0.11, only="_01")
    s.box(x + 0.03, y - 0.02, z + 0.013, 0.065, 0.04, 0.075, s.paint(RED, 0.7))
    for k in range(6):
        s.box(x + 0.006 + 0.01 * k, y - 0.015, z + 0.03, 0.007, 0.007, 0.075 + 0.012 * (k * 5 % 3), s.paint("#d9a441", 0.7), soft=0)
    paper_cup(s, x + 0.12, y + 0.03, z + 0.013)


def paper_cup(s, x, y, z):
    s.turned(x, y, z, [(0.001, 0), (0.028, 0), (0.038, 0.12), (0.001, 0.12)], s.paint("#e6ded0", 0.7))
    s.turned(x, y, z + 0.035, [(0.0315, 0), (0.0355, 0.045)], s.paint("#c4622d", 0.7))
    s.turned(x, y, z + 0.12, [(0.041, 0), (0.041, 0.008), (0.001, 0.012)], s.paint(WHITE, 0.4))
    s.stick((x, y, z + 0.12), (x + 0.012, y, z + 0.19), 0.004, s.paint(RED, 0.5))


def tray_table(s, x, aside):
    s.box(x + 0.14, -0.02, 0.72, 0.74, 0.6, 0.03, s.paint("#d8cdb8", 0.4), soft=0.01)
    s.stick((x + 0.14, 0, 0.02), (x + 0.14, 0, 0.72), 0.035, s.paint("#4a4d50", 0.4, 0.6))
    s.box(x + 0.14, 0, 0, 0.46, 0.42, 0.02, s.paint("#4a4d50", 0.4, 0.6))
    tray(s, x + 0.0, -0.14, 0.75)
    paper_cup(s, x + 0.38, 0.05, 0.75)
    plain_seat(s, x - 0.46, 0.0, 1.35, aside)


def bench(s, x):
    """Two people on a bench of a hall."""
    s.box(x, 0.1, 0.42, 1.4, 0.42, 0.05, s.paint("#9a6a3c", 0.5))
    s.box(x, 0.3, 0.6, 1.4, 0.04, 0.3, s.paint("#9a6a3c", 0.5))
    for u in (-0.55, 0.55):
        s.box(x + u, 0.1, 0, 0.06, 0.38, 0.42, s.paint("#4a4d50", 0.4))
    for u, who, turn in ((-0.34, "Male_Adult_06", 0.12), (0.3, "Female_Adult_15", -0.15)):
        s.place(guest(s, who, RESTING), x + u, 0.0, 0.0, turn=turn)


SEAT = 1.6
FREE = object()
"""Each row has three places: ( what stands there, who sits aside, who sits behind, food ). FREE has no chair behind."""
ROWS = {
    "a": ((cafe_table, "Female_Adult_14", "Male_Adult_12", None), (cafe_table, "Male_Adult_03", None, "croissant"), (cafe_table, "Female_Adult_09", "Female_Adult_04", None)),
    "b": ((cafe_table, "Male_Adult_13", "Female_Adult_15", "carrot_cake"), (cafe_table, None, None, None), (cafe_table, None, "Delivery_Male_01", None)),
    "c": ((dinner_table, "Female_Adult_04", "Male_Adult_03", None), (dinner_table, "Male_Adult_12", "Female_Adult_09", None), (bench, None, FREE, None)),
    "d": ((tray_table, "Male_Adult_06", "Female_Adult_14", None), (tray_table, "Female_Adult_15", None, None), (tray_table, None, "Male_Adult_13", None)),
}


def seats_row(name, is_behind):
    def build(s):
        for k, (what, aside, behind, food) in enumerate(ROWS[name]):
            x = (k - 1) * SEAT
            if is_behind and behind is not FREE:
                (plain_seat if what is tray_table else seat)(s, x + 0.2, 0.0, -0.12, behind, RESTING)
            elif not is_behind:
                what(s, x, *([] if what is bench else [aside]), *([food] if food else []))
            if what is not bench:
                s.light(x + 0.1, -0.5 - (0.45 if is_behind else 0), 1.75, 0.3, 9, "#ffd9a8", (x, 0.1, 0.6))
    return build


def clothes_room(s):
    hung = coats(s)
    rail(s, hung, -2.2, -0.7, 0, 1.45, WARM)
    rail(s, hung, 0.95, 2.2, 0.1, 1.45, WARM[::-1])
    s.box(0.12, 0, 0, 1.05, 0.6, 0.8, s.paint(PALE_WOOD, 0.5))
    for x in (-0.25, 0.1, 0.45):
        folded(s, x, 0, 0.8, s.random.randrange(4, 8), WARM)


def books_room(s):
    for x in (-1.4, 1.2):
        s.box(x, 0, 0.7, 1.5, 0.7, 0.05, s.paint(WOOD, 0.45))
        for a in (-0.68, 0.68):
            for b in (-0.28, 0.28):
                s.box(x + a, b, 0, 0.06, 0.06, 0.7, s.paint(WOOD, 0.45))
        for k in range(6):
            top = pile(s, x - 0.6 + 0.24 * k, -0.15, 0.75, s.random.randrange(2, 7))
            if k % 2:
                book(s, x - 0.6 + 0.24 * k, -0.12, top, h=0.21)
    s.put("modern_arm_chair_01", -0.1, 0.1, height=0.8, turn=0.4)


def counter(s, x0, x1, front, goods):
    """A shop counter with goods behind glass."""
    s.box((x0 + x1) / 2, 0, 0, x1 - x0, 0.6, 0.82, s.paint(front, 0.5))
    n = max(4, int((x1 - x0) / 0.12))
    for k in range(n):
        s.box(x0 + (x1 - x0) * (k + 0.5) / n, -0.305, 0.03, (x1 - x0) / n * 0.9, 0.012, 0.76, s.paint(front, 0.5))
    s.box((x0 + x1) / 2, 0, 0.82, x1 - x0 + 0.04, 0.66, 0.03, s.paint("#d8d2c6", 0.3))
    s.box((x0 + x1) / 2, 0.05, 1.24, x1 - x0, 0.5, 0.02, s.paint(STEEL, 0.2, 0.8))
    s.box((x0 + x1) / 2, 0.05, 1.05, x1 - x0, 0.42, 0.01, s.paint("#dfe8ea", 0.1, clear=0.6))
    s.box((x0 + x1) / 2, -0.21, 1.22, x1 - x0, 0.02, 0.012, s.paint("#fff0d4", 0.5, glow=5))
    for x in (x0, x1):
        s.box(x, 0.05, 0.85, 0.02, 0.5, 0.39, s.paint(STEEL, 0.2, 0.8))
    for z in (0.855, 1.062):
        k, x = 0, x0 + 0.14
        while x < x1 - 0.08:
            goods(x, 0.0, z, k)
            k, x = k + 1, x + 0.19


def pastry(s):
    def one(x, y, z, k):
        if k % 5 == 4:
            s.put("carrot_cake" if z < 1 else "strawberry_chocolate_cake", x, y, z, width=0.17)
        elif k % 5 in (0, 1):
            for d in (-0.08, 0.08):
                s.put("croissant", x, y + d, z, width=0.15, turn=0.3)
        else:
            for d in (-0.05, 0.05):
                s.put("hamburger_buns", x + d, y - 0.04, z, width=0.09, only="_01")
    return one


def bakery_room(s):
    counter(s, -2.1, 0.9, "#6f8c84", pastry(s))
    s.put("CashRegister_01", 0.55, 0.05, 1.26, height=0.32)
    s.put("wicker_basket_01", 1.6, 0, 0.45, width=0.6)
    s.box(1.6, 0, 0, 0.8, 0.5, 0.45, s.paint(WOOD, 0.6))
    for k in range(6):
        loaf(s, 1.42 + 0.07 * k, 0.0, 0.62 + 0.03 * (k % 2), 0.36, pick(s, ["#a9682f", "#7d4a22"]), 1.3)


def gifts_room(s):
    for x, y in ((-1.45, 0), (1.3, 0.1)):
        s.put("WoodenTable_01", x, y, height=0.7, width=None)
        for k, (name, h) in enumerate((("ceramic_vase_02", 0.3), ("wooden_lantern_01", 0.34), ("carved_wooden_elephant", 0.18), ("ceramic_vase_04", 0.26), ("brass_vase_03", 0.24))):
            s.put(name, x - 0.6 + 0.3 * k, y, 0.7, height=h)
    s.put("wicker_basket_02", 0.0, 0, width=0.6)
    s.put("throw_pillows_01", 0.0, 0.0, 0.25, width=0.6)
    spruce(s, 0.05, 0.5, 0, 1.75, 90)


def flowers_room(s):
    for x, h in ((-2.0, 0.45), (-1.35, 0.3), (-0.7, 0.5), (0.75, 0.45), (1.4, 0.3), (2.0, 0.5)):
        s.put("wooden_crate_01", x, 0, width=0.6)
        for d in (-0.14, 0.14):
            poinsettia(s, x + d, -0.05, 0.22, h, pick(s, ["#b3141e", "#e9d9cf", "#c8506a"]))
    s.put("potted_plant_02", 0.05, 0.1, height=1.25)
    s.put("potted_plant_01", -1.0, 0.45, 0, height=1.4)


def white_room(s):
    white = s.paint(WHITE, 0.35)
    for x in (-1.35, 1.35):
        shelves(s, x - 0.75, x + 0.75, 0, (0.12, 0.5, 0.88, 1.26), white, 0.4, top=1.3)
        for z in (0.12, 0.5, 0.88):
            for k in range(11):
                carton(s, x - 0.66 + 0.132 * k, -0.06, z, 0.095, s.random.uniform(0.14, 0.24), pick(s, [WHITE, "#dfeee8", "#f0e6d8", "#e3e9f2"]), pick(s, ["#5aa58a", "#3f7fa6", "#c4622d", "#8c6aa0"]))
    s.put("potted_plant_02", 0, 0, height=1.1)


def phones_room(s):
    """Pale tables with phones on stands, tablets and laptops."""
    for x in (-1.3, 1.2):
        s.box(x, 0, 0.86, 1.7, 0.7, 0.05, s.paint(PALE_WOOD, 0.45))
        for a in (-0.76, 0.76):
            s.box(x + a, 0, 0, 0.07, 0.6, 0.86, s.paint(WHITE, 0.4))
        for k in range(6):
            u = x - 0.68 + 0.27 * k
            if k in (1, 4):
                s.box(u, -0.1, 0.91, 0.31, 0.2, 0.012, s.paint("#b4b7bb", 0.35, 0.6))
                s.box(u, 0.03, 0.92, 0.31, 0.01, 0.2, s.paint("#26282c", 0.35), tilt=-0.25)
                s.box(u, 0.022, 0.928, 0.29, 0.002, 0.18, s.paint(pick(s, ["#4f7fb8", "#7a6ab0", "#4a9a8a"]), 0.4, glow=0.5), tilt=-0.25, soft=0)
            else:
                device(s, u, -0.12, 0.91, *((0.09, 0.17) if k % 2 else (0.17, 0.23)))


def device(s, x, y, z, w, h):
    """A phone or a tablet on a stand, with a lit screen."""
    s.box(x, y + 0.03, z, 0.07, 0.07, 0.05, s.paint(STEEL, 0.3, 0.8))
    s.box(x, y, z + 0.03, w, 0.01, h, s.paint(BLACK, 0.3), tilt=-0.3)
    s.box(x, y - 0.0065, z + 0.036, w * 0.9, 0.002, h * 0.92, s.paint(pick(s, ["#5a8fd0", "#c98ab0", "#6fb8a0", "#d0a860"]), 0.3, glow=0.4), tilt=-0.3, soft=0)


def jewellery_room(s):
    """Glass counters with rings, chains and watches on dark cloth."""
    def goods(x, y, z, k):
        s.box(x, y - 0.06, z, 0.15, 0.2, 0.02, s.paint("#26324a" if k % 2 else "#e8dfd0", 0.95))
        gold = s.paint(GOLD if k % 3 else STEEL, 0.15, 1.0)
        for u in (-0.045, 0.0, 0.045):
            s.turned(x + u, y - 0.13, z + 0.035, [(0.011, 0), (0.015, 0.004), (0.011, 0.008)], gold, parts=14, tilt=math.pi / 2, turn=math.pi / 2)
            s.ball(x + u, y - 0.14, z + 0.054, 0.005, s.paint("#dfeefa", 0.05))
        s.box(x, y + 0.0, z + 0.02, 0.05, 0.03, 0.07, s.paint("#3a2a20", 0.6))
        s.turned(x, y - 0.018, z + 0.055, [(0.001, -0.004), (0.02, -0.004), (0.02, 0.004), (0.001, 0.004)], gold, parts=18, tilt=math.pi / 2, turn=math.pi / 2)
    counter(s, -2.2, -0.35, "#3a2f2a", goods)
    counter(s, 0.45, 2.2, "#3a2f2a", goods)
    s.put("ornate_mirror_01", -0.9, 0.0, 1.26, height=0.38)
    s.put("ceramic_vase_01", 1.9, 0.05, 1.26, height=0.3)


def hair_room(s):
    for x, turn in ((-1.35, 0.5), (0.05, 0.2), (1.45, -0.4)):
        s.put("BarberShopChair_01", x, 0, height=1.12, turn=turn + math.pi)
    s.box(2.2, 0.1, 0, 0.35, 0.35, 0.8, s.paint(BLACK, 0.4))
    for k in range(4):
        s.box(2.2, -0.08, 0.06 + 0.18 * k, 0.31, 0.01, 0.16, s.paint("#3a3c40", 0.4))


def wine_room(s):
    for x in (-1.7, 1.75):
        s.put("wine_barrel_01", x, 0, height=0.9)
        for k in range(4):
            bottle(s, x - 0.2 + 0.13 * k, -0.02 + 0.08 * (k % 2), 0.9)
    for x in (-0.55, 0.0, 0.6):
        s.put("wooden_crate_01", x, 0, width=0.52)
        for k in range(4):
            bottle(s, x - 0.17 + 0.11 * k, 0, 0.08)
    crate(s, 0.0, 0, 0.36, 0.48, 0.3, 0.2)
    for k in range(3):
        bottle(s, -0.12 + 0.12 * k, 0, 0.44)


def grocery_room(s):
    white = s.paint("#d9d9d6", 0.4)
    for x in (-1.25, 1.25):
        shelves(s, x - 1.05, x + 1.05, 0, (0.1, 0.48, 0.86, 1.24), white, 0.45, top=1.55)
        for z in (0.1, 0.48, 0.86, 1.24):
            k, at = 0, x - 0.96
            while at < x + 0.95:
                colour, stripe, kind = pick(s, BRIGHT), pick(s, [WHITE, GOLD, CREAM, RED]), s.random.randrange(3)
                for _ in range(3):
                    if at > x + 0.95:
                        break
                    if kind == 0:
                        carton(s, at, -0.08, z, 0.1, 0.26, colour, stripe)
                    elif kind == 1:
                        jar(s, at, -0.08, z, 0.15, colour, stripe)
                    else:
                        bottle(s, at, -0.08, z, 0.28, glass=colour, label=stripe)
                    at += 0.115


def desk(s, x, turn=0.0, who=None):
    s.box(x, 0, 0.7, 1.5, 0.75, 0.035, s.paint("#d8cdb8", 0.45))
    for a in (-0.7, 0.7):
        s.box(x + a, 0, 0, 0.05, 0.7, 0.7, s.paint("#9a9da0", 0.35, 0.6))
    s.box(x, 0.36, 0.25, 1.36, 0.02, 0.42, s.paint("#c9ccca", 0.5))
    screen(s, x - 0.3, -0.1, 0.735, turn=0.35)
    screen(s, x + 0.32, -0.1, 0.735, turn=-0.3)
    s.box(x - 0.02, -0.28, 0.735, 0.42, 0.14, 0.018, s.paint("#2a2c30", 0.5))
    for k in range(4):
        s.box(x + 0.6, 0.05, 0.735 + 0.012 * k, 0.21, 0.3, 0.011, s.paint(pick(s, [WHITE, "#dcd8cc", "#c9d2d8"]), 0.8), 0.1 * k)


def office_chair(s, x, y, turn):
    dark = s.paint("#2b2e33", 0.8)
    s.box(x, y, 0.46, 0.48, 0.46, 0.08, dark, turn, soft=0.03)
    s.box(x - 0.22 * math.sin(turn), y + 0.22 * math.cos(turn), 0.62, 0.44, 0.07, 0.55, dark, turn, soft=0.03)
    s.stick((x, y, 0.08), (x, y, 0.47), 0.03, s.paint(STEEL, 0.3, 0.9))
    for k in range(5):
        a = 2 * math.pi * k / 5
        s.stick((x, y, 0.09), (x + 0.28 * math.cos(a), y + 0.28 * math.sin(a), 0.05), 0.018, dark)


def office_room(s):
    for x in (-1.25, 1.2):
        desk(s, x)
    office_chair(s, -1.3, -0.62, math.pi + 0.3)
    office_chair(s, 1.3, -0.6, math.pi - 0.5)
    s.put("potted_plant_02", 0.02, 0.1, height=1.2)


# Far walls, 5.6 m wide

def wall(s, colour, floor=DARK_WOOD, skirting=WHITE):
    s.box(0, 0.3, 0, 7, 0.1, 3.4, s.paint(colour, 0.9), soft=0)
    if skirting:
        s.box(0, 0.24, 0, 7, 0.03, 0.09, s.paint(skirting, 0.6))


def cafe_wall(s):
    wall(s, "#4d5f58")
    counter(s, -2.6, 0.2, "#7a5236", pastry(s))
    s.box(-0.55, 0.05, 1.26, 0.62, 0.42, 0.36, s.paint("#c4c7c9", 0.2, 0.9))
    s.box(-0.55, -0.17, 1.44, 0.58, 0.02, 0.13, s.paint(BLACK, 0.3))
    for x in (-0.72, -0.4):
        s.stick((x, -0.2, 1.42), (x, -0.3, 1.4), 0.014, s.paint(BLACK))
        cup(s, x, -0.24, 1.27)
    for k in range(5):
        cup(s, -0.78 + 0.115 * k, 0.05, 1.62)
    for z in (1.72, 2.1):
        s.box(-1.9, 0.14, z - 0.025, 1.4, 0.24, 0.03, s.paint(WOOD, 0.5))
        for k in range(9):
            x = -2.5 + 0.15 * k
            if k % 3 == 0:
                jar(s, x, 0.12, z, 0.2, pick(s, ["#4a2a16", "#a86a34", "#d9b98a"]))
            elif k % 3 == 1:
                bottle(s, x, 0.12, z, 0.27)
            else:
                cup(s, x, 0.12, z)
    menu_board(s, -0.45, 0.22, 1.85, 1.0, 0.68, ["MENÜÜ", "espresso   latte   kakao", "tee   glögi", "koogid   saiad   supp"])
    s.place(guest(s, "Delivery_Male_01", AT_WORK), -1.35, 0.16, 0, turn=0.2)
    poster(s, 1.0, 0.24, 1.4, 0.42, 0.55)
    s.put("fancy_picture_frame_01", 1.75, 0.2, 1.5, height=0.5)
    s.put("modern_wooden_cabinet", 1.6, 0.0, height=0.85)
    s.put("potted_plant_01", 2.3, 0.0, 0.0, height=1.1)
    s.put("mantel_clock_01", 1.4, 0.0, 0.85, height=0.24)
    for x in (-2.2, -1.2, 0.0):
        pendant(s, x, -0.3, 2.05, 0.15, "#c79a45")


def wine_wall(s):
    wall(s, "#4a3227")
    wood = s.paint("#5a3a24", 0.5)
    rows = (0.16, 0.56, 0.96, 1.36, 1.76, 2.16)
    for x in (-1.87, 0.0, 1.87):
        shelves(s, x - 0.9, x + 0.9, 0.08, rows, wood, 0.32, top=2.56)
        for z in rows:
            at = x - 0.82
            while at < x + 0.84:
                kind = pick(s, ["#1f3322", "#26180f", "#5a1c22", "#c8b878", "#a86a24"])
                for _ in range(s.random.randrange(2, 6)):
                    if at < x + 0.84:
                        bottle(s, at, 0.0, z, s.random.uniform(0.28, 0.33), glass=kind)
                    at += 0.09
                at += 0.03
        s.box(x, -0.1, 2.56, 1.8, 0.02, 0.02, s.paint("#ffdca8", 0.5, glow=5))


def bar_wall(s):
    wall(s, "#5b2a28")
    s.box(0.3, -0.15, 0, 4.2, 0.55, 1.05, s.paint("#4a2f1e", 0.4))
    for k in range(10):
        s.box(-1.6 + 0.42 * k, -0.43, 0.12, 0.34, 0.02, 0.8, s.paint("#5c3b26", 0.4))
    s.box(0.3, -0.17, 1.05, 4.35, 0.68, 0.05, s.paint("#2e1d13", 0.2))
    s.box(0.3, 0.23, 1.15, 3.6, 0.03, 1.35, s.paint("#8a8f90", 0.1, 0.9))
    for z in (1.35, 1.72, 2.09):
        s.box(0.3, 0.14, z - 0.02, 3.6, 0.2, 0.025, s.paint("#3d281b", 0.4))
        for k in range(30):
            if s.random.random() < 0.88:
                bottle(s, -1.42 + 0.119 * k, 0.12, z, s.random.uniform(0.25, 0.31), glass=pick(s, ["#1f3322", "#26180f", "#a86a24", "#c8b878", "#e4e8e6", "#3f7fa6"]))
    for x in (-1.3, -0.4, 0.5, 1.4):
        s.put("bar_chair_round_01", x, -0.75, height=0.78)
    for k in range(3):
        s.stick((-0.2 + 0.09 * k, -0.2, 1.1), (-0.2 + 0.09 * k, -0.2, 1.42), 0.015, s.paint(GOLD, 0.2, 0.9))
        s.stick((-0.2 + 0.09 * k, -0.2, 1.42), (-0.2 + 0.09 * k, -0.23, 1.56), 0.02, s.paint(BLACK, 0.3))
    for x in (0.75, 0.9, 1.05):
        goblet(s, x, -0.2, 1.1)
    s.place(guest(s, "Male_Adult_12", AT_WORK), 1.55, 0.0, 0.0, turn=-0.2)
    s.put("fancy_picture_frame_01", -2.3, 0.2, 1.4, height=0.7)
    for x in (-1.4, -0.3, 0.8, 1.9):
        pendant(s, x, -0.35, 1.98, 0.13, "#1f2a26")


def clothes_wall(s):
    wall(s, "#d6cfc3")
    hung = coats(s)
    for x, colours in ((-1.8, WARM), (1.8, WARM[::-1])):
        rail(s, hung, x - 0.85, x + 0.85, 0.05, 1.62, colours, legs=False)
        s.box(x, 0.12, 1.8, 1.8, 0.32, 0.03, s.paint(PALE_WOOD, 0.5))
        for k in range(5):
            folded(s, x - 0.68 + 0.34 * k, 0.1, 1.83, s.random.randrange(3, 8), colours)
        s.box(x, 0.12, 0.42, 1.8, 0.32, 0.03, s.paint(PALE_WOOD, 0.5))
        for k in range(6):
            s.box(x - 0.72 + 0.29 * k, 0.08, 0.45, 0.24, 0.3, 0.11, s.paint(pick(s, [CREAM, "#8a7a62", BLACK, RED]), 0.6))
    s.box(0, 0.2, 0.2, 0.72, 0.03, 1.8, s.paint(DARK_WOOD, 0.4))
    s.box(0, 0.18, 0.24, 0.64, 0.02, 1.72, s.paint("#cfd6d8", 0.03, 1.0))


def books_wall(s):
    wall(s, "#6b5a48")
    wood = s.paint("#7a5232", 0.55)
    rows = [0.12 + 0.36 * k for k in range(7)]
    for x in (-2.33, -1.4, -0.47, 0.47, 1.4, 2.33):
        shelves(s, x - 0.45, x + 0.45, 0.1, rows, wood, 0.26, top=2.66)
        for z in rows:
            if s.random.random() < 0.16:
                for d in (-0.26, 0.0, 0.26):
                    book(s, x + d, 0.02, z, h=0.23, w=0.16)
            else:
                spines(s, x - 0.43, x + 0.43, 0.08, z, 0.31)


def bakery_wall(s):
    wall(s, "#d9c7a6")
    for row in range(22):
        for k in range(38):
            if row < 12:
                s.box(-2.78 + 0.15 * k + 0.075 * (row % 2), 0.245, 1.0 + 0.075 * row, 0.145, 0.012, 0.07, s.paint(pick(s, ["#f0ece2", "#e9e4d8", "#f4f1ea"]), 0.2), soft=0.003)
    for z in (0.4, 0.9, 1.4, 1.9):
        s.box(0, 0.05, z - 0.03, 5.0, 0.4, 0.035, s.paint(WOOD, 0.55))
        x = -2.35
        while x < 2.4:
            if s.random.random() < 0.35:
                s.put("wicker_basket_01", x, 0.0, z, width=0.42)
                for k in range(4):
                    loaf(s, x - 0.12 + 0.08 * k, 0.0, z + 0.12, 0.28, pick(s, ["#a9682f", "#c08646"]), 1.25)
            else:
                for k in range(2):
                    loaf(s, x - 0.02 + 0.03 * k, -0.05 + 0.1 * k, z + 0.0, 0.36, pick(s, ["#a9682f", "#7d4a22", "#c08646"]), s.random.uniform(-0.15, 0.15))
            x += 0.48


def gifts_wall(s):
    wall(s, "#7d8f86")
    names = [("ceramic_vase_01", 0.3), ("ceramic_vase_02", 0.26), ("ceramic_vase_04", 0.28), ("brass_vase_01", 0.34), ("wooden_lantern_01", 0.32), ("carved_wooden_elephant", 0.2), ("horse_statue_01", 0.28), ("mantel_clock_01", 0.24), ("wooden_bowl_01", 0.12), ("antique_ceramic_vase_01", 0.32), ("standing_picture_frame_01", 0.28), ("wooden_candlestick", 0.3), ("rubber_duck_toy", 0.16), ("ceramic_pot", 0.18)]
    wood = s.paint(PALE_WOOD, 0.5)
    rows = (0.15, 0.6, 1.05, 1.5, 1.95)
    for x in (-1.87, 0, 1.87):
        shelves(s, x - 0.88, x + 0.88, 0.08, rows, wood, 0.32, top=2.4)
        for z in rows:
            for k in range(5):
                if s.random.random() < 0.25:
                    gift(s, x - 0.68 + 0.34 * k, 0.0, z, 0.2, s.random.uniform(0.1, 0.2))
                else:
                    name, h = pick(s, names)
                    s.put(name, x - 0.68 + 0.34 * k, 0.04, z, height=h, turn=s.random.uniform(-0.4, 0.4))


def flowers_wall(s):
    wall(s, "#5f6f5e")
    rows = (0.3, 0.95, 1.6)
    for z in rows:
        s.box(0, 0.08, z - 0.03, 5.2, 0.36, 0.035, s.paint(DARK_WOOD, 0.6))
        for k in range(12):
            x = -2.4 + 0.436 * k
            kind = s.random.randrange(5)
            if kind < 2:
                poinsettia(s, x, 0.0, z, 0.36, pick(s, ["#b3141e", "#e9d9cf", "#c8506a"]))
            elif kind == 2:
                s.put(pick(s, ["potted_plant_01", "potted_plant_02", "potted_plant_04"]), x, 0.05, z, height=0.5)
            elif kind == 3:
                s.put(pick(s, ["ceramic_vase_01", "ceramic_vase_02", "ceramic_vase_04"]), x, 0.05, z, height=0.3)
            else:
                s.turned(x, 0.02, z, [(0.001, 0), (0.09, 0), (0.12, 0.17), (0.001, 0.16)], s.paint("#d9d4ca", 0.5))
                s.put("calathea_orbifolia_01", x, 0.02, z + 0.12, height=0.32, only="_b")
    for x in (-1.7, 0.0, 1.7):
        wreath(s, x, 0.1, 2.42, 0.2)


def white_wall(s):
    wall(s, "#e4e6e2")
    white = s.paint("#f4f4f1", 0.35)
    rows = (0.15, 0.55, 0.95, 1.35, 1.75)
    for x in (-1.87, 0, 1.87):
        shelves(s, x - 0.9, x + 0.9, 0.08, rows, white, 0.32, top=2.2)
        s.box(x, -0.07, 2.2, 1.83, 0.02, 0.16, s.paint(pick(s, ["#7fb8a4", "#8fb3c9"]), 0.5))
        s.box(x, -0.09, 2.17, 1.8, 0.02, 0.012, s.paint("#ffffff", 0.5, glow=5))
        for z in rows:
            for k in range(13):
                carton(s, x - 0.8 + 0.133 * k, 0.0, z, s.random.uniform(0.07, 0.11), s.random.uniform(0.12, 0.26), pick(s, [WHITE, "#dfeee8", "#f0e6d8", "#e3e9f2"]), pick(s, ["#5aa58a", "#3f7fa6", "#c4622d", "#8c6aa0", "#d9a441"]))


def hair_wall(s):
    wall(s, "#c9beb0")
    for x in (-1.87, 0, 1.87):
        s.box(x, 0.2, 0.95, 0.9, 0.05, 1.35, s.paint(BLACK, 0.4))
        s.box(x, 0.17, 1.0, 0.82, 0.02, 1.25, s.paint("#8f9b9f", 0.4))
        for k in range(6):
            for side in (-1, 1):
                s.ball(x + side * 0.43, 0.15, 1.08 + 0.21 * k, 0.03, s.paint("#ffe6c0", 0.5, glow=6))
        s.box(x, 0.08, 0.82, 1.1, 0.34, 0.05, s.paint(DARK_WOOD, 0.4))
        for k in range(5):
            jar(s, x - 0.4 + 0.2 * k, 0.05, 0.87, s.random.uniform(0.12, 0.22), pick(s, ["#2a2a2e", "#c9a45c", "#8f3f4c", "#5b7a80", WHITE]), BLACK)
    for x in (-0.94, 0.94):
        poster(s, x, 0.24, 1.35, 0.42, 0.6)


def grocery_wall(s):
    wall(s, "#dcdcd6")
    grey = s.paint("#c8c9c6", 0.4)
    rows = (0.12, 0.5, 0.88, 1.26, 1.64)
    shelves(s, -2.75, 2.75, 0.05, rows, grey, 0.4, top=2.1)
    s.box(0, -0.12, 2.12, 5.5, 0.03, 0.2, s.paint("#a3282c", 0.5))
    for z in rows:
        at = -2.66
        while at < 2.66:
            colour, stripe, kind = pick(s, BRIGHT), pick(s, [WHITE, GOLD, CREAM, RED]), s.random.randrange(3)
            for _ in range(s.random.randrange(3, 6)):
                if at > 2.66:
                    break
                if kind == 0:
                    carton(s, at, -0.05, z, 0.11, 0.27, colour, stripe)
                elif kind == 1:
                    jar(s, at, -0.05, z, 0.16, colour, stripe)
                else:
                    bottle(s, at, -0.05, z, 0.29, glass=colour, label=stripe)
                at += 0.12
        s.box(0, -0.16, z - 0.045, 5.5, 0.006, 0.04, s.paint("#f0f0ec", 0.5), soft=0)


def office_wall(s):
    wall(s, "#d5d8d6")
    s.box(-1.6, 0.05, 0, 1.6, 0.4, 1.1, s.paint("#c9ccca", 0.4))
    for k in range(3):
        for j in range(4):
            s.box(-2.13 + 0.53 * k, -0.155, 0.05 + 0.26 * j, 0.51, 0.012, 0.245, s.paint("#d8dad8", 0.4))
            s.box(-2.13 + 0.53 * k, -0.17, 0.2 + 0.26 * j, 0.12, 0.012, 0.015, s.paint("#6a6e72", 0.3, 0.7))
    for k in range(9):
        s.box(-2.2 + 0.07 * k, 0.05, 1.1, 0.06, 0.26, 0.31, s.paint(pick(s, ["#3a4a5a", "#7a2f2a", "#46553f", "#24262c", "#8a7a4a"]), 0.5))
    s.put("potted_plant_02", -1.15, 0.05, 1.1, height=0.55)
    s.box(0.45, 0.22, 1.0, 1.7, 0.03, 1.0, s.paint("#9a9da0", 0.4, 0.5))
    s.box(0.45, 0.2, 1.03, 1.64, 0.02, 0.94, s.paint("#f6f7f7", 0.15))
    for k in range(5):
        s.box(0.1 + 0.05 * (k % 2), 0.187, 1.78 - 0.13 * k, 0.6 - 0.09 * (k % 3), 0.004, 0.018, s.paint(pick(s, ["#2f5a9a", "#9e1f24", "#2a2c30"]), 0.6), soft=0)
    for k in range(4):
        s.box(0.95 + 0.14 * (k % 2), 0.187, 1.3 + 0.14 * (k // 2), 0.09, 0.004, 0.09, s.paint(pick(s, ["#e4c94a", "#e08a9a", "#8ac0d8"]), 0.7), soft=0)
    s.box(2.1, 0.22, 0, 0.95, 0.04, 2.1, s.paint("#8a6a4a", 0.5))
    s.stick((1.75, 0.17, 1.02), (1.87, 0.17, 1.02), 0.012, s.paint(STEEL, 0.2, 1))
    s.turned(-1.6, 0.24, 2.1, [(0.001, 0), (0.17, 0), (0.17, 0.03), (0.001, 0.03)], s.paint(WHITE, 0.4), tilt=0)


def open_office_wall(s):
    wall(s, "#bcc4c6")
    for x in (-1.75, 0.0, 1.75):
        s.box(x, 0.1, 0.7, 1.55, 0.7, 0.035, s.paint("#d8cdb8", 0.45))
        for a in (-0.72, 0.72):
            s.box(x + a, 0.1, 0, 0.05, 0.6, 0.7, s.paint("#9a9da0", 0.35, 0.6))
        screen(s, x - 0.3, 0.05, 0.735, turn=0.2, on=True)
        screen(s, x + 0.33, 0.05, 0.735, turn=-0.2, on=x != 0)
        office_chair(s, x, -0.5, math.pi + s.random.uniform(-0.6, 0.6))
        poster(s, x, 0.24, 1.5, 0.7, 0.5)
    for x in (-0.88, 0.88):
        s.box(x, -0.1, 0, 0.05, 0.9, 1.35, s.paint("#5a6b74", 0.8))


def cruffin(s):
    """Pastry on boards and a vase with dried flowers, as in the photos of the inside of the bakery on the square."""
    s.box(-0.72, 0.05, 0, 0.6, 0.3, 0.03, s.paint(PALE_WOOD, 0.5))
    for k in range(8):
        s.put("croissant", -0.93 + 0.14 * (k % 4), -0.02 + 0.13 * (k // 4), 0.03, width=0.16, turn=s.random.uniform(-0.6, 0.6))
    s.turned(-0.16, 0.08, 0, [(0.001, 0), (0.07, 0), (0.1, 0.1), (0.05, 0.24), (0.06, 0.27), (0.001, 0.2)], s.paint(WHITE, 0.4))
    for k in range(16):
        a, h = k * 2.4, s.random.uniform(0.42, 0.62)
        x, y = -0.16 + 0.15 * math.cos(a), 0.08 + 0.08 * math.sin(a)
        s.stick((-0.16, 0.08, 0.22), (x, y, h), 0.0025, s.paint("#8a7650", 0.8))
        s.ball(x, y, h, 0.02, s.paint(pick(s, ["#d8c29a", "#b98a5a", "#e6dcc8", "#7f8f78"]), 0.9))
    top = stand(s, 0.24, 0.05, 0, 0.17, 0.16)
    for k in range(6):
        a = k * math.pi / 3
        s.put("hamburger_buns", 0.24 + 0.1 * math.cos(a), 0.05 + 0.09 * math.sin(a), top, width=0.1, only="_01")
    for k in range(3):
        s.box(0.62 + 0.03 * (k % 2), 0.1, 0.09 * k, 0.3, 0.24, 0.088, s.paint("#f2efe8", 0.6))
    spruce(s, 1.0, 0.06, 0, 0.58)


def bags(s):
    """Shoes have no free model, so shops for shoes and bags show bags, boxes and gloves."""
    s.put("vintage_suitcase", -0.85, 0.05, height=0.34)
    for x, h, c in ((-0.32, 0.12, "#5a3320"), (0.12, 0.3, "#8a2f2c"), (0.55, 0.12, "#2c3a4c")):
        s.box(x, 0.1, 0, 0.36, 0.28, h, s.paint(WHITE, 0.4))
        leather = s.paint(c, 0.4)
        s.flat(x, 0.08, h, [(-0.15, 0), (0.15, 0), (0.12, 0.2), (-0.12, 0.2)], leather, 0.1)
        s.box(x, 0.02, h + 0.11, 0.25, 0.012, 0.09, leather)
        s.box(x, 0.008, h + 0.12, 0.03, 0.01, 0.03, s.paint(GOLD, 0.2, 1.0))
        for k in range(12):
            a, b = [math.pi * v / 12 for v in (k, k + 1)]
            s.stick((x + 0.08 * math.cos(a), 0.08, h + 0.2 + 0.11 * math.sin(a)), (x + 0.08 * math.cos(b), 0.08, h + 0.2 + 0.11 * math.sin(b)), 0.007, leather)
    folded(s, 0.95, 0.08, 0, 5, ["#8c2f36", "#d8cbb0", "#33465c"])
    for x in (-0.58, 0.32, 0.72):
        bauble(s, x, -0.14, 0, 0.04)


def brick(s, colour="#8f4a34", bare=True):
    """A wall of bare bricks."""
    s.box(0, 0.3, 0, 7, 0.1, 3.4, s.paint("#b8a593", 0.95), soft=0)
    shades = [colour, "#7d3f2d", "#9c5640", "#854632", "#6f3a2b"]
    for row in range(37):
        for k in range(24):
            s.box(-2.95 + 0.26 * k + 0.13 * (row % 2), 0.246, 0.005 + 0.077 * row, 0.247, 0.014, 0.066, s.paint(pick(s, shades), 0.9), soft=0.003)


def pub_wall(s):
    """Red brick, framed pictures, wall lamps and a corner of the bar."""
    brick(s)
    s.box(-1.6, -0.1, 0, 2.2, 0.55, 1.05, s.paint("#3f2718", 0.4))
    for k in range(5):
        s.box(-2.46 + 0.43 * k, -0.385, 0.12, 0.35, 0.02, 0.8, s.paint("#523320", 0.4))
    s.box(-1.6, -0.12, 1.05, 2.35, 0.66, 0.05, s.paint("#26170e", 0.2))
    for z in (1.5, 1.9):
        s.box(-1.6, 0.12, z - 0.02, 2.0, 0.2, 0.03, s.paint(DARK_WOOD, 0.5))
        for k in range(16):
            bottle(s, -2.5 + 0.12 * k, 0.1, z, s.random.uniform(0.25, 0.31))
    for k in range(3):
        s.stick((-1.6 + 0.1 * k, -0.2, 1.1), (-1.6 + 0.1 * k, -0.2, 1.45), 0.018, s.paint(GOLD, 0.2, 0.9))
        s.stick((-1.6 + 0.1 * k, -0.2, 1.45), (-1.6 + 0.1 * k, -0.24, 1.6), 0.022, s.paint(BLACK, 0.3))
    s.place(guest(s, "Male_Adult_12", AT_WORK), -2.2, 0.1, 0.0, turn=0.2)
    for x, z, w, h in ((0.3, 1.45, 0.4, 0.5), (0.86, 1.6, 0.34, 0.42), (1.42, 1.4, 0.42, 0.56), (2.3, 1.5, 0.4, 0.5)):
        poster(s, x, 0.23, z, w, h)
    for x in (0.58, 1.86):
        s.box(x, 0.2, 1.95, 0.05, 0.08, 0.16, s.paint(GOLD, 0.3, 0.9))
        s.turned(x, 0.1, 2.05, [(0.09, 0), (0.05, 0.13), (0.001, 0.13)], s.paint("#ffd9a0", 0.6, glow=3))
    table(s, 1.2, -0.3, 0.38)
    for side in (-1, 1):
        s.put("dining_chair_02", 1.2 + side * 0.66, -0.25, height=0.86, turn=side * -1.45)
    candle(s, 1.2, -0.3, 0.74, 0.08, r=0.03)


def cruffin_wall(s):
    """The counter of the bakery at Raekoja plats 6, from photos of September 2026 on visittartu.com."""
    wall(s, "#cdb69a", skirting="#b59a7a")
    for k in range(50):
        for row in range(4):
            s.box(-2.62 + 0.078 * k, 0.244, 0.72 + 0.215 * row, 0.072, 0.012, 0.208, s.paint(pick(s, ["#b0613f", "#a5563a", "#bb6c49"]), 0.35), soft=0.003)
    counter(s, -1.5, 1.2, "#7a5033", pastry(s))
    for k in range(7):
        s.box(-1.35 + 0.42 * k, -0.316, 0.03, 0.03, 0.012, 0.76, s.paint("#b98c5e", 0.5))
    s.box(-2.2, 0.0, 0, 0.85, 0.5, 1.9, s.paint("#b9bcc0", 0.25, 0.8))
    for z in (0.75, 1.15, 1.5):
        s.box(-2.2, -0.26, z, 0.7, 0.02, 0.27, s.paint("#2a1c12", 0.15, glow=0.0))
        s.box(-2.2, -0.275, z + 0.06, 0.6, 0.004, 0.02, s.paint("#ffb25a", 0.5, glow=2))
    for z in (1.68, 2.05):
        s.box(-0.1, 0.1, z - 0.03, 2.6, 0.28, 0.035, s.paint(PALE_WOOD, 0.5))
        for k in range(7):
            x = -1.2 + 0.36 * k
            if (k + int(z * 10)) % 3 == 0:
                s.box(x, 0.08, z, 0.2, 0.12, 0.27, s.paint("#b08a5e", 0.9))
            else:
                loaf(s, x, 0.06, z, 0.32, pick(s, ["#a9682f", "#7d4a22"]), 0.1)
    for k in range(3):
        s.box(-0.9 + 0.33 * k, 0.05, 1.27, 0.28, 0.24, 0.1, s.paint("#f2efe8", 0.6))
    s.box(0.8, 0.0, 1.27, 0.5, 0.4, 0.34, s.paint("#c4c7c9", 0.2, 0.9))
    s.place(guest(s, "Female_Adult_14", AT_WORK), 0.2, 0.12, 0, turn=0.1)
    poster(s, 2.1, 0.23, 1.25, 0.95, 0.75)
    for x in (-1.0, 0.0, 1.0):
        s.stick((x, -0.4, 2.62), (x, -0.4, 2.8), 0.035, s.paint(BLACK, 0.4))
    s.turned(2.0, -0.4, 2.05, [(0.42, 0), (0.4, 0.09), (0.05, 0.2), (0.001, 0.2)], s.paint("#d98a4a", 0.8, glow=0.7))


def karlova_wall(s):
    """A pink wall, an oak counter and a blue coffee machine, from a photo of the café Karlova Kohv of April 2024."""
    wall(s, "#d3a09a")
    counter(s, -2.3, 0.9, "#b98c5a", pastry(s))
    s.box(-0.2, 0.02, 1.26, 0.8, 0.42, 0.36, s.paint("#2f5f9a", 0.25, 0.2))
    s.box(-0.2, -0.2, 1.42, 0.74, 0.02, 0.14, s.paint(STEEL, 0.2, 0.9))
    for k in range(6):
        cup(s, -0.45 + 0.1 * k, 0.02, 1.62, "#d9a5a0" if k % 2 else "#8f9296")
    for z in (1.75, 2.1):
        s.box(-1.55, 0.13, z - 0.03, 1.4, 0.24, 0.03, s.paint(PALE_WOOD, 0.5))
        for k in range(9):
            if k % 3:
                cup(s, -2.13 + 0.145 * k, 0.12, z, "#d9a5a0" if k % 2 else "#8f9296")
            else:
                s.box(-2.13 + 0.145 * k, 0.12, z, 0.1, 0.07, 0.19, s.paint(pick(s, ["#26282c", "#e6ded0", "#c98a7a"]), 0.7))
    s.place(guest(s, "Female_Adult_14", AT_WORK), -1.2, 0.14, 0, turn=0.2)
    poster(s, 1.5, 0.23, 1.3, 0.5, 0.7)
    s.put("potted_plant_02", 2.2, 0.0, height=1.2)
    for x in (-1.8, -0.7, 0.4):
        pendant(s, x, -0.3, 2.05, 0.14, "#eeeae2")


def menu_screen(s, x, z, w, h, ground, food):
    """A lit board with pictures of food and lines without words, because no source has the menus."""
    s.box(x, 0.16, z, w, 0.05, h, s.paint(BLACK, 0.4))
    s.box(x, 0.133, z + 0.015, w - 0.03, 0.004, h - 0.03, s.paint(ground, 0.6, glow=0.55), soft=0)
    light = s.paint("#fff6e4", 0.6, glow=1.1)
    s.box(x, 0.13, z + h - 0.085, w * 0.55, 0.003, 0.035, light, soft=0)
    for k in range(3):
        u, v = x - w * 0.31 + w * 0.31 * k, z + h * 0.42
        food(s, u, 0.1, v, k)
        s.box(u, 0.13, v - 0.075, w * 0.2, 0.003, 0.016, light, soft=0)
        s.box(u, 0.13, v - 0.11, w * 0.13, 0.003, 0.012, s.paint("#f0c060", 0.6, glow=1.0), soft=0)


def burger(s, x, y, z, k):
    if k == 1:
        s.box(x, y, z, 0.09, 0.02, 0.1, s.paint("#e6ded0", 0.7))
        for n in range(7):
            s.box(x - 0.036 + 0.012 * n, y - 0.002, z + 0.05, 0.009, 0.01, 0.09 + 0.012 * (n * 5 % 3), s.paint("#e0ac48", 0.7, glow=0.25), soft=0)
        return
    for h, r, tall, c in ((0, 0.075, 0.03, "#c08646"), (0.028, 0.08, 0.018, "#5a3018"), (0.046, 0.084, 0.01, "#7fa63c"), (0.055, 0.08, 0.012, "#e0a83c"), (0.066, 0.076, 0.045, "#c98a44")):
        s.turned(x, y, z + h, [(0.001, 0), (r, 0), (r * 0.96, tall * 0.55), (r * 0.6, tall), (0.001, tall)], s.paint(c, 0.6, glow=0.2))


def fast_wall(s):
    """The counter of a burger place, with lit boards above it and a steel kitchen behind."""
    wall(s, "#b8b4ac", skirting="#5a5c60")
    steel, red = s.paint("#a9acb0", 0.3, 0.8), s.paint("#86251f", 0.5)
    s.box(0, 0.22, 1.0, 5.0, 0.04, 0.72, s.paint("#4c4f54", 0.4, 0.5))
    s.box(0, 0.17, 1.42, 4.4, 0.1, 0.02, steel)
    s.box(0, 0.115, 1.4, 4.4, 0.012, 0.015, s.paint("#ffb560", 0.5, glow=4))
    s.box(0, 0.17, 1.08, 4.4, 0.1, 0.02, steel)
    for k in range(17):
        c = pick(s, ["#e6ded0", "#d9a441", "#a3322a", "#c98a44"])
        s.box(-2.05 + 0.255 * k, 0.17, 1.1, 0.13, 0.08, s.random.uniform(0.06, 0.1), s.paint(c, 0.7))
    s.box(0, -0.2, 0, 5.0, 0.5, 0.98, red)
    s.box(0, -0.458, 0.16, 5.0, 0.01, 0.12, s.paint(WHITE, 0.4))
    s.box(0, -0.2, 0.98, 5.1, 0.6, 0.04, s.paint("#d9d6cf", 0.25))
    for x in (-1.5, 0.35, 1.9):
        s.box(x, -0.2, 1.02, 0.06, 0.06, 0.16, s.paint(BLACK, 0.4))
        s.box(x, -0.22, 1.14, 0.34, 0.03, 0.24, s.paint("#26282c", 0.4), 0.15)
    for x in (-0.75, 1.15):
        tray(s, x, -0.28, 1.02)
    s.place(guest(s, "Female_Adult_09", AT_WORK), -1.05, -0.04, 0.0, turn=0.1)
    s.place(guest(s, "Male_Adult_13", AT_WORK), 1.45, -0.04, 0.0, turn=-0.15)
    for k, ground in enumerate(("#3a1a14", "#5e1712", "#3a1a14", "#26201c")):
        menu_screen(s, -1.86 + 1.24 * k, 1.82, 1.18, 0.62, ground, burger)
    s.box(0, 0.1, 2.5, 5.2, 0.3, 0.07, red)


def sushi(s, x, y, z, k):
    """Two pieces of rice with fish, or three rolls."""
    fish = ("#e07a48", "#d9503c", "#efc0a0", "#e8b040")[k % 4]
    if k % 3 == 2:
        for u in (-0.05, 0.0, 0.05):
            s.turned(x + u, y, z, [(0.001, 0), (0.022, 0), (0.022, 0.034), (0.017, 0.035)], s.paint("#16241c", 0.6), parts=14)
            s.turned(x + u, y, z + 0.034, [(0.018, 0), (0.001, 0.002)], s.paint("#f0ece2", 0.8), parts=14)
            s.ball(x + u, y, z + 0.034, 0.008, s.paint(fish, 0.5))
        return
    for u in (-0.035, 0.035):
        s.box(x + u, y, z, 0.034, 0.08, 0.024, s.paint("#f0ece2", 0.9), soft=0.009)
        s.box(x + u, y, z + 0.022, 0.04, 0.095, 0.014, s.paint(fish, 0.35), soft=0.006)


def sushi_wall(s):
    """Upright slats of wood, paper lamps, short curtains above a counter with fish and rice behind glass."""
    wall(s, "#3c342d", skirting=None)
    slat = s.paint("#a57a4c", 0.6)
    for k in range(70):
        s.box(-2.76 + 0.08 * k, 0.235, 0, 0.035, 0.03, 3.2, slat, soft=0)
    counter(s, -2.0, 1.5, "#c09a68", lambda x, y, z, k: (s.box(x, y - 0.05, z, 0.17, 0.16, 0.012, s.paint("#23211f", 0.4)), sushi(s, x, y - 0.06, z + 0.012, k)))
    s.box(-0.25, 0.1, 2.18, 3.9, 0.04, 0.04, s.paint(DARK_WOOD, 0.5))
    for k in range(6):
        s.box(-1.87 + 0.65 * k, 0.08, 1.86, 0.6, 0.012, 0.32, s.paint("#24344e" if k % 2 else "#2b3d5a", 0.95), soft=0)
        s.turned(-1.87 + 0.65 * k, 0.07, 2.02, [(0.001, 0), (0.08, 0), (0.08, 0.003), (0.001, 0.003)], s.paint("#e6ded0", 0.9), parts=24, tilt=0).rotation_euler.x = math.pi / 2
    for x in (-1.6, -0.9, 0.9):
        for k in range(5):
            s.turned(x, 0.0, 1.265 + 0.014 * k, [(0.001, 0), (0.05, 0), (0.085, 0.02), (0.001, 0.012)], s.paint("#2f4a52" if x < 0 else "#e6ded0", 0.25))
    s.place(guest(s, "Male_Adult_03", AT_WORK), 0.2, -0.02, 0.0, turn=0.1)
    s.put("tea_set_01", 1.95, -0.05, 0.75, width=0.5)
    s.box(2.1, 0, 0, 0.9, 0.5, 0.75, s.paint(DARK_WOOD, 0.5))
    for x in (-2.35, -0.95, 0.45, 2.1):
        s.stick((x, -0.35, 2.4), (x, -0.35, 3.2), 0.004, s.paint(BLACK))
        s.ball(x, -0.35, 2.4, 0.17, s.paint("#f4dcae", 0.9, glow=1.4), 0.85)
        for z in (2.25, 2.54):
            s.turned(x, -0.35, z, [(0.001, 0), (0.06, 0), (0.06, 0.015), (0.001, 0.015)], s.paint(BLACK, 0.5))


SWEET = ["#e58aa0", "#f0c95a", "#8fd0b0", "#a88ad0", "#e8744c", "#f4efe4", "#7ab8d8", "#8a5030"]


def sweets_wall(s):
    """Jars with sweets on shelves, and ice cream in a counter."""
    wall(s, "#e3c4c0")
    for z in (1.92, 2.28):
        s.box(0, 0.1, z - 0.03, 5.1, 0.28, 0.03, s.paint(WHITE, 0.4))
        for k in range(25):
            jar(s, -2.42 + 0.2 * k, 0.08, z, 0.23, pick(s, SWEET), pick(s, [WHITE, RED, GOLD]))

    def tub(x, y, z, k):
        c = SWEET[(k * 3 + (z > 1)) % 8]
        s.box(x, y - 0.05, z, 0.17, 0.28, 0.07, s.paint(STEEL, 0.25, 0.8))
        for u, v in ((-0.035, -0.1), (0.035, -0.1), (0.0, -0.04), (0.02, 0.04)):
            s.ball(x + u, y + v, z + 0.08, 0.05, s.paint(c, 0.8), 0.7)
    counter(s, -2.3, 1.3, "#d98a9a", tub)
    for k in range(4):
        s.turned(-1.9 + 0.1 * k, 0.0, 1.27, [(0.004, 0), (0.03, 0.12), (0.001, 0.12)], s.paint("#c99a58", 0.8), parts=14)
        s.ball(-1.9 + 0.1 * k, 0.0, 1.42, 0.036, s.paint(SWEET[k], 0.8))
    s.place(guest(s, "Female_Adult_04", AT_WORK), -0.3, 0.0, 0.0, turn=0.1)
    s.box(2.05, -0.05, 0, 0.9, 0.4, 0.9, s.paint(WHITE, 0.4))
    for k in range(4):
        gift(s, 1.76 + 0.19 * k, -0.08, 0.9, 0.15, 0.1 + 0.05 * (k % 2), pick(s, ["#e58aa0", "#8fd0b0", "#f0c95a"]), WHITE)


def phones_wall(s):
    """Large screens, and shelves with boxes and headphones."""
    wall(s, "#d3d7da")
    s.box(0, 0.2, 2.35, 5.4, 0.08, 0.1, s.paint("#dff0ff", 0.5, glow=0.7))
    for x, a, b in ((-1.9, "#3f6fae", "#d9a05a"), (1.9, "#3f8a78", "#c9688a")):
        s.box(x, 0.18, 1.3, 1.5, 0.06, 0.88, s.paint(BLACK, 0.3))
        s.box(x, 0.147, 1.33, 1.45, 0.004, 0.82, s.paint(a, 0.4, glow=0.8), soft=0)
        s.flat(x, 0.142, 1.33, [(-0.72, 0), (0.72, 0), (0.72, 0.3), (0.3, 0.52), (-0.05, 0.24), (-0.4, 0.4), (-0.72, 0.2)], s.paint(b, 0.4, glow=0.6), 0.003)
        s.box(x, 0.05, 0.3, 1.6, 0.4, 0.5, s.paint(WHITE, 0.4))
        for k in range(5):
            carton(s, x - 0.6 + 0.3 * k, 0.02, 0.8, 0.2, s.random.uniform(0.2, 0.34), pick(s, [WHITE, "#2a2c30", "#cfd6dc"]), pick(s, ["#3f7fa6", "#c4622d", "#5aa58a"]))
    shelves(s, -0.95, 0.95, 0.08, (0.35, 0.8, 1.25, 1.7), s.paint("#f0f1f2", 0.4), 0.32, top=2.2)
    for z in (0.35, 0.8, 1.25, 1.7):
        for k in range(7):
            x = -0.8 + 0.265 * k
            if (k + int(z * 20)) % 3:
                carton(s, x, 0.02, z, 0.15, s.random.uniform(0.16, 0.28), pick(s, [WHITE, "#2a2c30", "#cfd6dc", "#3a5a8a"]), pick(s, ["#3f7fa6", "#c4622d", WHITE]))
            else:
                s.box(x, 0.04, z, 0.09, 0.09, 0.03, s.paint(STEEL, 0.3, 0.8))
                dark = s.paint(pick(s, [BLACK, "#d8d8d8", "#8a2f3a"]), 0.4)
                for n in range(12):
                    a, b = [math.pi * v / 12 for v in (n, n + 1)]
                    s.stick((x + 0.08 * math.cos(a), 0.0, z + 0.14 + 0.09 * math.sin(a)), (x + 0.08 * math.cos(b), 0.0, z + 0.14 + 0.09 * math.sin(b)), 0.009, dark)
                for side in (-1, 1):
                    s.ball(x + side * 0.08, 0.0, z + 0.09, 0.04, dark)


def jewellery_wall(s):
    """Lit niches with chains on busts, and boxes for gifts."""
    wall(s, "#2f3d3c", skirting="#8f7a5e")
    for x in (-2.1, -1.05, 0.0, 1.05, 2.1):
        s.box(x, 0.22, 1.1, 0.86, 0.04, 1.2, s.paint("#b98f4a", 0.3, 0.8))
        s.box(x, 0.19, 1.13, 0.8, 0.03, 1.14, s.paint("#e9dcc4", 0.8))
        s.box(x, 0.12, 2.24, 0.78, 0.1, 0.015, s.paint("#ffe6b8", 0.5, glow=6))
        for z in (1.13, 1.7):
            s.box(x, 0.08, z, 0.78, 0.2, 0.012, s.paint("#dfe8ea", 0.1))
            for u in (-0.22, 0.22):
                cloth = s.paint(pick(s, ["#26324a", "#5a2430", "#1c1b1c"]), 0.95)
                s.turned(x + u, 0.08, z + 0.012, [(0.001, 0), (0.07, 0), (0.075, 0.12), (0.095, 0.2), (0.035, 0.27), (0.032, 0.36), (0.001, 0.36)], cloth)
                metal = s.paint(pick(s, [GOLD, "#e4e6ea"]), 0.15, 1.0)
                for k in range(11):
                    a = math.pi * (k / 10)
                    s.ball(x + u + 0.062 * math.cos(a), -0.012, z + 0.24 - 0.11 * math.sin(a), 0.0085, metal)
    s.box(0, 0.08, 0, 5.2, 0.34, 0.9, s.paint("#3d3029", 0.5))
    for k in range(12):
        gift(s, -2.3 + 0.42 * k, 0.05, 0.9, 0.13, 0.09, pick(s, ["#26324a", CREAM, "#5a2430"]), GOLD)


def teddy(s, x, y, z, h, colour):
    fur, pale = s.paint(colour, 1.0), s.paint("#dcc7a0", 1.0)
    s.ball(x, y, z + h * 0.27, h * 0.26, fur)
    s.ball(x, y - h * 0.02, z + h * 0.7, h * 0.21, fur)
    s.ball(x, y - h * 0.19, z + h * 0.65, h * 0.09, pale)
    s.ball(x, y - h * 0.275, z + h * 0.68, h * 0.028, s.paint(BLACK, 0.4))
    for side in (-1, 1):
        s.ball(x + side * h * 0.16, y, z + h * 0.88, h * 0.08, fur)
        s.ball(x + side * h * 0.08, y - h * 0.19, z + h * 0.76, h * 0.024, s.paint(BLACK, 0.2))
        s.ball(x + side * h * 0.27, y - h * 0.08, z + h * 0.36, h * 0.1, fur)
        s.ball(x + side * h * 0.18, y - h * 0.22, z + h * 0.1, h * 0.11, fur)


def toys_wall(s):
    """Boxes of games, balls, bears and blocks on shelves."""
    wall(s, "#8fb8c4")
    rows = (0.14, 0.62, 1.1, 1.58, 2.02)
    colours = ["#d9403a", "#2f7ac0", "#f0b82e", "#4aa35a", "#8a4ab0", "#ef7f2c", "#e86a9a"]
    for x in (-1.87, 0, 1.87):
        shelves(s, x - 0.9, x + 0.9, 0.08, rows, s.paint("#f2efe8", 0.4), 0.32, top=2.45)
        for z in rows:
            at = x - 0.8
            while at < x + 0.74:
                kind = s.random.randrange(6)
                if kind < 2:
                    w = s.random.uniform(0.2, 0.3)
                    if at + w > x + 0.86:
                        break
                    carton(s, at + w / 2 - 0.05, 0.02, z, w, s.random.uniform(0.2, 0.34), pick(s, colours), pick(s, [WHITE, "#f0b82e", "#2f7ac0"]), d=0.1)
                    at += w + 0.03
                    continue
                if kind == 2:
                    s.ball(at + 0.05, 0.0, z + 0.1, 0.1, s.paint(pick(s, colours), 0.4))
                elif kind == 3:
                    teddy(s, at + 0.06, 0.02, z, 0.32, pick(s, ["#8a5a34", "#b98a5a", "#d8c7ae"]))
                elif kind == 4:
                    s.put("rubber_duck_toy", at + 0.05, 0.0, z, height=0.17, turn=s.random.uniform(-0.5, 0.5))
                else:
                    for n, (u, v) in enumerate(((-0.04, 0), (0.05, 0), (0.0, 0.08), (0.01, 0.16))):
                        s.box(at + 0.05 + u, 0.0, z + v, 0.078, 0.078, 0.078, s.paint(colours[(n + int(at * 9)) % 7], 0.5), s.random.uniform(-0.2, 0.2))
                at += 0.24


COSMETICS = ["#c98a7a", "#e8c9a0", "#7c9a8c", "#b8a0c0", "#efe9e0", "#d77f92", "#2c2a2e", "#8fb0c0"]


def flask(s, x, y, z, h, colour, kind):
    """A bottle, a jar, a tube or a bottle with a pump. None has a name on it."""
    cap = s.paint(pick(s, [GOLD, WHITE, BLACK]), 0.25, 0.4)
    body = s.paint(colour, 0.15)
    if kind == 0:
        s.box(x, y, z, h * 0.46, h * 0.26, h * 0.72, body)
        s.turned(x, y, z + h * 0.72, [(0.001, 0), (h * 0.1, 0), (h * 0.1, h * 0.28), (0.001, h * 0.28)], cap)
    elif kind == 1:
        s.turned(x, y, z, [(0.001, 0), (h * 0.3, 0), (h * 0.3, h * 0.34), (0.001, h * 0.34)], body)
        s.turned(x, y, z + h * 0.34, [(h * 0.31, 0), (h * 0.31, h * 0.16), (0.001, h * 0.16)], cap)
    elif kind == 2:
        s.turned(x, y, z, [(0.001, 0), (h * 0.14, 0), (h * 0.14, h * 0.18), (0.001, h * 0.18)], cap)
        s.turned(x, y, z + h * 0.18, [(h * 0.14, 0), (h * 0.17, h * 0.8), (0.001, h * 0.82)], body)
    else:
        s.turned(x, y, z, [(0.001, 0), (h * 0.18, 0), (h * 0.18, h * 0.64), (h * 0.06, h * 0.7), (h * 0.06, h * 0.86), (0.001, h * 0.86)], body)
        s.box(x - h * 0.06, y, z + h * 0.86, h * 0.26, h * 0.08, h * 0.06, cap)


def flasks(s, x0, x1, y, z, tall):
    """Groups of the same product, as such a shop puts them on a shelf."""
    x = x0
    while x < x1 - 0.2:
        colour, kind, h = pick(s, COSMETICS), s.random.randrange(4), tall * s.random.uniform(0.65, 1)
        for _ in range(3):
            flask(s, x, y, z, h, colour, kind)
            x += h * 0.5 + 0.02
        x += 0.05


def lipsticks(s, x, y, z, count):
    for k in range(count):
        s.turned(x + 0.034 * k, y, z, [(0.001, 0), (0.011, 0), (0.011, 0.045), (0.001, 0.045)], s.paint(BLACK, 0.25), parts=10)
        s.turned(x + 0.034 * k, y, z + 0.045, [(0.008, 0), (0.008, 0.028), (0.001, 0.036)], s.paint(["#a3122a", "#c4405a", "#d77f92", "#8a3040", "#c96a50"][k % 5], 0.4), parts=10)


def make_up_mirror(s, x, y, z, r):
    """A round mirror on a foot."""
    s.stick((x, y, z), (x, y, z + r * 0.8), 0.01, s.paint(GOLD, 0.25, 0.9))
    s.turned(x, y, z, [(0.001, 0), (r * 0.5, 0), (r * 0.5, 0.012), (0.001, 0.012)], s.paint(GOLD, 0.25, 0.9))
    for radius, front, paint in ((r, 0, s.paint(GOLD, 0.25, 0.9)), (r * 0.9, 0.012, s.paint("#dfe6ea", 0.08, 0.6))):
        s.flat(x, y - front, z + r * 1.7, [(radius * math.cos(k * math.pi / 18), radius * math.sin(k * math.pi / 18)) for k in range(36)], paint, 0.012)


def beauty_room(s):
    """Two stands with testers, and a round table with perfume between them."""
    pale, rose = s.paint("#efe7e0", 0.35), s.paint("#cfa79c", 0.4)
    for x in (-1.45, 1.45):
        s.box(x, 0, 0, 1.4, 0.55, 0.82, pale)
        s.box(x, -0.281, 0.08, 1.3, 0.006, 0.66, rose)
        s.box(x, 0, 0.82, 1.46, 0.6, 0.03, s.paint(WHITE, 0.2))
        for step in range(3):
            y, z = -0.16 + 0.15 * step, 0.85 + 0.09 * step
            s.box(x, y, 0.85, 1.3, 0.14, 0.09 * step + 0.004, pale)
            if step == 0:
                for k in range(3):
                    lipsticks(s, x - 0.6 + 0.44 * k, y, z + 0.004, 9)
            else:
                flasks(s, x - 0.6, x + 0.62, y, z + 0.004, 0.13)
        make_up_mirror(s, x + 0.42, 0.2, 1.1, 0.15)
    s.turned(0, 0, 0, [(0.001, 0), (0.24, 0), (0.24, 0.02), (0.03, 0.04), (0.03, 0.88), (0.36, 0.9), (0.36, 0.93), (0.001, 0.93)], s.paint(GOLD, 0.3, 0.7))
    for x, y, h, c, kind in ((-0.22, -0.05, 0.17, "#e8c9a0", 0), (-0.08, -0.14, 0.13, "#d77f92", 0), (0.06, 0.02, 0.21, "#b8a0c0", 0), (0.2, -0.08, 0.15, "#8fb0c0", 0)):
        flask(s, x, y, 0.93, h, c, kind)


def beauty_wall(s):
    """Lit shelves with cosmetics, and a mirror with lamps over a table for make-up."""
    wall(s, "#dcc3ba", floor="#a9a298")
    pale, rose, lit = s.paint("#f3ece6", 0.4), s.paint("#b98478", 0.5), s.paint("#fff1dc", 0.5, glow=3)
    rows = (0.42, 0.8, 1.16, 1.52, 1.86)
    for x in (-1.88, 1.88):
        s.box(x, 0.2, 0.1, 1.64, 0.03, 2.2, s.paint("#f6e6dc", 0.6, glow=0.18))
        s.box(x, 0.05, 0.1, 1.64, 0.34, 0.27, rose)
        shelves(s, x - 0.82, x + 0.82, 0.05, rows, pale, 0.3, top=2.26)
        s.box(x, -0.05, 2.26, 1.7, 0.5, 0.16, rose)
        for z in rows:
            s.box(x, -0.09, z - 0.034, 1.58, 0.012, 0.01, lit, soft=0)
            flasks(s, x - 0.72, x + 0.76, -0.01, z, 0.2 if z < 1.8 else 0.24)
    s.box(0, 0.0, 0.72, 1.5, 0.45, 0.05, s.paint(WHITE, 0.2))
    for x in (-0.68, 0.68):
        s.box(x, 0.0, 0, 0.08, 0.4, 0.72, pale)
    s.box(0, 0.18, 0.98, 1.3, 0.04, 1.05, s.paint(GOLD, 0.3, 0.8))
    s.box(0, 0.15, 1.02, 1.22, 0.02, 0.97, s.paint("#a3aaac", 0.3))
    lamp = s.paint("#ffe2b4", 0.5, glow=6)
    for k in range(6):
        for x in (-0.65, 0.65):
            s.ball(x, 0.12, 1.06 + 0.178 * k, 0.03, lamp)
    for k in range(6):
        s.ball(-0.5 + 0.2 * k, 0.12, 2.03, 0.03, lamp)
    lipsticks(s, -0.6, -0.12, 0.77, 10)
    flasks(s, -0.1, 0.35, -0.08, 0.77, 0.17)
    for k in range(3):
        s.stick((0.48 + 0.03 * k, -0.1, 0.77), (0.46 + 0.045 * k, -0.1, 0.99), 0.006, s.paint(DARK_WOOD))
    s.turned(0.51, -0.1, 0.77, [(0.001, 0), (0.05, 0), (0.05, 0.1), (0.001, 0.1)], s.paint("#d8b0a4", 0.3))
    s.turned(0, -0.5, 0, [(0.001, 0), (0.2, 0), (0.2, 0.02), (0.03, 0.04), (0.03, 0.44), (0.21, 0.45), (0.22, 0.52), (0.001, 0.54)], s.paint("#b98478", 0.7))


def pizza(s, x, y, z, r, lean=0.0, slices=0, glow=0.0):
    """A round pizza that lies, or stands towards the street with `lean`. `slices` eighths are gone."""
    base = Matrix.Translation((x, y, z)) @ Matrix.Rotation(lean, 4, "X")

    def put(o, u, v, h):
        o.matrix_world = base @ Matrix.Translation((u, v, h))
    gone = 2 * math.pi * slices / 8

    def sector(radius):
        turns = [gone + (2 * math.pi - gone) * k / 40 - math.pi / 2 for k in range(41)]
        return ([(0, 0)] if slices else []) + [(radius * math.cos(a), radius * math.sin(a)) for a in turns]

    for radius, thick, h, colour in ((r, r * 0.12, r * 0.06, "#c48a48"), (r * 0.87, r * 0.04, r * 0.13, "#b8391c"), (r * 0.8, r * 0.04, r * 0.15, "#ecc25c")):
        o = s.flat(0, 0, 0, sector(radius), s.paint(colour, 0.7, glow=glow), thick)
        put(o, 0, 0, h)
    for _ in range(26):
        a, q = s.random.uniform(gone + 0.12, 2 * math.pi - 0.12) - math.pi / 2, r * 0.74 * math.sqrt(s.random.uniform(0.03, 1))
        colour, size = pick(s, [("#a3261c", 0.1), ("#a3261c", 0.1), ("#3f6b30", 0.055), ("#f4ead0", 0.075), ("#2a2622", 0.045)])
        o = s.turned(0, 0, 0, [(0.001, 0), (r * size, 0), (r * size, r * 0.03), (0.001, r * 0.035)], s.paint(colour, 0.6, glow=glow), parts=12)
        put(o, q * math.cos(a), q * math.sin(a), r * 0.17)


def pizza_box(s, x, y, z, turn=0.0):
    s.box(x, y, z, 0.34, 0.34, 0.042, s.paint("#c9a274", 0.8), turn, soft=0.002)
    s.box(x, y, z + 0.0421, 0.2, 0.2, 0.001, s.paint(RED, 0.8), turn, soft=0)


def pizza_table(s, x):
    """A free table with a pizza in an open box. The pizza leans so that one sees it from the street."""
    s.box(x + 0.14, 0, 0.72, 0.8, 0.62, 0.035, s.paint("#a8743f", 0.45), soft=0.01)
    s.stick((x + 0.14, 0, 0.02), (x + 0.14, 0, 0.72), 0.035, s.paint(BLACK, 0.4, 0.6))
    s.box(x + 0.14, 0, 0, 0.46, 0.42, 0.02, s.paint(BLACK, 0.4, 0.6))
    s.box(x + 0.1, -0.03, 0.755, 0.36, 0.34, 0.03, s.paint("#c9a274", 0.8))
    s.box(x + 0.1, 0.15, 0.785, 0.36, 0.012, 0.34, s.paint("#8a6238", 0.9), tilt=-0.2)
    pizza(s, x + 0.1, -0.03, 0.86, 0.165, 0.6, 2)
    paper_cup(s, x + 0.42, -0.08, 0.755)
    seat(s, x - 0.46, 0.0, 1.35)
    seat(s, x + 0.78, 0.0, -1.35)


def pizza_room(s):
    pizza_table(s, -1.45)
    pizza_table(s, 1.2)
    s.box(-0.1, 0.1, 0, 0.5, 0.45, 0.8, s.paint("#2f5238", 0.5))
    s.box(-0.1, 0.1, 0.8, 0.56, 0.5, 0.03, s.paint(PALE_WOOD, 0.5))
    for k in range(9):
        pizza_box(s, -0.1, 0.08, 0.83 + 0.043 * k, s.random.uniform(-0.12, 0.12))


def pizza_wall(s):
    """A brick oven with a fire, a counter with pizza behind glass, and lit boards above it."""
    wall(s, "#e6d8c0", floor="#8a6a50")
    green, top, steel = s.paint("#2f5238", 0.5), s.paint("#d9c7a4", 0.3), s.paint("#a9acb0", 0.3, 0.8)
    # The oven stands behind the end of the counter.
    x0, floor = -1.75, 1.08
    bricks = [s.paint(c, 0.85) for c in ("#9a5238", "#a65e40", "#8c4832", "#b06a48")]
    for row in range(17):
        for k in range(9):
            u, v = x0 - 0.8 + 0.2 * k + (0.1 if row % 2 else 0), 0.9 + 0.075 * row
            if math.hypot(u - x0, max(0, v + 0.035 - floor)) > 0.5 and abs(u - x0) < 0.86:
                s.box(u, 0.12, v, 0.19, 0.2, 0.067, pick(s, bricks))
    s.box(x0, 0.2, 0.9, 1.74, 0.04, 1.3, s.paint("#c8b69a", 0.9))
    s.box(x0, 0.17, floor, 0.98, 0.02, 0.5, s.paint("#160c08", 0.9))
    s.box(x0, 0.1, floor - 0.04, 1.1, 0.3, 0.04, s.paint("#6f6a64", 0.7))
    for k in range(9):
        h = 0.1 + 0.05 * (k * 7 % 4)
        s.turned(x0 - 0.28 + 0.035 * k, 0.14, floor + 0.02, [(0.001, 0), (0.03, h * 0.3), (0.018, h * 0.65), (0.001, h)], s.paint(pick(s, ["#ff8a2a", "#ffb040", "#ff6a1c"]), 0.5, glow=5))
    pizza(s, x0 + 0.2, 0.08, floor + 0.02, 0.17, 0.35)
    s.light(x0, -0.05, floor + 0.35, 0.2, 5, "#ff9a4a", (x0, 0.2, floor))
    # Counter
    s.box(0, -0.2, 0, 5.0, 0.5, 0.92, green)
    for k in range(10):
        s.box(-2.25 + 0.5 * k, -0.455, 0.12, 0.42, 0.012, 0.68, s.paint("#3a6346", 0.5))
    s.box(0, -0.2, 0.92, 5.1, 0.6, 0.04, top)
    for x in (0.1, 1.05):
        s.box(x, -0.2, 0.96, 0.9, 0.42, 0.015, steel)
        s.box(x, -0.2, 1.3, 0.9, 0.42, 0.015, steel)
        s.box(x, -0.36, 1.285, 0.86, 0.012, 0.012, s.paint("#ffd9a0", 0.5, glow=5), soft=0)
        for u in (-0.445, 0.445):
            s.box(x + u, -0.2, 0.975, 0.012, 0.42, 0.33, steel)
        for u in (-0.22, 0.22):
            pizza(s, x + u, -0.2, 1.08, 0.18, 0.75)
    s.box(-0.62, -0.2, 0.96, 0.06, 0.06, 0.16, s.paint(BLACK, 0.4))
    s.box(-0.62, -0.22, 1.08, 0.34, 0.03, 0.24, s.paint("#26282c", 0.4), 0.15)
    for n, x in enumerate((1.9, 2.28)):
        for k in range(12 - 4 * n):
            pizza_box(s, x, -0.18, 0.96 + 0.043 * k, s.random.uniform(-0.08, 0.08))
    s.place(guest(s, "Male_Adult_04", AT_WORK), -0.62, 0.02, 0.0, turn=0.1)

    def food(s, x, y, z, k):
        pizza(s, x, y + 0.01, z + 0.03, 0.1, math.pi / 2, k, glow=0.25)
    for k, ground in enumerate(("#23352a", "#5e1712", "#23352a")):
        menu_screen(s, -0.25 + 1.12 * k, 1.78, 1.06, 0.62, ground, food)
    s.box(0.87, 0.1, 2.46, 3.4, 0.3, 0.07, green)


FRONTS = {
    "cafe_a": cafe_a, "cafe_b": cafe_b, "restaurant": restaurant, "books_a": books_a, "books_b": books_b, "bakery_a": bakery_a, "bakery_b": bakery_b,
    "gifts_a": gifts_a, "gifts_b": gifts_b, "gifts_c": gifts_c, "flowers_a": flowers_a, "flowers_b": flowers_b, "pharmacy": pharmacy, "beauty": beauty,
    "optics": optics, "hair": hair, "wine_a": wine_a, "wine_b": wine_b, "grocery": grocery, "cruffin": cruffin, "bags": bags, "sill": sill, "garland": garland, "stars": stars,
}
DUMMIES = {"clothes_a": clothes_a, "clothes_b": clothes_b}
MIDDLES = {
    "clothes": clothes_room, "books": books_room, "bakery": bakery_room, "gifts": gifts_room,
    "flowers": flowers_room, "white": white_room, "hair": hair_room, "wine": wine_room, "grocery": grocery_room, "office": office_room, "phones": phones_room, "jewellery": jewellery_room,
    "beauty": beauty_room, "pizza": pizza_room,
}
SEATS = {f"{name}{'-behind' if is_behind else ''}": seats_row(name, is_behind) for name in ROWS for is_behind in (False, True)}
BACKS = {
    "cafe": cafe_wall, "bar": bar_wall, "clothes": clothes_wall, "books": books_wall, "bakery": bakery_wall, "gifts": gifts_wall, "flowers": flowers_wall,
    "white": white_wall, "hair": hair_wall, "wine": wine_wall, "grocery": grocery_wall, "office": office_wall, "open_office": open_office_wall, "pub": pub_wall, "cruffin": cruffin_wall, "karlova": karlova_wall,
    "fast": fast_wall, "sushi": sushi_wall, "sweets": sweets_wall, "phones": phones_wall, "jewellery": jewellery_wall, "toys": toys_wall, "beauty": beauty_wall, "pizza": pizza_wall,
}
