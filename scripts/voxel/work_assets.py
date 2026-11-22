"""Original voxel props for the work, health and abstract course scenes."""

INK = "#243047"
DARK = "#374863"
STEEL = "#8099AC"
SILVER = "#B9CCD5"
PALE = "#DDE9E7"
WHITE = "#FFF6E3"
TEAL = "#329C9D"
MINT = "#86CCE0"
GOLD = "#F0B94A"
ORANGE = "#E48B47"
RED = "#D85E61"
PINK = "#F19591"
PURPLE = "#726EAA"
GREEN = "#64A176"
WOOD = "#995B43"
LIGHTWOOD = "#CE9061"


def _pixels(box, rows, colours, *, x=0, y=0, z=0, cell=.16, depth=.10):
    """Draw coloured cells in an upright grid facing the negative y side."""
    width = len(rows[0])
    for row, marks in enumerate(rows):
        run_start = 0
        for column in range(1, width + 1):
            if column < width and marks[column] == marks[run_start]:
                continue
            fill = colours.get(marks[run_start])
            if fill:
                length = column - run_start
                centre = x + (run_start + length / 2 - width / 2) * cell
                altitude = z + (len(rows) - row - 1) * cell
                box(centre, y, altitude, length * cell, depth, cell, fill)
            run_start = column


def _laptop(box, accent):
    box(0, -.12, .02, 1.90, 1.40, .12, DARK)
    box(0, -.12, .14, 1.82, 1.32, .04, STEEL)
    box(0, .48, .16, 1.80, .15, 1.12, INK)
    box(0, .392, .25, 1.58, .040, .88, TEAL)
    box(0, .366, .29, 1.47, .026, .76, DARK)
    box(-.27, .343, .81, .71, .022, .09, accent)
    for altitude, width in ((.65, 1.02), (.53, .84), (.41, .52)):
        box(-.61 + width / 2, .342, altitude, width, .023, .045, SILVER)
    for row in range(3):
        for column in range(7):
            box(-.66 + column * .22, -.31 + row * .18, .18, .162, .115, .025, INK)
    box(0, -.60, .18, .52, .20, .030, SILVER)
    box(.94, -.26, .076, .027, .27, .047, INK)


def _board(box, accent):
    for x in (-.76, .76):
        box(x, .12, 0, .21, .74, .12, DARK)
        box(x, .17, .10, .13, .18, 1.22, STEEL)
    box(0, .14, .78, 2.18, .20, 1.23, DARK)
    box(0, .025, .86, 2.01, .067, 1.06, WHITE)
    box(0, -.08, .77, 2.10, .23, .10, SILVER)
    box(-.45, -.062, 1.70, .74, .030, .105, accent)
    box(-.57, -.064, 1.51, .46, .032, .046, STEEL)
    box(-.54, -.064, 1.35, .53, .032, .046, STEEL)
    for x, h, c in ((.16, .23, MINT), (.39, .36, TEAL), (.63, .50, accent)):
        box(x, -.063, 1.02, .13, .03, h, c)
    box(.74, -.17, .87, .26, .08, .07, RED)


def _paper(box, accent):
    box(0, .03, .02, 1.47, .68, .12, PALE)
    box(-.01, -.11, .14, 1.32, .18, 1.16, SILVER)
    box(-.03, -.215, .21, 1.18, .060, 1.01, WHITE)
    box(-.14, -.216, 1.22, .94, .060, .21, WHITE)
    box(.45, -.217, 1.22, .23, .064, .21, PALE)
    box(.47, -.256, 1.15, .19, .035, .076, accent)
    box(-.26, -.254, 1.00, .50, .030, .10, accent)
    for z, w in ((.84, .87), (.69, .91), (.54, .66), (.40, .76)):
        box(-.53 + w / 2, -.254, z, w, .031, .049, STEEL)


def _chart(box, accent):
    box(0, .05, 0, 1.94, .72, .15, DARK)
    box(0, .12, .13, 1.79, .18, 1.50, INK)
    box(0, .016, .23, 1.60, .051, 1.30, DARK)
    box(-.66, -.022, .34, .050, .030, .99, SILVER)
    box(-.007, -.022, .34, 1.35, .030, .057, SILVER)
    for x, h, colour in ((-.44, .26, MINT), (-.10, .49, TEAL), (.24, .64, ORANGE), (.57, .87, accent)):
        box(x, -.049, .40, .18, .074, h, colour)
    box(.48, -.024, 1.402, .43, .034, .049, SILVER)


def _calendar(box, accent):
    box(0, .06, .01, 1.73, .68, .13, DARK)
    box(0, .31, .13, 1.46, .18, .72, STEEL)
    box(0, -.02, .13, 1.59, .20, 1.25, WHITE)
    box(0, -.144, 1.00, 1.59, .077, .35, RED)
    for x in (-.47, .47):
        box(x, -.045, 1.23, .13, .38, .27, DARK)
        box(x, -.254, 1.26, .13, .071, .14, SILVER)
    for row in range(3):
        for column in range(4):
            marked = row == 1 and column == 2
            colour = ORANGE if marked else PALE
            x = -.51 + column * .34
            z = .23 + (.23 * row)
            box(x, -.134, z, .222, .047, .167, colour)
            box(x, -.163, z + .059, .082, .025, .047, INK if marked else STEEL)
    box(-.21, -.191, 1.128, .61, .034, .061, accent)


def _clipboard(box, accent):
    box(0, .04, 0, 1.46, .62, .12, WOOD)
    box(0, .06, .11, 1.49, .22, 1.62, LIGHTWOOD)
    box(0, -.075, .20, 1.21, .082, 1.38, WHITE)
    box(0, -.133, 1.49, .65, .16, .19, STEEL)
    box(0, -.181, 1.63, .31, .102, .15, SILVER)
    for row in range(3):
        z = .47 + row * .31
        box(-.38, -.129, z, .20, .04, .20, PALE)
        box(.19, -.13, z + .083, .62, .041, .060, STEEL)
        if row:
            box(-.38, -.157, z + .036, .097, .027, .114, accent if row == 2 else TEAL)


def _microscope(box, accent):
    box(0, -.09, .02, 1.67, 1.12, .19, DARK)
    box(.06, -.09, .21, 1.47, .95, .08, SILVER)
    box(.53, .11, .27, .29, .53, 1.22, STEEL)
    box(.36, .10, 1.38, .64, .47, .23, STEEL)
    box(.10, .04, 1.52, .36, .38, .40, WHITE)
    box(.10, .04, 1.83, .49, .44, .13, INK)
    box(.10, .04, 1.28, .26, .30, .30, WHITE)
    box(.10, .04, 1.18, .25, .26, .13, INK)
    box(.10, .04, 1.10, .17, .17, .11, accent)
    box(-.01, -.02, .82, .87, .65, .12, INK)
    box(-.01, -.057, .94, .40, .32, .035, MINT)
    box(.53, -.197, 1.03, .29, .16, .30, DARK)
    box(.53, -.290, 1.10, .18, .052, .16, accent)
    box(-.015, -.045, .39, .27, .27, .16, WHITE)
    box(-.015, -.045, .54, .14, .14, .06, GOLD)


def _medicine(box, accent):
    box(-.26, .09, 0, .77, .70, .14, DARK)
    box(-.26, .09, .14, .79, .72, .94, PALE)
    box(-.26, .09, 1.08, .63, .61, .16, SILVER)
    box(-.26, .09, 1.24, .80, .75, .23, accent)
    for x in (-.51, -.34, -.17, 0):
        box(x, -.299, 1.26, .064, .049, .16, WHITE)
    box(-.26, -.292, .36, .70, .061, .55, WHITE)
    box(-.26, -.331, .45, .45, .038, .095, RED)
    box(-.26, -.331, .342, .11, .041, .31, RED)
    box(.33, -.31, .013, .43, .28, .16, ORANGE)
    box(.53, -.31, .013, .33, .28, .16, WHITE)
    box(.40, .143, .013, .31, .28, .15, TEAL)
    box(.40, .31, .013, .31, .20, .15, WHITE)


def _lungs(box, accent):
    box(0, .11, 0, 1.61, .51, .12, DARK)
    box(0, .12, .12, .27, .31, .27, STEEL)
    for sign in (-1, 1):
        colour = PINK if sign < 0 else RED
        box(sign * .46, .03, .32, .64, .37, .39, colour)
        box(sign * .48, .03, .71, .76, .37, .42, colour)
        box(sign * .48, .03, 1.13, .62, .36, .28, colour)
        box(sign * .43, .03, 1.41, .42, .35, .22, colour)
        box(sign * .26, -.178, 1.05, .29, .075, .15, WHITE)
        box(sign * .41, -.185, .84, .133, .082, .22, WHITE)
        box(sign * .61, -.178, .64, .19, .070, .11, accent)
    box(0, -.18, 1.16, .15, .17, .66, WHITE)
    for z in (1.30, 1.46, 1.62):
        box(0, -.279, z, .134, .037, .044, SILVER)


def _first_aid(box, accent):
    box(0, 0, .015, 1.82, .74, .18, DARK)
    box(0, 0, .19, 1.79, .72, .86, WHITE)
    box(0, 0, 1.05, 1.68, .68, .12, PALE)
    box(0, -.388, .54, .56, .082, .18, RED)
    box(0, -.388, .34, .19, .082, .59, RED)
    for x in (-.33, .33):
        box(x, .013, 1.15, .13, .25, .25, DARK)
    box(0, .013, 1.35, .79, .25, .12, DARK)
    box(.62, -.372, .99, .18, .065, .079, accent)
    box(-.62, -.372, .99, .18, .065, .079, accent)


def _gavel(box, accent):
    box(-.49, .10, .02, 1.00, .84, .16, WOOD)
    box(-.49, .10, .18, .86, .73, .12, LIGHTWOOD)
    box(-.49, .08, .30, .72, .63, .13, WOOD)
    box(-.48, .0, .43, .72, .45, .42, LIGHTWOOD)
    for x in (-.80, -.16):
        box(x, .0, .41, .15, .56, .47, WOOD)
    box(-.48, .0, .43, .17, .494, .43, GOLD)
    for x, z in ((-.11, .59), (.14, .51), (.38, .43), (.63, .34)):
        box(x, -.008, z, .31, .19, .20, WOOD)
    box(.79, -.008, .31, .19, .27, .24, accent)


def _scales(box, accent):
    box(0, .055, .02, .87, .62, .14, DARK)
    box(0, .055, .16, .68, .48, .11, GOLD)
    box(0, .050, .27, .14, .14, 1.29, STEEL)
    box(0, .050, 1.46, 1.91, .13, .13, GOLD)
    box(0, .032, 1.56, .23, .22, .19, GOLD)
    box(0, -.097, 1.43, .27, .10, .27, accent)
    for x in (-.82, .82):
        box(x, .026, 1.11, .076, .092, .36, SILVER)
        box(x, .026, 1.065, .58, .08, .071, SILVER)
        for delta in (-.26, .26):
            box(x + delta, .025, .65, .057, .078, .453, STEEL)
        box(x, .04, .49, .65, .56, .13, GOLD)
        box(x, .04, .61, .73, .63, .075, LIGHTWOOD)


def _money(box, accent):
    for x, y, count in ((-.40, .21, 4), (.14, -.27, 2)):
        for layer in range(count):
            z = .018 + .137 * layer
            green = GREEN if layer % 2 else "#9FCC96"
            box(x, y, z, 1.27, .62, .139, green)
            box(x, y - .323, z + .040, 1.19, .028, .035, TEAL)
        box(x - .035, y, count * .137 + .011, .31, .66, .055, WHITE)
        box(x - .035, y - .327, .013, .30, .046, count * .137, PALE)
        box(x - .035, y - .358, count * .137 - .11, .15, .019, .058, accent)
    for x, y, count in ((.57, .31, 4), (.84, -.03, 2)):
        for layer in range(count):
            z = .022 + .090 * layer
            box(x, y, z, .264, .323, .090, GOLD)
            box(x, y, z + .009, .331, .249, .059, ORANGE)


def _ballot(box, accent):
    box(0, .06, .02, 1.64, 1.13, .17, DARK)
    box(0, .06, .18, 1.56, 1.09, .91, TEAL)
    box(0, .06, 1.08, 1.70, 1.22, .14, PALE)
    box(0, -.03, 1.22, 1.03, .158, .037, INK)
    box(-.03, -.03, 1.22, .75, .079, .67, WHITE)
    box(-.14, -.083, 1.72, .28, .036, .051, RED)
    box(.001, -.083, 1.57, .53, .037, .040, STEEL)
    box(0, -.510, .49, .84, .089, .31, accent)
    box(0, -.563, .616, .49, .027, .056, WHITE)


def _gear(box, accent):
    box(0, .06, .013, 1.48, .57, .12, DARK)
    box(0, .06, .13, .37, .28, .21, STEEL)
    rows = (
        "...###...",
        ".#.###.#.",
        ".#######.",
        "####.####",
        "###...###",
        "####.####",
        ".#######.",
        ".#.###.#.",
        "...###...",
    )
    _pixels(box, rows, {"#": STEEL}, y=.07, z=.28, cell=.171, depth=.28)
    for x, z in ((0, .51), (-.53, .94), (.53, .94), (0, 1.43)):
        box(x, -.09, z, .159, .052, .142, accent)


def _tools(box, accent):
    box(0, .10, .00, 1.61, .68, .125, DARK)
    wrench = (
        "##.##",
        "##.##",
        "#####",
        ".###.",
        "..#..",
        "..#..",
        "..#..",
        "..#..",
        ".###.",
    )
    _pixels(box, wrench, {"#": SILVER}, x=-.40, y=0, z=.14, depth=.20, cell=.144)
    box(.49, .01, .14, .36, .32, .52, accent)
    box(.49, .01, .59, .41, .36, .105, ORANGE)
    box(.49, .01, .685, .106, .108, .61, STEEL)
    box(.49, .01, 1.28, .167, .096, .21, SILVER)
    for x in (.38, .49, .60):
        box(x, -.169, .23, .034, .038, .34, DARK)


def _toolbox(box, accent):
    box(0, .015, .014, 1.88, .95, .19, DARK)
    box(0, .015, .19, 1.82, .92, .58, RED)
    box(0, .015, .75, 1.89, .98, .14, ORANGE)
    box(0, -.489, .77, .44, .076, .21, GOLD)
    for x in (-.35, .35):
        box(x, .055, .89, .158, .29, .27, INK)
        box(x * 2.24, -.475, .29, .13, .077, .27, accent)
    box(0, .055, 1.13, .85, .28, .122, DARK)


def _hardhat(box, accent):
    box(0, -.14, .012, 1.76, 1.27, .12, ORANGE)
    box(0, -.25, .13, 1.67, 1.31, .12, GOLD)
    box(0, .04, .24, 1.53, 1.00, .31, GOLD)
    box(0, .08, .55, 1.26, .83, .28, GOLD)
    box(0, .09, .83, .80, .63, .19, GOLD)
    box(0, .06, 1.02, .23, .66, .08, ORANGE)
    box(0, -.489, .46, .47, .063, .116, accent)
    box(.781, .20, .35, .062, .39, .105, ORANGE)


def _robot(box, accent):
    for x in (-.38, .38):
        box(x, -.11, .014, .44, .61, .15, INK)
        box(x, .012, .16, .27, .30, .35, SILVER)
        box(x, -.164, .31, .22, .045, .107, TEAL)
    box(0, .025, .49, 1.03, .62, .57, STEEL)
    box(0, -.312, .59, .72, .074, .32, DARK)
    box(-.19, -.367, .695, .20, .046, .093, accent)
    box(.195, -.366, .69, .118, .047, .116, ORANGE)
    for side in (-1, 1):
        box(side * .67, .06, .82, .27, .30, .23, DARK)
        box(side * .73, .015, .53, .26, .34, .32, SILVER)
        box(side * .78, -.006, .415, .22, .27, .136, TEAL)
    box(0, .055, 1.05, .23, .24, .16, INK)
    box(0, .035, 1.19, .85, .62, .56, SILVER)
    box(0, -.303, 1.30, .71, .078, .31, INK)
    for x in (-.21, .21):
        box(x, -.358, 1.44, .141, .052, .123, MINT)
    box(.24, .07, 1.75, .086, .10, .165, DARK)
    box(.24, .07, 1.90, .162, .16, .10, RED)


def _camera(box, accent):
    box(.025, .10, .015, 1.85, .77, .18, INK)
    box(.025, .10, .18, 1.80, .75, .72, DARK)
    box(.025, .10, .89, 1.75, .71, .105, SILVER)
    box(.49, .098, .97, .29, .31, .099, RED)
    box(-.38, .069, .97, .42, .41, .18, STEEL)
    box(.006, -.30, .27, .89, .23, .60, SILVER)
    box(.006, -.445, .235, .72, .22, .70, INK)
    box(.006, -.582, .323, .53, .087, .524, DARK)
    box(.006, -.631, .389, .39, .043, .38, TEAL)
    box(-.079, -.664, .629, .111, .029, .096, MINT)
    box(.66, -.298, .691, .26, .049, .122, accent)


def _microphone(box, accent):
    box(0, .04, .011, 1.39, .92, .15, INK)
    box(0, .05, .16, .37, .36, .14, SILVER)
    box(0, .06, .28, .16, .16, .86, DARK)
    box(0, .056, 1.06, .28, .28, .35, INK)
    box(0, .056, 1.29, .41, .37, .43, STEEL)
    box(0, .056, 1.72, .29, .27, .13, SILVER)
    box(0, -.161, 1.314, .45, .070, .082, accent)
    for z in (1.436, 1.54, 1.64):
        box(0, -.152, z, .29, .043, .032, DARK)
    box(.45, -.23, .01, .56, .08, .054, DARK)
    box(.24, -.114, .015, .08, .24, .055, DARK)


def _speaker(box, accent):
    box(0, .04, .013, 1.18, .76, 1.72, INK)
    box(0, -.368, .14, 1.03, .088, 1.46, DARK)
    for z, scale in ((.352, .71), (1.145, .37)):
        box(0, -.418, z, scale, .086, scale, STEEL)
        box(0, -.466, z + scale * .113, scale * .77, .053, scale * .77, INK)
        box(0, -.50, z + scale * .276, scale * .45, .046, scale * .45, DARK)
        box(0, -.534, z + scale * .345, scale * .30, .035, scale * .30, accent)
    box(-.31, -.423, .232, .096, .038, .055, TEAL)


def _trophy(box, accent):
    box(0, .047, .013, 1.47, .89, .18, INK)
    box(0, .047, .19, 1.23, .67, .13, DARK)
    box(0, -.308, .198, .53, .084, .12, GOLD)
    box(0, .052, .32, .67, .52, .13, ORANGE)
    box(0, .060, .44, .30, .31, .33, GOLD)
    box(0, .055, .76, .64, .57, .24, ORANGE)
    box(0, .05, 1.00, .92, .74, .64, GOLD)
    box(0, .050, 1.64, 1.06, .83, .09, LIGHTWOOD)
    box(0, .027, 1.729, .76, .55, .021, WOOD)
    box(0, -.359, 1.23, .24, .051, .22, WHITE)
    for side in (-1, 1):
        box(side * .63, .055, 1.45, .35, .23, .118, GOLD)
        box(side * .795, .055, 1.18, .145, .22, .37, GOLD)
        box(side * .64, .055, 1.09, .41, .21, .131, ORANGE)


def _present(box, accent):
    box(0, .032, .014, 1.53, 1.16, 1.08, accent)
    box(0, .032, 1.078, 1.70, 1.32, .169, GOLD)
    box(0, -.579, .016, .31, .077, 1.092, RED)
    box(.760, .033, .016, .072, .25, 1.08, RED)
    box(0, .025, 1.244, .32, 1.28, .048, RED)
    box(0, .032, 1.244, 1.66, .25, .049, RED)
    box(0, .034, 1.295, .26, .29, .20, RED)
    for side in (-1, 1):
        box(side * .310, .03, 1.30, .44, .232, .088, PINK)
        box(side * .310, .03, 1.57, .41, .21, .091, PINK)
        box(side * .484, .03, 1.39, .090, .20, .21, RED)
        box(side * .138, .03, 1.38, .096, .21, .211, RED)


def _heart(box, accent):
    box(0, .109, .011, 1.24, .52, .12, DARK)
    box(0, .109, .13, .24, .25, .23, STEEL)
    rows = (
        ".pp...rr.",
        "pppp.rrrr",
        "pppprrrrr",
        ".pprrrrr.",
        "..prrrr..",
        "...rrr...",
        "....r....",
    )
    _pixels(box, rows, {"p": PINK, "r": RED}, y=.01, z=.26, cell=.215, depth=.31)
    box(-.487, -.168, 1.19, .14, .071, .11, WHITE)
    box(-.284, -.168, 1.30, .13, .071, .11, accent)


def _question(box, accent):
    box(0, .085, .008, 1.56, .63, .14, DARK)
    box(0, .12, .14, 1.52, .23, 1.57, INK)
    box(0, -.024, .217, 1.35, .068, 1.412, accent)
    rows = (
        "..#####..",
        ".#######.",
        ".##...##.",
        "......##.",
        "....###..",
        "...###...",
        "...##....",
        ".........",
        "...##....",
    )
    _pixels(box, rows, {"#": WHITE}, y=-.073, z=.335, cell=.129, depth=.047)


def _arrows(box, accent):
    box(0, .046, .01, 1.18, .65, .15, INK)
    box(0, .058, .16, .14, .18, 1.70, STEEL)
    rows = (
        "......#..",
        "......##.",
        "#########",
        "......##.",
        "......#..",
    )
    _pixels(box, rows, {"#": TEAL}, x=.14, y=-.041, z=1.25, cell=.174, depth=.296)
    _pixels(box, tuple(row[::-1] for row in rows), {"#": accent},
            x=-.15, y=-.081, z=.47, cell=.154, depth=.274)


def _stop(box, accent):
    box(0, .057, .012, .88, .63, .15, INK)
    box(0, .061, .16, .13, .17, .78, STEEL)
    rows = (
        "..wwwww..",
        ".wrrrrrw.",
        "wrrrrrrrw",
        "wrrrrrrrw",
        "wrrrrrrrw",
        "wrrrrrrrw",
        "wrrrrrrrw",
        ".wrrrrrw.",
        "..wwwww..",
    )
    _pixels(box, rows, {"w": WHITE, "r": RED}, y=.041, z=.65, cell=.151, depth=.22)
    palm = (
        ".#.##..",
        ".#.###.",
        ".#.###.",
        "######.",
        ".#####.",
        "..####.",
        "..####.",
    )
    _pixels(box, palm, {"#": WHITE}, x=.028, y=-.086, z=.99, cell=.101, depth=.051)


def _shield(box, accent):
    box(0, .102, .008, 1.18, .60, .13, INK)
    box(0, .102, .13, .25, .34, .32, DARK)
    rows = (
        "#########",
        "#+++++++#",
        "#+++++++#",
        "#+++++++#",
        ".#+++++#.",
        ".#+++++#.",
        "..#+++#..",
        "...#+#...",
        "....#....",
    )
    _pixels(box, rows, {"#": DARK, "+": TEAL}, y=.049, z=.39, cell=.18, depth=.258)
    check = (
        ".....#",
        "....##",
        "#..##.",
        "####..",
        ".##...",
    )
    _pixels(box, check, {"#": WHITE}, x=.037, y=-.102, z=.98, cell=.122, depth=.061)
    box(0, -.098, 1.80, .76, .057, .07, accent)


def _flag(box, accent):
    box(-.55, .094, .012, .77, .65, .15, INK)
    box(-.55, .10, .16, .14, .14, 1.85, DARK)
    box(-.55, .10, 1.99, .23, .23, .16, GOLD)
    box(-.309, .047, 1.23, .41, .166, .69, accent)
    box(.087, .065, 1.14, .41, .17, .70, accent)
    box(.481, .091, 1.06, .41, .17, .71, accent)
    box(.79, .112, 1.18, .249, .16, .52, accent)
    for x, y, z, width in ((-.31, -.052, 1.493, .41), (.087, -.032, 1.408, .41),
                           (.481, -.008, 1.329, .41), (.79, .017, 1.39, .249)):
        box(x, y, z, width, .056, .132, WHITE)


def _stack(box, accent):
    books = (
        (-.03, .047, 0, 1.78, 1.04, DARK),
        (.06, .009, .239, 1.59, .98, RED),
        (-.15, .085, .478, 1.60, .91, TEAL),
        (.11, .083, .717, 1.37, .83, accent),
        (.11, .091, .956, 1.19, .71, PURPLE),
    )
    for x, y, z, width, depth, colour in books:
        box(x, y, z + .013, width, depth, .22, colour)
        box(x + .018, y - depth / 2 - .012, z + .053, width - .122, .047, .133, WHITE)
        box(x + width / 2 + .013, y, z + .053, .048, depth - .082, .132, PALE)
        box(x + .28, y - depth / 2 - .037, z + .107, .13, .029, .028, STEEL)


def _barrier(box, accent):
    for x in (-.66, .66):
        box(x, .125, .01, .47, .98, .139, DARK)
        box(x, .061, .14, .22, .28, 1.19, GOLD)
        box(x, -.096, 1.133, .19, .078, .155, accent)
    box(0, -.029, .73, 1.98, .240, .39, WHITE)
    for x in (-.67, -.10, .47):
        box(x + .115, -.165, .75, .26, .054, .12, RED)
        box(x + .045, -.165, .856, .26, .054, .12, RED)
        box(x - .025, -.165, .965, .26, .054, .12, RED)
    box(0, -.033, .31, 1.51, .137, .11, ORANGE)


def _headphones(box, accent):
    box(0, .084, .006, 1.52, .74, .14, DARK)
    box(0, .184, .146, .18, .19, 1.38, STEEL)
    band = (
        "..#####..",
        ".#######.",
        "##.....##",
        "##.....##",
        "#.......#",
        "#.......#",
        "#.......#",
    )
    _pixels(box, band, {"#": INK}, y=.037, z=.60, cell=.187, depth=.265)
    for side in (-1, 1):
        box(side * .68, .046, .47, .41, .47, .53, DARK)
        box(side * .72, -.211, .52, .31, .086, .42, accent)
        box(side * .505, .058, .512, .18, .39, .41, INK)
    box(0, -.111, 1.71, .76, .054, .074, SILVER)


def _briefcase(box, accent):
    box(0, .053, .011, 1.80, .78, .23, DARK)
    box(0, .053, .232, 1.78, .76, .70, WOOD)
    box(0, .053, .93, 1.69, .72, .12, LIGHTWOOD)
    box(0, -.349, .66, 1.70, .056, .087, LIGHTWOOD)
    for x in (-.31, .31):
        box(x, .043, 1.046, .14, .23, .22, INK)
        box(x * 1.59, -.364, .55, .14, .062, .27, GOLD)
    box(0, .043, 1.246, .75, .23, .12, DARK)
    box(0, -.372, .55, .29, .071, .225, accent)


def _lightbulb(box, accent):
    box(0, .08, .012, 1.15, .67, .14, DARK)
    box(0, .08, .15, .37, .37, .30, SILVER)
    for z in (.22, .33, .44, .55):
        box(0, .08, z, .45, .46, .052, STEEL)
    box(0, .075, .58, .52, .48, .25, ORANGE)
    box(0, .073, .83, .79, .65, .27, GOLD)
    box(0, .076, 1.10, .93, .68, .31, GOLD)
    box(0, .079, 1.41, .72, .62, .22, GOLD)
    box(0, .078, 1.63, .43, .46, .095, WHITE)
    box(-.24, -.287, 1.114, .111, .065, .218, WHITE)
    box(-.19, -.262, .981, .11, .054, .113, WHITE)
    box(.66, .053, 1.408, .18, .115, .12, accent)
    box(-.66, .053, 1.408, .18, .115, .12, accent)


def _envelope(box, accent):
    box(0, .083, .013, 1.70, .57, .12, DARK)
    box(0, .087, .13, 1.72, .22, 1.13, PALE)
    box(0, -.048, .20, 1.56, .080, .95, WHITE)
    fold = (
        "#.......#",
        ".#.....#.",
        "..#...#..",
        "...#.#...",
        "....#....",
    )
    _pixels(box, fold, {"#": STEEL}, y=-.108, z=.50, cell=.159, depth=.053)
    box(0, -.150, .50, .24, .06, .22, accent)


def _lock(box, accent):
    box(0, .065, .015, 1.35, .67, .13, INK)
    box(0, .067, .149, 1.13, .61, .735, GOLD)
    box(0, .066, .877, 1.06, .58, .11, ORANGE)
    for x in (-.33, .33):
        box(x, .062, .966, .16, .25, .58, STEEL)
    box(0, .062, 1.49, .76, .27, .17, SILVER)
    box(0, -.258, .413, .215, .066, .238, INK)
    box(0, -.259, .294, .11, .066, .16, INK)
    box(.34, -.258, .733, .256, .053, .068, accent)


ASSETS = {
    "laptop": _laptop, "board": _board, "paper": _paper, "chart": _chart,
    "calendar": _calendar, "clipboard": _clipboard, "microscope": _microscope,
    "medicine": _medicine, "lungs": _lungs, "first_aid": _first_aid,
    "gavel": _gavel, "scales": _scales, "money": _money, "ballot": _ballot,
    "gear": _gear, "tools": _tools, "toolbox": _toolbox, "hardhat": _hardhat,
    "robot": _robot, "camera": _camera, "microphone": _microphone,
    "speaker": _speaker, "trophy": _trophy, "present": _present, "heart": _heart,
    "question": _question, "arrows": _arrows, "stop": _stop, "shield": _shield,
    "flag": _flag, "stack": _stack, "barrier": _barrier, "headphones": _headphones,
    "briefcase": _briefcase, "lightbulb": _lightbulb, "envelope": _envelope,
    "lock": _lock,
}


def draw(box, name, accent):
    """Draw a prop at the origin through the caller's box function."""
    artist = ASSETS.get(name)
    if artist is None:
        return False
    artist(box, accent or TEAL)
    return True
