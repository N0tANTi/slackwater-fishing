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
    # Baffles share a continuous silhouette; the pinched rows are the quilting seams.
    layers = [(-0.013,.184,.136),(.004,.211,.151),(.036,.217,.162),
              (.073,.209,.153),(.080,.198,.146),(.090,.211,.159),
              (.129,.223,.172),(.166,.216,.163),(.175,.204,.152),
              (.185,.219,.164),(.230,.225,.177),(.266,.215,.164),
              (.277,.202,.152),(.288,.215,.165),(.327,.226,.177),
              (.366,.219,.166),(.377,.207,.154),(.389,.215,.160),
              (.422,.191,.142),(.453,.140,.113)]
    shell(coat,[(y,rx,rz,0,0) for y,rx,rz in layers],"334e78","wool",36)
    # The indigo shoulder yoke has a bound selvedge and a small plum blossom.
    shell(coat,[(.374,.211,.158,0,.001),(.383,.218,.163,0,.001),
                (.402,.212,.161,0,.001),(.424,.193,.147,0,.001),
                (.451,.148,.119,0,.003)],"293d64","wool",36)
    for i in range(32):
        a=TAU*i/32
        coat.path([(.216*math.cos(a),.386,.164*math.sin(a)),
                   (.216*math.cos(a+.102),.386,.164*math.sin(a+.102))],.0026,"d5bea0",5,"wool")
    for back in [1,-1]:
        for i in range(5):
            a=TAU*i/5
            x=.096+.013*math.cos(a)
            y=.351+.014*math.sin(a)
            coat.ball((x,y,back*(.164-(x-.093)*.47)),(.008,.009,.005),"dfbdab",9,5,mat="wool")
        coat.ball((.096,.351,back*.166),(.006,.006,.005),"b8804e",8,5)
    # Bound edge, cream cord frogs and horn toggles lie on the padded placket.
    coat.path([(0.013,y,rz+0.002) for y,rx,rz in layers],0.008,"263b59",8,"wool")
    for y,z in [(0.11,0.168),(0.218,0.176),(0.328,0.176)]:
        for sign in (-1,1):
            coat.path([(sign*0.063,y, z-0.006),(sign*0.051,y+0.008,z),
                       (sign*0.021,y+0.006,z+0.005),(sign*0.012,y,z+0.009),
                       (sign*0.027,y-0.005,z+0.005),(sign*0.055,y-0.004,z)],0.0045,"dec9a0",7,"wool")
        coat.tube((-0.014,y-0.006,z+0.012),(0.025,y+0.005,z+0.012),0.009,0.010,"925637",9)
    for sign in (-1,1):
        coat.path([(sign*0.100,0.112,0.149),(sign*0.139,0.141,0.137),
                   (sign*0.168,0.170,0.110)],0.010,"bd9c78",8,"wool")
    shell(coat,[(.410,.158,.129,0,0),(.426,.166,.142,0,.002),
                (.455,.157,.133,0,.004),(.475,.134,.114,0,.008)],"ecdaba","wool",32)
    # A short scarf sits inside the collar and leaves the closures visible.
    shell(coat,[(.447,.131,.115,0,.006),(.464,.141,.123,0,.008),
                (.483,.133,.114,0,.010),(.497,.109,.096,0,.013)],"bd8150","wool")
    coat.path([(-.077,.457,.111),(-.102,.421,.139),(-.109,.392,.147),
               (-.127,.361,.142)],.025,"c99560",9,"wool")
    for i in range(4):
        x=-.142+i*.009
        coat.tube((x,.361,.150),(x-.004,.342+.003*(i%2),.152),.003,.002,"f0d9ad",6)
    coat.save("angler-parka")

    head = PaintedMesh()
    eyes = PaintedMesh()
    shell(head, [(-0.039,0.060,0.054,0,0),(0.028,0.071,0.061,0,0.007),
                 (0.042,0.068,0.058,0,0.009)],"cf936d","skin",20)
    shell(head, [(0.036,0.059,0.068,0,0.02),(0.061,0.102,0.098,0,0.018),
                 (0.105,0.135,0.122,0,0.014),(0.151,0.142,0.133,0,0),
                 (0.211,0.143,0.132,0,-0.002),(0.258,0.124,0.116,0,-0.008),
                 (0.28,0.095,0.092,0,-0.011)],"dba075","skin")
    head.ball((0,0.192,-0.065),(0.143,0.105,0.083),"543c30",20,9)
    for side in (-1,1):
        x=side*0.059
        head.ball((side*0.139,0.143,0.003),(0.027,0.036,0.022),"da9d7e",14,8,mat="skin")
        head.ball((side*0.149,0.145,0.012),(0.016,0.020,0.010),"bd816d",12,6,mat="skin")
        eyes.ball((x,0,0.127),(0.019,0.023,0.010),"362d29",16,9,mat="matte")
        eyes.ball((x+side*0.001,-0.010,0.135),(0.010,0.005,0.003),"654735",12,6)
        eyes.ball((x-0.005,0.007,0.136),(0.0045,0.0045,0.0025),"fff1d7",10,6)
        head.path([(x-side*0.022,0.184,0.129),(x,0.191,0.128),(x+side*0.022,0.184,0.114)],
                  0.006,"664934",7)
        head.ball((side*0.127,0.182,0.047),(0.026,0.041,0.037),"684938",14,8,mat="fur")
    head.ball((0,0.139,0.137),(0.024,0.021,0.022),"d69a77",16,8,mat="skin")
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
                 (0.91,0.060,0.057,0,0),(1.05,0.052,0.051,0,0)],"36527e","wool",18)
    shell(upper,[(.38,.076,.074,0,0),(.405,.072,.070,0,0),(.43,.076,.073,0,0)],
          "2a4268","wool",18)
    # Small cream seed stitches run around the sleeve like sashiko embroidery.
    for i in range(12):
        a=i*TAU/12
        upper.path([(.074*math.cos(a),.49,.073*math.sin(a)),
                    (.074*math.cos(a+.18),.535,.073*math.sin(a+.18))],.0032,"c1c9c7",5,"wool")
    shell(upper,[(.58,.074,.073,0,0),(.60,.075,.073,0,0),(.72,.069,.068,0,0),(.744,.064,.062,0,0)],
          "52667e","wool",20)
    for i in range(10):
        a=i*TAU/10
        upper.path([(.073*math.cos(a),.616,.073*math.sin(a)),
                    (.073*math.cos(a+.22),.688,.071*math.sin(a+.22)),
                    (.074*math.cos(a+.44),.618,.072*math.sin(a+.44))],.0039,"e3cba6",6,"wool")
    upper.save("angler-sleeve")
    fore = PaintedMesh()
    shell(fore,[(-0.10,0.023,0.026,0,0),(-0.04,0.049,0.052,0,0),(0.06,0.062,0.064,0,0),
                (0.23,0.061,0.059,0,0),(0.58,0.056,0.054,0,0),(0.74,0.052,0.050,0,0),
                (0.79,0.050,0.049,0,0)],"3d5880","wool",18)
    shell(fore,[(0.75,0.053,0.051,0,0),(0.78,0.055,0.052,0,0),(0.88,0.048,0.046,0,0)],
          "c8b895","wool",16)
    shell(fore,[(0.855,0.043,0.040,0,0),(0.91,0.052,0.045,0,0),(1.015,0.052,0.046,0,0),
                (1.105,0.040,0.036,0,0),(1.14,0.017,0.018,0,0)],"a67349","skin",16)
    fore.save("angler-glove")
