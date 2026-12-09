import json
from pathlib import Path
import math
from mathutils import Vector
from geometry import PaintedMesh, TAU, rng


def depth(x, z):
    # Matches shaders/lagoon.wesl basin_depth(p) exactly
    return (
        -1.12
        + 0.28 * math.sin(x * 0.42 + z * 0.18)
        + 0.22 * math.cos(z * 0.52 - x * 0.21)
        + 0.14 * math.sin(x * 1.15 - z * 0.65)
        - 0.18 * math.exp(-((x - 0.5) ** 2 + (z - 0.8) ** 2) * 0.035)
    )


def watergrass(m, x, z, base, size):
    """Curved ribbon leaves with a center rib; bunches lean into the same current."""
    for blade in range(rng.randint(8, 13)):
        angle = blade * 2.4 + rng.uniform(-0.38, 0.38)
        length = size * rng.uniform(0.45, 1.0)
        width = rng.uniform(0.065, 0.13) * size
        shade = rng.choice(["517d53", "719f59", "316954", "8ea852", "46715c", "91835d"])
        previous = None
        for j in range(7):
            t = j / 6
            sweep = length * (0.24*t + 0.54*t*t)
            bend = angle + 0.52 * math.sin(t * 3.8 + angle)
            mx = x + math.cos(angle)*sweep + 0.16*length*t*t
            mz = z + math.sin(angle)*sweep
            my = base + length * (0.92*t - 0.38*t**3)
            half = width * (math.sin(math.pi*t)**0.70) + 0.001
            dx,dz = -math.sin(bend)*half,math.cos(bend)*half
            row = [(mx-dx,my-half*0.31,mz-dz),(mx,my,mz),(mx+dx,my-half*0.28,mz+dz)]
            if previous:
                for k, gain in enumerate((0.82,1.09)):
                    m.face([previous[k],row[k],row[k+1],previous[k+1]],shade,gain,"foliage")
            previous = row


def river_stone(m, x, y, z, rx, ry, rz, yaw, snowy=False):
    """Water-rounded granite, mottled across its shoulders with a dark contact foot."""
    phase = rng.random()*TAU
    base = rng.choice(["75857b","899280","8c927f","798b7e","7b8c87"])
    def point(lat, a):
        ring = max(0,math.cos(lat))**0.72
        irregular = 1 + 0.10*math.sin(3*a + phase) + 0.065*math.cos(5*a - 0.9 + lat*1.7)
        u = rx*ring*math.cos(a)*irregular
        v = rz*ring*math.sin(a)*irregular
        h = math.sin(lat)
        return (x+u*math.cos(yaw)-v*math.sin(yaw), y+ry*(math.copysign(abs(h)**0.78,h)
                + ring*0.10*math.sin(a*2+phase)), z+u*math.sin(yaw)+v*math.cos(yaw))
    n = 18
    for j in range(9):
        lo,hi = -math.pi/2 + math.pi*j/9, -math.pi/2 + math.pi*(j+1)/9
        for i in range(n):
            a,b = TAU*i/n,TAU*(i+1)/n
            light = (0.70 + 0.20*math.sin(lo) + 0.12*math.sin(2*a+phase)*math.cos(lo)
                     + 0.10*math.cos(3*b+3*lo+phase))
            pts=[point(lo,a),point(hi,a),point(hi,b),point(lo,b)]
            first = len(m.points)
            m.face(pts,base,light,"stone")
            for index,(px,py,pz) in enumerate(pts,first):
                u = ((px-x)*math.cos(yaw)+(pz-z)*math.sin(yaw)) / max(rx*rx,0.001)
                v = (-(px-x)*math.sin(yaw)+(pz-z)*math.cos(yaw)) / max(rz*rz,0.001)
                m.smooth[index] = Vector((u*math.cos(yaw)-v*math.sin(yaw),
                                          -u*math.sin(yaw)-v*math.cos(yaw),
                                          (py-y)/max(ry*ry,0.001))).normalized()
            if snowy and lo > 0.19 + 0.20*math.sin(a*2+phase):
                cap = [(px,py+0.055+0.025*math.sin(hi),pz) for px,py,pz in pts]
                m.face(cap,"e5e9df",0.93+0.07*math.sin(hi),"snow")


def cattail_reeds(m, x, z, count=7):
    """Dry winter reeds emerging through shelf ice."""
    for i in range(count):
        a = TAU * i / count + rng.uniform(-0.3, 0.3)
        r = rng.uniform(0.06, 0.36)
        rx, rz = x + math.cos(a) * r, z + math.sin(a) * r
        h = rng.uniform(0.56, 0.98)
        lean_x, lean_z = math.cos(a) * rng.uniform(0.08, 0.22), math.sin(a) * rng.uniform(0.08, 0.22)
        col = rng.choice(["9c8a44", "b39546", "867d3d", "c49a48"])
        m.tube((rx, -0.35, rz), (rx + lean_x * 0.6, h * 0.55, rz + lean_z * 0.6), 0.018, 0.013, col, 5, "foliage")
        m.tube(
            (rx + lean_x * 0.6, h * 0.55, rz + lean_z * 0.6),
            (rx + lean_x, h, rz + lean_z),
            0.013,
            0.005,
            col,
            5,
            "foliage",
        )
        if i % 2 == 0:
            m.tube(
                (rx + lean_x * 0.80, h * 0.72, rz + lean_z * 0.80),
                (rx + lean_x * 0.94, h * 0.92, rz + lean_z * 0.94),
                0.028,
                0.026,
                "6e3e22",
                7,
                "matte",
                cap=True,
            )


def timber_pier(m, x, z):
    """Cozy weathered timber fishing jetty with pilings, rope bollard, wicker creel & warm hanging lantern post."""
    # Support pilings driven deep into the riverbed
    for px in (-1.75, -0.55, 0.65, 1.45):
        for pz in (-0.62, 0.62):
            top = 0.52 if px == 1.45 and pz == 0.62 else 0.42
            m.tube((x + px, -1.25, z + pz), (x + px, top, z + pz), 0.088, 0.080, "5a3e28", 8, "wood", cap=True)
            # Rope wrap around end bollards
            if px == 1.45:
                m.tube((x + px, 0.36, z + pz), (x + px, 0.45, z + pz), 0.095, 0.095, "d2b98a", 8, "matte")
    # Longitudinal stringer beams
    for pz in (-0.54, 0.0, 0.54):
        m.box((x - 0.15, 0.24, z + pz), (3.65, 0.08, 0.11), "6b482e", "wood")
    # Hand-laid weathered honey-cedar deck planks
    plank_cols = ["a47245", "b4804e", "97673d", "ba8855", "8f6139"]
    for i in range(13):
        px = x - 1.82 + i * 0.285
        m.box((px, 0.315, z), (0.245, 0.055, 1.46), rng.choice(plank_cols), "wood")
        # Wind piles on the outer edge, leaving a worn path to the fishing seat.
        m.box((px, 0.362, z - 0.54), (0.249, 0.042, 0.29 + 0.11 * math.cos(i)), "e4eff1")
        m.box((px, 0.355, z + 0.64), (0.248, 0.034, 0.14), "cedee4")
    for i in (0, 2, 3, 7, 10):
        px = x - 1.82 + i * 0.285
        m.tube((px, 0.34, z + 0.69), (px + 0.015, rng.uniform(0.02, 0.19), z + 0.7), 0.032, 0.004, "a4d4df", 6, "wet")
    # Little woven wicker fishing creel resting on the pier corner
    m.tube((x + 0.85, 0.34, z - 0.36), (x + 0.85, 0.64, z - 0.36), 0.15, 0.18, "c49a5a", 10, "matte", cap=True)
    m.tube((x + 0.85, 0.63, z - 0.36), (x + 0.85, 0.67, z - 0.36), 0.19, 0.18, "8d6235", 10, "wood", cap=True)
    # Tall timber lantern post with curved bracket & warm paper lantern at pier tip
    lx, lz = x + 1.45, z - 0.62
    m.tube((lx, 0.28, lz), (lx, 1.98, lz), 0.064, 0.052, "543622", 8, "wood", cap=True)
    m.tube((lx, 1.88, lz), (lx + 0.42, 1.96, lz + 0.10), 0.036, 0.028, "543622", 6, "wood", cap=True)
    # Hanging red-trimmed paper lantern
    m.tube((lx + 0.38, 1.94, lz + 0.09), (lx + 0.38, 1.72, lz + 0.09), 0.012, 0.012, "2e2724", 5, "metal")
    m.ball((lx + 0.38, 1.56, lz + 0.09), (0.145, 0.175, 0.145), "ffe08e", 12, 8, mat="glass")
    m.tube((lx + 0.38, 1.71, lz + 0.09), (lx + 0.38, 1.76, lz + 0.09), 0.095, 0.075, "c43b28", 8, "wood", cap=True)
    m.tube((lx + 0.38, 1.36, lz + 0.09), (lx + 0.38, 1.41, lz + 0.09), 0.082, 0.095, "c43b28", 8, "wood", cap=True)


def torii_gate(m, x, z, yaw=0.0):
    """Iconic knee-deep vermilion waterside Torii archway standing in the serene shallows."""
    c, s = math.cos(yaw), math.sin(yaw)

    def pt(lx, ly, lz):
        return (x + c * lx + s * lz, ly, z - s * lx + c * lz)

    # Twin tapered vermilion pillars + dark basalt bases (proportioned so the curved lintel & golden plaque frame cleanly in camera!)
    for side in (-1, 1):
        m.tube(pt(side * 1.05, -1.25, 0), pt(side * 1.03, 0.24, 0), 0.15, 0.135, "3a3e44", 10, "stone", cap=True)
        m.tube(pt(side * 1.03, 0.20, 0), pt(side * 0.96, 1.92, 0), 0.122, 0.106, "cc3a28", 10, "wood", cap=True)
    # Lower crossbeam (nuki)
    m.tube(pt(-1.46, 1.48, 0), pt(1.46, 1.48, 0), 0.080, 0.080, "c83826", 8, "wood", cap=True)
    # Center vertical strut & golden calligraphy plaque
    m.tube(pt(0, 1.48, 0), pt(0, 1.92, 0), 0.062, 0.062, "ba3324", 6, "wood")
    m.box(pt(0, 1.70, 0.075), (0.30, 0.36, 0.07), "262326", "wood")
    m.box(pt(0, 1.70, 0.115), (0.21, 0.25, 0.02), "e6b856", "metal")
    # Gently upturned upper lintel (kasagi) + charcoal-slate roof cap
    segs = [(-1.74, 2.08), (-1.12, 1.94), (0.0, 1.91), (1.12, 1.94), (1.74, 2.08)]
    for (x0, y0), (x1, y1) in zip(segs, segs[1:]):
        m.tube(pt(x0, y0, 0), pt(x1, y1, 0), 0.112, 0.112, "d43f2c", 8, "wood", cap=True)
        m.tube(pt(x0, y0 + 0.10, 0), pt(x1, y1 + 0.10, 0), 0.104, 0.104, "333840", 8, "stone", cap=True)
        m.tube(pt(x0, y0 + 0.18, 0), pt(x1, y1 + 0.18, 0), 0.089, 0.089, "e5eff1", 8)


def stone_lantern(m, x, z, scale=1.0):
    """Mossy East-Asian stone garden lantern (Toro) on a waterside boulder pedestal."""
    # Emergent mossy boulder base
    m.ball((x, -0.18, z), (0.68 * scale, 0.42 * scale, 0.62 * scale), "6e7c71", 10, 6, mat="stone")
    m.ball((x + 0.12 * scale, 0.08 * scale, z - 0.08 * scale), (0.48 * scale, 0.18 * scale, 0.44 * scale), "5e7858", 9, 5, mat="matte")
    # Carved stone pillar & mid-platform
    m.tube((x, 0.16 * scale, z), (x, 0.88 * scale, z), 0.14 * scale, 0.11 * scale, "9aa29a", 8, "stone", cap=True)
    m.tube((x, 0.84 * scale, z), (x, 0.98 * scale, z), 0.28 * scale, 0.32 * scale, "a8afa6", 6, "stone", cap=True)
    # Glowing lantern firebox chamber
    m.tube((x, 0.98 * scale, z), (x, 1.32 * scale, z), 0.19 * scale, 0.19 * scale, "ffe08c", 6, "glass", cap=True)
    for k in range(4):
        a = TAU * k / 4 + 0.4
        px, pz = x + math.cos(a) * 0.21 * scale, z + math.sin(a) * 0.21 * scale
        m.tube((px, 0.96 * scale, pz), (px, 1.34 * scale, pz), 0.032 * scale, 0.030 * scale, "8d958e", 5, "stone")
    # Flared curved pagoda roof + lotus jewel finial
    m.tube((x, 1.32 * scale, z), (x, 1.56 * scale, z), 0.46 * scale, 0.12 * scale, "7e8780", 6, "stone", cap=True)
    m.tube((x, 1.38 * scale, z), (x, 1.61 * scale, z), 0.40 * scale, 0.09 * scale, "dae8ed", 6)
    m.ball((x, 1.62 * scale, z), (0.09 * scale, 0.11 * scale, 0.09 * scale), "969f98", 8, 5, mat="stone")


def ice_shelf(m, x, z, rx, rz, angle):
    """Overlapping thin plates with weathered notches and drifting powder."""
    def at(u,v,h):
        u,v = u*rx,v*rz
        return (x+u*math.cos(angle)-v*math.sin(angle),h,z+u*math.sin(angle)+v*math.cos(angle))
    n=29
    phase=rng.random()*TAU
    rim, inside, powder=[],[],[]
    for i in range(n):
        a=TAU*i/n
        r=0.87+0.095*math.sin(a*3+phase)+0.055*math.sin(7*a-0.2)+rng.uniform(-0.055,0.04)
        u,v=r*math.cos(a),r*math.sin(a)
        rim.append(at(u,v,0.037+rng.uniform(-0.01,0.01)))
        inside.append(at(u*0.76,v*0.76,0.061))
        k=0.58+0.14*math.sin(a*3+phase)
        powder.append(at(u*k+0.09,v*k,0.076))
    for i in range(n):
        j=(i+1)%n
        a,b=rim[i],rim[j]
        m.face([a,b,(b[0],-0.065,b[2]),(a[0],-0.065,a[2])],"7daeb1",0.78,"wet")
        m.face([inside[i],inside[j],b,a],"b5d3d1",0.82+0.06*math.sin(i),"wet")
        m.face([powder[i],powder[j],inside[j],inside[i]],"cfddda",0.91,"snow")
        m.face([at(0.1,-0.05,0.089),powder[j],powder[i]],"e5eae3",0.98,"snow")
    for a in (phase,phase+2.8):
        def seam(r,delta):
            return at(r*math.cos(a+delta),r*math.sin(a+delta),0.072)
        m.path([seam(0.55,0),seam(0.64,0.07),seam(0.73,-0.014),seam(0.77,0.02)],
               0.004,"829fa5",4)


def snow_pine(m,x,y,z,height,yaw):
    """Wind-trained pine with a bent leader, separated boughs and snow on the lee side."""
    def axis(t):
        return (x+height*0.105*math.sin(t*2.5)*math.cos(yaw),y+height*t,
                z+height*0.105*math.sin(t*2.5)*math.sin(yaw))
    for j in range(7):
        m.tube(axis(j/7),axis((j+1)/7),height*(0.042-0.035*j/7),height*(0.042-0.035*(j+1)/7),"504b41",8,"wood")
    for j in range(20):
        t=0.21+0.74*j/20
        a=yaw+j*2.39996+rng.uniform(-0.22,0.22)
        reach=height*(0.37*(1-t)**0.71+0.035)*rng.uniform(0.78,1.18)
        ox,oy,oz=axis(t)
        def pos(f,w,h):
            return (ox+reach*(f*math.cos(a)-w*math.sin(a)),oy+reach*h,
                    oz+reach*(f*math.sin(a)+w*math.cos(a)))
        m.tube(pos(0,0,0),pos(0.72,0,-0.14),0.036,0.012,"5a5144",6,"wood")
        for k,side in enumerate((0,-1,1,-1,1)):
            f=(0.88 if k==0 else 0.34+k*0.09)
            w=side*(0.10+0.035*k)
            cx,cy,cz=pos(f,w,-0.12+0.12*f*f)
            turn=a+side*0.50
            length=reach*(0.34 if k else 0.44)
            green=rng.choice(["193f3b","244c42","325e4e","2b554b"])
            m.ball((cx,cy,cz),(length,reach*0.115,length*0.50),green,7,4,turn,0.12,0.11,"foliage")
            for twig in (-1,0,1):
                tip=turn+twig*0.33
                m.tube((cx+0.12*length*math.cos(tip),cy,cz+0.12*length*math.sin(tip)),
                       (cx+1.16*length*math.cos(tip),cy-0.105*reach,cz+1.16*length*math.sin(tip)),
                       0.10*reach,0.005,green,4,"foliage",cap=False)
            if k!=1 or j%3:
                m.ball((cx-length*0.08,cy+0.075*reach,cz),(length*0.87,reach*0.115,length*0.41),
                       rng.choice(["dfebe7","c9dcd8","e8ede5"]),8,4,turn,0.085,0.045,"snow")
    m.ball(axis(0.97),(height*0.055,height*0.085,height*0.05),"dbe6df",10,6,noise=0.09,mat="snow")


def winter_islet(m,x,z,radius,height,angle):
    # Snow sticks to rock shoulders; open dark seams separate the stones at water level.
    river_stone(m,x,0.04,z,radius,0.48,radius*0.77,angle,True)
    for i in range(7):
        a=angle+i*TAU/7+rng.uniform(-0.12,0.12)
        r=radius*rng.uniform(0.26,0.47)
        bx,bz=x+radius*0.76*math.cos(a),z+radius*0.58*math.sin(a)
        river_stone(m,bx,0.025,bz,r,0.55*r,r*0.80,a,True)
    ice_shelf(m,x+radius*0.55*math.cos(angle),z+radius*0.38*math.sin(angle),radius*0.71,radius*0.52,angle)
    snow_pine(m,x,0.46,z,height,angle)
    if radius>1.25:
        snow_pine(m,x+0.44*radius*math.cos(angle),0.30,z+0.44*radius*math.sin(angle),height*0.56,angle+0.72)


def _seg_dist(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az
    l2 = dx * dx + dz * dz
    t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / max(1e-6, l2)))
    return math.hypot(px - (ax + t * dx), pz - (az + t * dz))


def _in_nav_channel(x, z):
    """Reserve a clear underwater corridor for the opening boat and casting route."""
    if _seg_dist(x, z, 0.0, 0.0, 3.0, -2.8) < 2.55:
        return True
    if _seg_dist(x, z, 3.0, -2.8, 1.4, 2.2) < 2.85:
        return True
    if _seg_dist(x, z, 1.4, 2.2, -1.1, 6.7) < 2.85:
        return True
    if _seg_dist(x, z, 13.6, -9.4, 7.3, -3.3) < 2.55:
        return True
    if math.hypot(x - (-1.1), z - 6.7) < 3.85:
        return True
    return False


def lagoon():
    m = PaintedMesh()
    size = 26
    pts = {}
    for x in range(-size, size + 1):
        for z in range(-size, size + 1):
            xx = x + rng.uniform(-0.26, 0.26)
            zz = z + rng.uniform(-0.26, 0.26)
            pts[x, z] = (xx, depth(xx, zz), zz)
    # Broken slate beneath the open-water channel.
    palette = ["4f6965", "58716b", "47605f", "61776c", "4c6463", "6a7b6d", "526a67"]
    for x in range(-size, size):
        for z in range(-size, size):
            a, b, c, d = [pts[i] for i in [(x, z), (x, z + 1), (x + 1, z + 1), (x + 1, z)]]
            color = rng.choice(palette)
            m.face([a, b, c], color, rng.uniform(0.92, 1.08), "matte")
            m.face([a, c, d], color, rng.uniform(0.94, 1.06), "matte")
    from bed import material

    m.save("bed", material)

    m = PaintedMesh()
    # Natural clean granite & warm-taupe river boulders (kept strictly low & flat inside the nav channel so ZERO clipping!)
    for _ in range(235):
        x, z = rng.uniform(-22, 22), rng.uniform(-22, 22)
        y = depth(x, z)
        in_ch = _in_nav_channel(x, z)
        scale = rng.uniform(0.28, 0.65) if in_ch else rng.uniform(0.35, 1.15)
        for j in range(rng.randrange(2, 5)):
            dx, dz = rng.gauss(0, 0.40) * scale, rng.gauss(0, 0.38) * scale
            bx, bz = x + dx, z + dz
            r = rng.uniform(0.16, 0.56) * scale
            max_ry = 0.16 if in_ch else max(0.16, -depth(bx, bz) * 0.64)
            ry = min(r * 0.58, max_ry)
            m.ball(
                (bx, depth(bx, bz) + ry * 0.30, bz),
                (r * 1.18, ry, r * 0.88),
                rng.choice(["526b73", "57757a", "4d6568", "6e8482", "566d6e", "476672"]),
                9,
                5,
                rng.random() * TAU,
                0.17,
                0.16,
                "stone",
            )
        if not in_ch and rng.random() < 0.62:
            watergrass(m, x + 0.42, z - 0.25, y, rng.uniform(0.75, 1.35))

    # Crisp mixed slate & warm-ochre river pebbles
    for _ in range(420):
        x, z = rng.uniform(-22, 22), rng.uniform(-22, 22)
        r = rng.uniform(0.028, 0.115)
        m.ball(
            (x, depth(x, z) + 0.032, z),
            (r * 1.15, r * 0.48, r * 0.82),
            rng.choice(["869285", "a49d86", "677974", "939480", "b5a382"]),
            5,
            3,
            noise=0.16,
            mat="stone",
        )

    # Underwater pondweed along the quieter banks.
    for _ in range(155):
        x, z = rng.uniform(-21, 21), rng.uniform(-21, 21)
        if not _in_nav_channel(x, z):
            watergrass(m, x, z, depth(x, z), rng.uniform(0.60, 1.25))

    # Submerged rock gardens frame the cast. A few submerged boulders carry most of the composition.
    for bx,bz,r,yaw in [(-1.1,1.0,0.94,0.7),(0.30,-2.50,0.70,-0.4),(3.4,1.85,1.04,2.1),
                         (6.65,-0.15,0.96,-0.35),(6.4,-4.35,0.92,1.1),(9.45,-3.2,0.72,0.4),
                         (1.2,-5.0,0.90,-0.6),(-3.15,-0.95,0.71,2.2),(-0.75,4.25,0.92,1.7)]:
        ry=min(r*0.58,(-depth(bx,bz)-0.22)*0.74)
        river_stone(m,bx,depth(bx,bz)+0.22*ry,bz,r,ry,r*0.72,yaw)
        for ox,oz,scale in [(0.75,0.20,0.58),(-0.55,0.64,0.40),(0.35,-0.78,0.32)]:
            xx,zz=bx+ox*r,bz+oz*r
            river_stone(m,xx,depth(xx,zz)+0.055,zz,r*scale,0.35*r*scale,r*scale*0.62,yaw+ox)
        for ox,oz,sz in [(-0.8,0.12,0.91),(-0.5,-0.63,0.75),(0.88,0.36,0.52)]:
            xx,zz=bx+ox*r,bz+oz*r
            watergrass(m,xx,zz,depth(xx,zz),min(sz,(-depth(xx,zz)-0.12)*1.50))
    shore = json.loads((Path(__file__).resolve().parents[1] / "src/shoreline.json").read_text())
    timber_pier(m, *shore["pier"])
    torii_gate(m, *shore["gate"], yaw=0.06)
    for x, z, scale in shore["lanterns"]:
        stone_lantern(m, x, z, scale)
    for x, z, radius, height, angle in shore["islets"]:
        winter_islet(m, x, z, radius, height, angle)
    for x, z, rx, rz, yaw in shore["shelves"]:
        ice_shelf(m, x, z, rx, rz, yaw)
    # Slender birch trunks by the pier show the scale of the grove against the conifers.
    for x, z, h in [(-4.3,-4.1,2.15),(-4.0,-4.2,1.68),(-0.46,-5.13,1.84)]:
        m.tube((x,0.32,z),(x+0.11,h,z),0.065,0.025,"e4ded4",9)
        for k in range(3):
            y = 0.74 + k * 0.28
            dx = (1 if k % 2 else -1) * (0.25 + k * 0.04)
            m.tube((x+0.05,y,z),(x+dx,y+0.37,z-0.12),0.041,0.021,"d1cbc4",7)
            m.tube((x+dx,y+0.37,z-0.12),(x+dx*1.30,y+0.66,z-0.08),0.022,0.005,"697477",6)
            m.tube((x+0.04,y+0.04,z),(x+0.042,y+0.065,z),0.058-k*0.008,0.056-k*0.008,"727a79",8)
    for rx, rz in [(-3.9, -3.6), (5.2, -7.2), (6.4, 2.4), (4.9, 6.9), (-5.9, 4.4)]:
        cattail_reeds(m, rx, rz, count=5)

    m.save("lagoon")


def winter_fish(name, back, flank, belly, fin, shoal=False):
    """A slender smelt, a pale-spotted char and a parr-marked landlocked masu."""
    m = PaintedMesh()
    slender = name == "smelt"
    height, width = (0.067, 0.044) if slender else (0.101, 0.073)
    if shoal:
        width *= 1.20
    def surface(u, a):
        radius = 0.11 + 0.89 * math.sin(math.pi * u) ** 0.77 * (0.68 + 0.52 * u)
        return (-0.34 + 0.69 * u, 0.012 * u + height * radius * math.cos(a),
                width * radius * math.sin(a))

    rings, sides = (32, 16) if shoal else (64, 36)
    for j in range(rings):
        u = (j + 0.5) / rings
        for i in range(sides):
            a = TAU * (i + 0.5) / sides
            vertical = math.cos(a)
            color = back if vertical > 0.43 else belly if vertical < -0.46 else flank
            if shoal and vertical > 0.73:
                # Dorsal markings remain visible from the high winter camera.
                if name == "yamame" and abs((u*6.3)%1-0.5)<0.15 and u<0.81:
                    color = "655b67"
                elif name == "char" and abs((u*6.7+0.23*(i%3))%1-0.5)<0.16 and u<0.83:
                    color = "ffbf79"
                elif slender and 0.74 < vertical < 0.95:
                    color = "bfdfdf"
            if slender and -0.12 < vertical < 0.19:
                color = "e4f3ef"
            if name == "yamame" and u < 0.83 and vertical > -0.28:
                patch_x = ((u * 7.1) % 1 - 0.5) / 0.30
                if patch_x ** 2 + ((vertical - 0.10) / 0.53) ** 2 < 1:
                    color = "425d70"
                elif -0.28 < vertical < -0.05:
                    color = "d89881"
            corners = [surface(j/rings, i*TAU/sides), surface((j+1)/rings, i*TAU/sides),
                       surface((j+1)/rings, (i+1)*TAU/sides), surface(j/rings, (i+1)*TAU/sides)]
            first = len(m.points)
            m.face(list(reversed(corners)), color, mat="scales")
            for idx in range(first, first + 4):
                x, nz, y = m.points[idx]
                m.smooth[idx] = Vector(((x - 0.04) * 0.52, nz / width**2, (y - 0.008) / height**2)).normalized()
    for u in (0, 1):
        ring = [surface(u, i * TAU / sides) for i in range(sides)]
        m.face(ring if u == 1 else ring[::-1], flank, mat="wet")
    for side in (-1, 1):
        if name == "char":
            for row, base_angle in enumerate((1.08,1.65)):
                for i in range(7):
                    u = 0.12 + i*0.098 + row*0.033
                    a = side * (base_angle + 0.12*math.sin(i*2.7))
                    points = []
                    for n in range(10):
                        phi = n*TAU/10
                        xx, yy, zz = surface(u + 0.013*math.cos(phi), a + 0.092*math.sin(phi))
                        points.append((xx, yy+0.001*math.cos(a), zz+0.0016*math.sin(a)))
                    m.face(points, "e9e7c9", mat="wet")
                    m.face(points[::-1], "e9e7c9", mat="wet")
        eye = surface(0.83, side * 1.28)
        m.ball(eye,(0.022,0.023,0.012),"d1bb86",10,6,mat="wet")
        m.ball((eye[0]+0.003,eye[1],eye[2]+side*0.008),(0.014,0.015,0.008),"1e2e35",9,5,mat="wet")
        m.face([surface(0.66,side*1.8),(0.02,-height*0.60,side*(width+0.055)),
                (0.075,-height*0.58,side*(width+0.056))],fin,mat="fin")
    def sail(points):
        m.face(points, fin, mat="fin")
        m.face(points[::-1], fin, mat="fin")
    tail = 0.092 if slender else 0.12
    for side in (-1,1):
        sail([(-0.32,side*0.018,0),(-0.47,side*tail,0),(-0.438,side*0.034,0),(-0.385,0,0),(-0.32,0,0)])
    sail([(0.062,height*0.93,0),(-0.026,height*1.65,0),(-0.12,height*1.34,0),(-0.115,height*0.78,0)])
    sail([(-0.18,height*0.62,0),(-0.22,height*0.94,0),(-0.245,height*0.58,0)])
    m.save("shoal-"+name if shoal else name)
