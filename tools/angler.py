"""Seated winter angler. All three meshes face +Z, with origins at hip or neck."""
import math
from mathutils import Vector
from geometry import PaintedMesh, TAU


def shell(m, rows, color, mat, count=28):
    """Sew horizontal sections, smoothing the normals across the UV seams."""
    rings = [[(cx + rx*math.cos(a*TAU/count), y, cz + rz*math.sin(a*TAU/count))
              for a in range(count)] for y,rx,rz,cx,cz in rows]
    for j, (lower,upper) in enumerate(zip(rings,rings[1:])):
        for i in range(count):
            n = (i+1) % count
            # The outer faces run up the seam, then around the section.
            corners = [(j,i),(j+1,i),(j+1,n),(j,n)]
            first = len(m.points)
            m.face([rings[h][k] for h,k in corners],color,1.0,mat)
            for idx,(h,k) in enumerate(corners,first):
                along = Vector(rings[h][(k+1)%count]) - Vector(rings[h][(k-1)%count])
                up = Vector(rings[min(len(rows)-1,h+1)][k])-Vector(rings[max(0,h-1)][k])
                nx,ny,nz = up.cross(along).normalized()
                m.smooth[idx] = Vector((nx,-nz,ny))
    m.face(rings[0],color,mat=mat)
    m.face(rings[-1][::-1],color,mat=mat)


def build_angler():
    legs = PaintedMesh()
    for side in (-1,1):
        x = side*0.103
        knee = (x*1.46,0.010,0.306 + side*0.023)
        ankle = (x*1.52,-0.257,0.325 + side*0.038)
        legs.tube((x,0.013,0.0),knee,0.098,0.083,"2d404c",16)
        legs.ball(knee,(0.086,0.085,0.088),"314452",16,8)
        legs.tube(knee,ankle,0.077,0.061,"33434f",14)
        legs.ball((ankle[0],-0.219,ankle[2]),(0.073,0.079,0.074),"654e3d",16,8)
        for h,c,r in [(-0.181,"9a866b",0.073),(-0.201,"554637",0.071)]:
            legs.tube((ankle[0],h-0.009,ankle[2]),(ankle[0],h+0.009,ankle[2]),r,r,c,14)
        for y,sy,sz,col in [(-0.272,0.059,0.121,"645141"),(-0.310,0.023,0.126,"303c41")]:
            legs.ball((ankle[0],y,ankle[2]+0.045),(0.076,sy,sz),col,18,8)
    legs.save("angler-seat")

    coat = PaintedMesh()
    shell(coat, [(-0.012,0.187,0.142,0,-0.01),(0.034,0.201,0.152,0,-0.014),
                 (0.10,0.183,0.143,0,-0.016),(0.19,0.165,0.134,0,-0.018),
                 (0.28,0.184,0.155,0,-0.006),(0.36,0.207,0.156,0,0.002),
                 (0.403,0.212,0.142,0,0.004),(0.437,0.174,0.119,0,0.005),
                 (0.467,0.105,0.088,0,0.008)],"2b515c","wool")
    coat.path([(0,0.029,0.143),(0,0.18,0.118),(0,0.29,0.152),(0,0.42,0.145)],
              0.009,"243f47",7)
    for y,z in [(0.090,0.136),(0.19,0.119),(0.284,0.151),(0.37,0.155)]:
        coat.ball((0.008,y,z+0.004),(0.010,0.010,0.005),"bba16c",9,5,mat="metal")
    for side in (-1,1):
        coat.path([(side*0.133,0.170,0.072),(side*0.102,0.137,0.098),
                   (side*0.088,0.112,0.119)],0.009,"567176",7,"wool")
        coat.path([(side*0.078,0.447,0.085),(side*0.152,0.406,0.102),
                   (side*0.191,0.375,0.064)],0.004,"738582",5)
    shell(coat, [(0.422,0.126,0.102,0,0.005),(0.441,0.137,0.118,0,0.008),
                 (0.468,0.132,0.111,0,0.013),(0.501,0.115,0.094,0,0.017)],
          "c99250","wool")
    coat.path([(-0.064,0.463,0.108),(-0.096,0.422,0.139),(-0.076,0.353,0.155),
               (-0.086,0.302,0.143)],0.032,"c98c48",9,"wool")
    for i in range(5):
        x=-0.104+0.010*i
        coat.tube((x,0.299,0.147),(x+0.004,0.279+0.004*(i%2),0.144),0.003,0.002,"d7ad68",5)
    # A double stripe reads even in the high three-quarter view.
    for y,x,z in [(0.334,-0.080,0.157),(0.322,-0.083,0.155)]:
        coat.path([(x-0.026,y,z+0.008),(x,y-0.003,z+0.030),(x+0.026,y+0.002,z+0.007)],
                  0.004,"f0d09a",6,"wool")
    coat.save("angler-parka")

    head = PaintedMesh()
    eyes = PaintedMesh()
    shell(head, [(-0.039,0.060,0.054,0,0),(0.028,0.071,0.061,0,0.007),
                 (0.042,0.068,0.058,0,0.009)],"cf936d","skin",20)
    shell(head, [(0.036,0.059,0.068,0,0.02),(0.059,0.099,0.096,0,0.015),
                 (0.105,0.132,0.116,0,0.012),(0.151,0.142,0.133,0,0),
                 (0.211,0.143,0.132,0,-0.002),(0.258,0.124,0.116,0,-0.008),
                 (0.28,0.095,0.092,0,-0.011)],"dba075","skin")
    head.ball((0,0.192,-0.065),(0.143,0.105,0.083),"543c30",20,9)
    for side in (-1,1):
        x=side*0.059
        head.ball((side*0.139,0.143,0.003),(0.027,0.036,0.022),"da9d7e",14,8,mat="skin")
        head.ball((side*0.149,0.145,0.012),(0.016,0.020,0.010),"bd816d",12,6,mat="skin")
        # Soft cheek planes broaden the lower face and catch the low winter light.
        head.ball((side*0.078,0.120,0.081),(0.056,0.043,0.047),"e1a582",18,9,mat="skin")
        head.ball((side*0.087,0.123,0.117),(0.026,0.011,0.009),"d29680",14,7,mat="skin")
        eyes.ball((x,0,0.127),(0.019,0.023,0.010),"362d29",16,9,mat="matte")
        eyes.ball((x+side*0.001,-0.010,0.135),(0.010,0.005,0.003),"654735",12,6)
        eyes.ball((x-0.005,0.007,0.136),(0.0045,0.0045,0.0025),"fff1d7",10,6)
        head.path([(x-side*0.022,0.184,0.129),(x,0.191,0.128),(x+side*0.022,0.184,0.114)],
                  0.006,"664934",7)
        head.ball((side*0.127,0.182,0.047),(0.026,0.041,0.037),"684938",14,8,mat="fur")
        for i in range(3):
            head.ball((side*(0.077+0.013*i),0.118+(i%2)*0.006,0.127-0.005*i),
                      (0.0028,0.0025,0.002),"a96c57",8,4)
    head.ball((0,0.139,0.137),(0.028,0.025,0.027),"d69a77",16,8,mat="skin")
    head.path([(-0.039,0.105,0.127),(-0.020,0.095,0.133),(0,0.092,0.134),
               (0.020,0.095,0.133),(0.039,0.105,0.127)],0.0045,"865245",7)
    # A few chestnut curls just below the folded brim break its straight silhouette.
    for x,y,z,r in [(-0.094,0.199,0.102,0.024),(-0.066,0.202,0.122,0.023),
                    (-0.041,0.205,0.131,0.020),(0.103,0.195,0.092,0.022)]:
        head.ball((x,y,z),(r,r*0.70,r*0.65),"644533",14,7,mat="fur")
    shell(head, [(0.200,0.147,0.139,0,-0.004),(0.229,0.152,0.145,0,-0.006),
                 (0.266,0.148,0.141,-0.004,-0.013),(0.311,0.123,0.117,-0.014,-0.025),
                 (0.347,0.076,0.080,-0.023,-0.036),(0.358,0.023,0.033,-0.031,-0.042)],
          "943e46","wool")
    shell(head, [(0.199,0.154,0.145,0,-0.005),(0.206,0.159,0.149,0,-0.005),
                 (0.237,0.158,0.148,0,-0.006),(0.242,0.152,0.143,0,-0.007)],"843840","wool")
    for i in range(40):
        a=TAU*i/40
        head.path([(0.159*math.cos(a),0.206,-0.005+0.149*math.sin(a)),
                   (0.158*math.cos(a+0.012),0.233,-0.005+0.149*math.sin(a+0.012))],0.003,"b56469",5)
    for i in range(13):
        a=TAU*i/13
        head.path([(0.151*math.cos(a+d)-0.002,h,0.143*math.sin(a+d)-0.011)
                   for d,h in [(-0.13,0.263),(0,0.247),(0.13,0.263)]],0.004,"d8bf9e",5)
    head.ball((-0.033,0.378,-0.041),(0.051,0.048,0.051),"e2d9c7",14,7,noise=0.065,mat="fur")
    head.save("angler-head")
    eyes.save("angler-eyes")


    # Sleeves are authored along +Y and scaled to the joint length by the live rig.
    # Rounded caps overlap the shoulder and elbow only enough to close the garment.
    upper = PaintedMesh()
    shell(upper,[(-0.092,0.040,0.046,0,0),(-0.04,0.067,0.066,0,0),(0.09,0.082,0.080,0,0),
                 (0.26,0.079,0.076,0,0),(0.43,0.073,0.069,0,0),(0.70,0.064,0.062,0,0),
                 (0.91,0.060,0.057,0,0),(1.05,0.052,0.051,0,0)],"305766","wool",18)
    upper.save("angler-sleeve")
    fore = PaintedMesh()
    shell(fore,[(-0.10,0.023,0.026,0,0),(-0.04,0.049,0.052,0,0),(0.06,0.062,0.064,0,0),
                (0.23,0.061,0.059,0,0),(0.58,0.056,0.054,0,0),(0.74,0.052,0.050,0,0),
                (0.79,0.050,0.049,0,0)],"345965","wool",18)
    shell(fore,[(0.75,0.053,0.051,0,0),(0.78,0.055,0.052,0,0),(0.88,0.048,0.046,0,0)],
          "786248","wool",16)
    shell(fore,[(0.855,0.043,0.040,0,0),(0.91,0.052,0.045,0,0),(1.015,0.052,0.046,0,0),
                (1.105,0.040,0.036,0,0),(1.14,0.017,0.018,0,0)],"a67349","skin",16)
    fore.save("angler-glove")
