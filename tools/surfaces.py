"""Tileable colour variation for glTF vertex-painted materials. All maps are generated locally."""
from functools import lru_cache

import bpy
import numpy as np


def noise(n, cells, seed):
    rng = np.random.default_rng(seed)
    grid = rng.random((cells, cells))
    v, u = np.mgrid[:n, :n] * (cells / n)
    ix, iy = u.astype(int), v.astype(int)
    a, b = u - ix, v - iy
    a, b = a*a*(3-2*a), b*b*(3-2*b)
    return ((1-b)*((1-a)*grid[iy, ix]+a*grid[iy, (ix+1)%cells])
            + b*((1-a)*grid[(iy+1)%cells, ix]+a*grid[(iy+1)%cells, (ix+1)%cells]))


@lru_cache
def material_image(kind):
    n = 512
    y, x = np.mgrid[:n,:n] / n
    broad, mid, fine = noise(n,4,101), noise(n,16,205), noise(n,80,307)
    if kind == "wood":
        grain = np.sin(2*np.pi*(y*14 + 1.5*broad + 0.36*mid + 0.08*fine))
        grain2 = np.sin(2*np.pi*(y*63 + 2*broad + 0.7*mid))
        knots = np.exp(-((x-0.44)**2/0.022 + (y-0.57)**2/0.0023))
        grain = (0.5+0.5*grain)**6
        light = 0.38 + 0.34*broad + 0.22*mid + 0.12*fine - 0.23*grain - 0.07*grain2 - 0.13*knots
        rgb = np.stack((light*1.05, light*0.90, light*0.76),axis=-1)
    elif kind == "stone":
        seam = np.exp(-np.abs(np.sin(2*np.pi*(x*2+y+1.4*broad+0.26*mid))) * 22)
        light = 0.20 + 0.41*broad + 0.32*mid + 0.20*fine + 0.11*seam
        moss = np.clip((broad + 0.50*mid - 0.81)*2.7, 0, 1)
        rgb = np.stack((light*(0.96-0.16*moss), light*(1.01+0.05*moss), light*(1.03-0.22*moss)),axis=-1)
    elif kind == "needles":
        strands = np.sin(2*np.pi*(y*51 + x*10 + 0.6*mid))
        light = 0.40 + 0.26*broad + 0.23*fine + 0.11*strands
        rgb = np.stack((light*0.89, light*1.03, light*0.97),axis=-1)
    elif kind == "scales":
        row = np.floor(y*12)
        u = (x*16 + (row % 2)*0.5) % 1 - 0.5
        v = (y*12) % 1
        rim = np.exp(-((v-0.79+1.9*u*u)/0.09)**2)
        light = 0.75 + 0.10*fine + 0.10*rim + 0.045*mid
        rgb = np.stack((light*0.98,light,light*1.025),axis=-1)
    elif kind == "wool":
        rib = np.cos(2*np.pi*(x*25 + 0.38*np.sin(2*np.pi*y*19)))**2
        light = 0.55 + 0.21*rib + 0.15*fine + 0.07*mid
        rgb = np.repeat(light[:,:,None],3,axis=2)
    else:
        light = 0.67 + 0.16*broad + 0.10*mid + 0.075*fine
        rgb = np.stack((light*0.96,light,light*1.04),axis=-1)
    rgba = np.ones((n,n,4),dtype=np.float32)
    rgba[:,:,:3] = np.clip(rgb,0.02,1)
    image = bpy.data.images.new("Winter "+kind, width=n, height=n)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


TEXTURES = {"wood": ("wood",1.35), "stone": ("stone",1.70), "foliage": ("needles",0.86),
            "wool": ("wool",0.31), "snow": ("snow",1.2), "scales": ("scales",0.27)}


def texture_faces(mesh, materials):
    """Box-map with stable world scale; adjacent coplanar boards share grain direction."""
    uv = mesh.uv_layers.new(name="Grain")
    for face, mat in zip(mesh.polygons, materials):
        if mat not in TEXTURES:
            continue
        scale = TEXTURES[mat][1]
        nx, ny, nz = map(abs, face.normal)
        for idx in face.loop_indices:
            x,y,z = mesh.vertices[mesh.loops[idx].vertex_index].co
            if nz >= nx and nz >= ny: u,v = x,-y
            elif ny >= nx: u,v = x,z
            else: u,v = -y,z
            uv.data[idx].uv = (u/scale,v/scale)
