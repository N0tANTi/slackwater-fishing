import math
from geometry import PaintedMesh, TAU, rng


def hull():
    m = PaintedMesh()
    stations = [
        (-1.74, 0.40, 0.08),
        (-1.55, 0.51, 0.035),
        (-1.2, 0.60, 0),
        (-0.65, 0.68, -0.013),
        (0, 0.70, -0.018),
        (0.55, 0.65, -0.002),
        (1.05, 0.51, 0.045),
        (1.45, 0.32, 0.13),
        (1.76, 0.10, 0.22),
        (1.83, 0.014, 0.27),
    ]
    # Crisp vermilion-red hull with bright cream-white stripe along the waterline & gunwale
    colors = ["152e3a", "254455", "335967", "ede4c8", "813c34", "994438"]
    levels = [
        (-0.24, 0.43),
        (-0.08, 0.68),
        (0.055, 0.82),
        (0.16, 0.90),
        (0.245, 0.95),
        (0.305, 0.98),
        (0.37, 1.0),
    ]

    # Solid closed keel & bilge floor backing + sculpted central mahogany keel beam (looks super crisp even if boat capsizes upside-down!)
    for (x, w, r), (nx, nw, nr) in zip(stations, stations[1:]):
        y0, ny0 = -0.24 + r, -0.24 + nr
        bw, nbw = w * 0.45, nw * 0.45
        m.face([(x, y0, -bw), (nx, ny0, -nbw), (nx, ny0, nbw), (x, y0, bw)], "284652", 1.0, "wood")
        m.face([(x, 0.045, -w * 0.83), (x, 0.045, w * 0.83), (nx, 0.045, nw * 0.83), (nx, 0.045, -nw * 0.83)], "744e32", 1.0, "wood")
        # Raised central wooden keel spine + cream bottom strake trim along the upturned underside
        m.tube((x, y0 - 0.028, 0), (nx, ny0 - 0.028, 0), 0.036, 0.034, "522018", 7, "wood")
        for sgn in (-1, 1):
            m.tube((x, y0 + 0.004, sgn * bw * 0.88), (nx, ny0 + 0.004, sgn * nbw * 0.88), 0.016, 0.016, "f2ead6", 6, "wood")

    for sign in (-1, 1):
        for (x, w, r), (nx, nw, nr) in zip(stations, stations[1:]):
            for j, ((height, width), (nh, nwidth)) in enumerate(zip(levels, levels[1:])):
                m.face(
                    [
                        (x, height + r, sign * w * width),
                        (nx, height + nr, sign * nw * width),
                        (nx, nh + nr, sign * nw * nwidth),
                        (x, nh + r, sign * w * nwidth),
                    ],
                    colors[j],
                    1.0,
                    "wood",
                )
            # Warm honey-oak interior planking
            m.face(
                [
                    (x, 0.37 + r, sign * w),
                    (nx, 0.37 + nr, sign * nw),
                    (nx, 0.12 + nr, sign * (nw - 0.065)),
                    (x, 0.12 + r, sign * (w - 0.065)),
                ],
                "c99357",
                1.0,
                "wood",
            )
            # Bold vermilion gunwale rail + crisp cream trim strip
            m.tube((x, 0.38 + r, sign * w), (nx, 0.38 + nr, sign * nw), 0.040, 0.040, "983f32", 9, "wood")
            m.tube(
                (x, 0.215 + r, sign * w * 0.948),
                (nx, 0.215 + nr, sign * nw * 0.948),
                0.015,
                0.015,
                "f6efe0",
                6,
                "wood",
            )
            if abs(x) < 1.5:
                m.tube(
                    (x, 0.03 + r, sign * w * 0.65),
                    (x, 0.345 + r, sign * (w - 0.04)),
                    0.030,
                    0.024,
                    "825335",
                    5,
                    "wood",
                )
        for x, w, r in stations[1:-1]:
            m.ball((x, 0.315 + r, sign * (w - 0.02)), (0.017, 0.015, 0.014), "dfb05c", 6, 3, mat="metal")

    # Stern transom (vermilion red + cream top band)
    m.box((-1.72, 0.14, 0), (0.08, 0.46, 0.76), "395d67", "wood")
    m.box((-1.74, 0.415, 0), (0.10, 0.075, 0.83), "994438", "wood")
    m.box((-1.765, 0.215, 0), (0.02, 0.065, 0.77), "f4ecdc", "wood")

    # Warm honey-oak floorboards
    for a, b in zip(stations, stations[1:]):
        x, w, r = a
        nx, nw, nr = b
        for j in range(7):
            one = -1 + j * 2 / 7 + 0.011
            two = -1 + (j + 1) * 2 / 7 - 0.011
            m.face(
                [
                    (x, 0.078, w * 0.83 * one),
                    (x, 0.078, w * 0.83 * two),
                    (nx, 0.078, nw * 0.83 * two),
                    (nx, 0.078, nw * 0.83 * one),
                ],
                ["ca9456", "b87e47", "d2a169", "ad7646", "c79156", "cc9a60", "b8814d"][j],
                1.0,
                "wood",
            )

    # Narrow fishtail joints and dark iron nail heads seat the floorboards into their ribs.
    for x in (-1.33, -0.55, 0.25, 0.93):
        for z in (-0.24, -0.08, 0.08, 0.24):
            m.ball((x, 0.083, z),(0.009,0.004,0.009),"4d4437",6,3,mat="metal")
    # Thwart benches + brass fasteners
    for x, w in [(-1.23, 0.96), (-0.30, 1.19), (0.84, 0.93)]:
        for j in range(2):
            m.box((x + j * 0.137, 0.28, 0), (0.132, 0.083, w), "d6aa6b" if j else "c9955c", "wood")
        for z in (-w * 0.41, w * 0.41):
            m.ball((x + 0.066, 0.326, z), (0.014, 0.008, 0.014), "c9a054", 6, 3, mat="metal")

    # Brass oarlocks placed forward beside the rower's knees so both hands & oars stay clearly visible
    for sign in (-1, 1):
        m.tube((0.04, 0.35, sign * 0.67), (0.04, 0.44, sign * 0.67), 0.021, 0.017, "b89654", 7, "metal")
        m.path(
            [(0.01, 0.45, sign * 0.67), (0.04, 0.42, sign * 0.67), (0.08, 0.46, sign * 0.67)],
            0.012,
            "dab76c",
            6,
            "metal",
        )

    # Coiled cream hemp painter rope at bow + woven olive tackle basket
    for k in range(5):
        r = 0.068 + 0.017 * k
        m.path(
            [
                (1.19 + r * math.cos(i * TAU / 22), 0.16 + k * 0.005, r * 1.22 * math.sin(i * TAU / 22))
                for i in range(23)
            ],
            0.014,
            "e5cea0",
            5,
            "matte",
        )
    m.box((-0.87, 0.205, -0.22), (0.34, 0.24, 0.30), "5f6b47", "matte")
    m.box((-0.87, 0.345, -0.22), (0.37, 0.045, 0.33), "bd965d", "wood")
    m.box((-0.70, 0.315, -0.22), (0.025, 0.055, 0.055), "dfb760", "metal")

    # Iconic curved wrought-iron shepherd's-hook bow lantern post + golden glass oil lamp
    m.path(
        [
            (1.61, 0.42, 0),
            (1.62, 0.72, 0),
            (1.60, 0.86, 0),
            (1.54, 0.90, 0),
            (1.48, 0.84, 0),
        ],
        0.019,
        "2d2926",
        8,
        "metal",
    )
    m.tube((1.48, 0.63, 0), (1.48, 0.77, 0), 0.052, 0.046, "ffd168", 12, "glass")
    m.tube((1.48, 0.60, 0), (1.48, 0.635, 0), 0.068, 0.058, "4a3a28", 10, "metal")
    m.tube((1.48, 0.77, 0), (1.48, 0.815, 0), 0.070, 0.032, "4a3a28", 10, "metal")
    for k in range(4):
        ang = k * TAU / 4 + math.pi / 4
        gx = 1.48 + 0.058 * math.cos(ang)
        gz = 0.058 * math.sin(ang)
        m.tube((gx, 0.625, gz), (gx, 0.775, gz), 0.0055, 0.0055, "4a3a28", 5, "metal")

    # A bound wool blanket on the stern thwart, vacuum flask and thin snow ridges.
    m.tube((-1.17, 0.40, -0.32), (-1.17, 0.40, 0.32), 0.10, 0.10, "983f3b", 18, "wool")
    for z in (-0.23, 0.23):
        m.tube((-1.17, 0.40, z - 0.021), (-1.17, 0.40, z + 0.021), 0.105, 0.105, "d6c49a", 12)
    m.tube((-0.81, 0.095, 0.34), (-0.81, 0.36, 0.34), 0.055, 0.055, "386769", 12, "metal")
    m.tube((-0.81, 0.36, 0.34), (-0.81, 0.41, 0.34), 0.051, 0.051, "d1c7a7", 12, "metal")
    for x, w, r in stations[1:4]:
        m.ball((x, 0.407 + r, -w), (0.16, 0.025, 0.045), "dce8ed", 9, 4)
    m.save("skiff")


def fisher(pose):
    m = PaintedMesh()
    skin = "dba070"
    shirt = "274f5e"
    pants = "323e4b"

    # Lined field boots, padded trousers and a quilted winter parka.
    for side in (-1, 1):
        z = 0.13 * side
        m.tube((-0.20, 0.42, z), (0.13, 0.41, z * 1.35), 0.118, 0.106, pants, 10)
        m.tube((0.12, 0.41, z * 1.35), (0.21, 0.17, z * 1.48), 0.106, 0.080, pants, 10)
        m.tube((0.18, 0.22, z * 1.48), (0.18, 0.30, z * 1.48), 0.096, 0.104, "b3a388", 12)
        m.ball((0.265, 0.16, z * 1.48), (0.151, 0.088, 0.096), "54453c", 12, 6)
        m.ball((0.27, 0.108, z * 1.48), (0.15, 0.034, 0.099), "2d3940", 12, 5)
    for h, width, color in [(0.45, 0.245, "315866"), (0.55, 0.256, "365e69"),
                            (0.66, 0.25, "39636e"), (0.75, 0.235, shirt)]:
        m.ball((-0.18, h, 0), (width, 0.123, width * 0.97), color, 24, 11, mat="wool")
    m.tube((-0.15, 0.47, 0.236), (-0.15, 0.77, 0.22), 0.014, 0.013, "c9ac77", 6)
    for h in (0.55, 0.65, 0.74):
        m.box((-0.15, h, 0.24), (0.064, 0.016, 0.015), "e1c39b")
    m.ball((-0.19, 0.80, -0.09), (0.225, 0.107, 0.169), "ccbb9b", 14, 7, mat="fur")
    for idx in range(14):
        a = idx * TAU / 14
        m.ball((-0.142 + 0.143 * math.cos(a), 0.831, 0.012 + 0.137 * math.sin(a)),
               (0.051, 0.06, 0.050), "daa351" if idx % 3 else "eac47d", 8, 5)
    m.tube((-0.051, 0.805, 0.139), (-0.008, 0.605, 0.217), 0.052, 0.045, "d7a452", 8)

    # Quilted pocket flaps, a woven shoulder yoke and the loose hem of the scarf.
    for x in (-0.29,-0.055):
        m.box((x,0.565,0.196),(0.079,0.059,0.024),"284651","wool")
        m.tube((x-0.039,0.593,0.212),(x+0.039,0.593,0.212),0.011,0.011,"749396",6)
    for j in range(6):
        m.tube((-0.041+j*0.012,0.625,0.215),(-0.036+j*0.012,0.582,0.222),0.005,0.003,"d5b77b",5)
    # Neck & head
    m.tube((-0.145, 0.84, 0), (-0.13, 0.92, 0), 0.088, 0.080, skin, 10, "skin")
    m.ball((-0.12, 0.992, 0.026), (0.184, 0.214, 0.170), skin, 18, 10, mat="skin")
    # Warm chestnut hair
    m.ball((-0.228, 1.036, -0.004), (0.122, 0.158, 0.154), "5b3b2a", 12, 7, mat="matte")
    for x in (-0.235, -0.165, -0.09, -0.015):
        m.ball((x, 1.116, 0.115), (0.054, 0.055, 0.050), "6c4732", 10, 6, mat="matte")
    # Ears & rosy cheeks
    for x in (-0.29, 0.044):
        m.ball((x, 0.986, 0.027), (0.042, 0.058, 0.042), skin, 10, 5, mat="skin")
    for x in (-0.202, -0.048):
        m.ball((x, 0.966, 0.168), (0.038, 0.020, 0.008), "e38566", 10, 5, mat="skin")
    # Expressive glossy eyes with catchlights + brows
    for x in (-0.198, -0.052):
        m.ball((x, 1.022, 0.182), (0.022, 0.026, 0.011), "271e1a", 10, 6, mat="wet")
        m.ball((x - 0.005, 1.029, 0.193), (0.0065, 0.0075, 0.003), "fff9e6", 6, 4, mat="glass")
        m.path(
            [(x - 0.022, 1.058, 0.158), (x, 1.064, 0.164), (x + 0.018, 1.057, 0.167)],
            0.006,
            "6e4934",
            5,
            "matte",
        )
    # Button nose & cheerful smile
    m.ball((-0.118, 0.978, 0.190), (0.033, 0.039, 0.032), "cc8a5c", 10, 6, mat="skin")
    m.path([(-0.156, 0.928, 0.174), (-0.118, 0.916, 0.183), (-0.079, 0.930, 0.174)], 0.0075, "764330", 6, "matte")

    # Cranberry watch cap, ribbed folded brim, cream chevrons and a wool pom.
    m.ball((-0.13, 1.16, -0.008), (0.204, 0.197, 0.189), "a73d42", 32, 16, mat="wool")
    m.tube((-0.13, 1.092, -0.008), (-0.13, 1.160, -0.008), 0.197, 0.201, "883c43", 32, "wool")
    for i in range(48):
        a = i * TAU / 48
        x, z = -0.13 + 0.198 * math.cos(a), -0.008 + 0.197 * math.sin(a)
        m.tube((x, 1.10, z), (x, 1.149, z), 0.0046, 0.0046, "bc6163", 5)
    for i in range(12):
        a = i * TAU / 12
        def stitch(angle, h, r):
            return (-0.13 + r * math.cos(angle), h, -0.008 + r * 0.95 * math.sin(angle))
        m.path([stitch(a - 0.15, 1.20, 0.201), stitch(a, 1.169, 0.205),
                stitch(a + 0.15, 1.20, 0.201)], 0.009, "eee3c8", 5)
    m.ball((-0.15, 1.365, -0.018), (0.066, 0.066, 0.066), "f0e6cf", 12, 7, noise=0.09, mat="fur")

    if pose != "row":
        if pose == "hold":
            hands = [(0.05, 0.72, 0.34), (-0.34, 0.73, 0.32)]
        elif pose == "cast":
            hands = [(-0.06, 1.00, 0.30), (0.065, 0.87, 0.23)]
        else:
            hands = [(0.15, 0.71, 0.26), (0.09, 0.66, 0.17)]

        for (sx, sz), (hx, hy, hz) in zip([(-0.02, 0.12), (-0.31, 0.10)], hands):
            elbow = (sx + 0.03, (hy + 0.74) * 0.5 - 0.09, sz + 0.14)
            m.tube((sx, 0.75, sz), elbow, 0.092, 0.075, shirt, 10, "matte")
            m.tube(elbow, (hx, hy, hz), 0.076, 0.058, shirt, 9, "matte")
            m.ball((hx, hy, hz), (0.066, 0.059, 0.054), "a66b43", 10, 6)

    m.save("fisher-" + pose)


def oar():
    m = PaintedMesh()
    # Warm oak shaft + bright vermilion-red painted blade tip with cream stripe!
    m.tube((0, 0, -0.37), (0, 0, 0.64), 0.022, 0.030, "c99655", 10, "wood")
    m.ball((0, 0, 0.76), (0.074, 0.023, 0.17), "d8a35d", 12, 6, mat="wood")
    m.ball((0, 0, 0.88), (0.072, 0.024, 0.095), "c8412f", 12, 6, mat="wood")
    m.tube((0, 0, 0.79), (0, 0, 0.82), 0.048, 0.052, "f4ecdb", 8, "wood")
    m.tube((0, 0, -0.42), (0, 0, -0.26), 0.031, 0.031, "6b4832", 9, "matte")
    m.tube((0, 0, -0.05), (0, 0, 0.05), 0.028, 0.028, "d4ac5c", 8, "metal")
    m.save("oar")
