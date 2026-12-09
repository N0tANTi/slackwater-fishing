"""Swimming Shiba puppy, authored nose-first along +X. The joints sit at the waterline."""
import math
from mathutils import Vector
from geometry import PaintedMesh, rgb
from angler import shell


def ear(mesh, side):
    # Elliptical rows round the rim, with a narrow apex tipped slightly outwards.
    shell(mesh, [(0.094,0.050,0.058,-0.038,side*0.092),(0.131,0.054,0.056,-0.039,side*0.098),
                 (0.163,0.047,0.044,-0.041,side*0.104),(0.200,0.035,0.032,-0.045,side*0.112),
                 (0.240,0.018,0.016,-0.050,side*0.119),(0.267,0.003,0.003,-0.054,side*0.123)],
          "ab683d","fur",18)
    shell(mesh, [(0.142,0.003,0.020,0.012,side*0.099),(0.153,0.005,0.032,0.009,side*0.103),
                 (0.178,0.006,0.026,0.001,side*0.107),(0.206,0.005,0.015,-0.012,side*0.112),
                 (0.234,0.003,0.003,-0.027,side*0.118)],"925e52","fur",14)


def build_dog():
    body = PaintedMesh()
    # Shape shoulders, tucked waist and haunches in one pelt. Modulate the coat
    # along the flanks so the pale bib and warmer saddle follow the silhouette.
    rows = [(-0.357,0.012,0.006,0.008),(-0.320,0.017,0.092,0.105),
            (-0.228,0.021,0.137,0.141),(-0.105,0.017,0.126,0.132),
            (0.035,0.026,0.139,0.144),(0.138,0.052,0.151,0.148),
            (0.204,0.091,0.119,0.117),(0.239,0.118,0.065,0.073),(0.254,0.124,0.007,0.008)]
    count = 28
    rings = [[(x,y+h*math.cos(i*math.tau/count),w*math.sin(i*math.tau/count))
              for i in range(count)] for x,y,h,w in rows]
    for j in range(len(rows)-1):
        for i in range(count):
            n=(i+1)%count
            face=[(j,i),(j,n),(j+1,n),(j+1,i)]
            level = math.cos((i+0.5)*math.tau/count)
            # Cream underside climbs the chest; deep sesame fur lies along the spine.
            bib = max(0,min(1,(0.01+max(0,rows[j][0])*2.9-level)*2.8))
            saddle = max(0,min(1,(level-0.49)*1.67)) * (0.8 if j<5 else 0.35)
            ginger, dark, cream = rgb("b56a36"),rgb("945331"),rgb("f0dab1")
            first=len(body.points)
            body.face([rings[h][k] for h,k in face],"b56a36",mat="fur")
            coat = [(ginger[c]*(1-saddle)+dark[c]*saddle)*(1-bib)+cream[c]*bib for c in range(3)]
            height = sum(rings[h][k][1] for h,k in face)/4
            soaked = max(0,min(1,(0.145-height)/0.080))
            water = rgb("545b50")
            body.colors[-1] = tuple(col*(1-0.68*soaked)+water[c]*0.68*soaked for c,col in enumerate(coat))+(1.0,)
            for idx,(h,k) in enumerate(face,first):
                tangent=Vector(rings[h][(k+1)%count])-Vector(rings[h][(k-1)%count])
                along=Vector(rings[min(len(rows)-1,h+1)][k])-Vector(rings[max(0,h-1)][k])
                nx,ny,nz=tangent.cross(along).normalized()
                body.smooth[idx]=Vector((nx,-nz,ny))
    body.face(rings[0][::-1],"a7653a",mat="fur")
    body.face(rings[-1],"e5cda5",mat="fur")
    body.save("dog-body")

    head = PaintedMesh()
    head.ball((-0.012,0.035,0),(0.166,0.151,0.170),"b87140",24,13,mat="fur")
    head.ball((-0.052,-0.060,0),(0.104,0.065,0.124),"365d5d",20,9,mat="wool")
    head.ball((0.017,-0.095,0.068),(0.025,0.030,0.012),"bc975c",14,7,mat="metal")
    for side in (-1,1):
        ear(head, side)
        head.ball((0.063,-0.003,side*0.083),(0.115,0.081,0.091),"f0dfbd",18,10,mat="fur")
        head.ball((0.110,0.079,side*0.107),(0.028,0.025,0.027),"2f2926",16,9,mat="matte")
        head.ball((0.124,0.091,side*0.120),(0.008,0.008,0.007),"faf3de",8,5)
        head.ball((0.076,0.111,side*0.098),(0.033,0.018,0.027),"f1d6a7",14,7,mat="fur")
    head.ball((0.130,0.006,0),(0.113,0.066,0.082),"f2dfbf",20,10,mat="fur")
    head.ball((0.222,0.037,0),(0.037,0.026,0.050),"332e2b",16,9,mat="wet")
    for side in (-1,1):
        head.path([(0.229,0.017,0),(0.221,-0.003,side*0.037),
                   (0.191,-0.010,side*0.064),(0.169,-0.004,side*0.076)],0.004,"795548",6)
    head.save("dog-head")

    paw = PaintedMesh()
    paw.tube((0,0,0),(-0.017,-0.120,0),0.048,0.033,"b77b50",14,"fur")
    paw.ball((0.012,-0.130,0),(0.062,0.030,0.037),"e5cba4",14,8,mat="fur")
    paw.save("dog-paw")

    tail = PaintedMesh()
    points = [(0,0,0),(-0.080,0.041,0),(-0.109,0.117,0.007),
              (-0.081,0.184,0.018),(-0.009,0.192,0.031),(0.037,0.152,0.042)]
    widths = [0.046,0.065,0.060,0.054,0.045,0.020]
    for i in range(len(points)-1):
        col = "ad6b42" if i < 3 else "eed4aa"
        tail.tube(points[i],points[i+1],widths[i],widths[i+1],col,14,"fur")
        r = widths[i+1]
        tail.ball(points[i+1],(r,r,r),col,14,7,mat="fur")
    tail.save("dog-tail")
