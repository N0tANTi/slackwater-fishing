"""Generate a rich jewel-emerald painterly lake bottom texture with seagrass beds and warm sand pockets."""

import bpy
import numpy as np


def material(mesh, obj):
    n = 1536
    rng = np.random.default_rng(6905)
    y, x = np.mgrid[0:n, 0:n] / n

    def noise(cells):
        field = rng.random((cells, cells))
        u = x * cells
        v = y * cells
        ix = u.astype(int)
        iy = v.astype(int)
        a = u - ix
        b = v - iy
        a = a * a * (3 - 2 * a)
        b = b * b * (3 - 2 * b)
        return (
            (1 - a) * (1 - b) * field[iy, ix]
            + a * (1 - b) * field[iy, (ix + 1) % cells]
            + (1 - a) * b * field[(iy + 1) % cells, ix]
            + a * b * field[(iy + 1) % cells, (ix + 1) % cells]
        )

    n8, n23, n57, n130, n310 = [noise(i) for i in (8, 23, 57, 130, 310)]
    n3, n11 = noise(3), noise(11)
    # Dark weed beds alternate with broad mineral ribbons. Coarse patterns survive the water column.
    meadow = np.clip((0.50*n3 + 0.36*n8 + 0.14*n23 - 0.32)*2.4,0,1)
    bands = np.cos(2*np.pi*(2*x + y + 0.72*n3 + 0.21*n11))
    sand = np.clip((bands*0.31 + n8*0.58 + n23*0.25 - 0.26)*1.42,0,1)
    emerald = np.array([0.070,0.265,0.222])
    deep_weed = np.array([0.030,0.142,0.119])
    warm_sand = np.array([0.238,0.350,0.251])
    color = emerald + (deep_weed-emerald)*meadow[:,:,None]
    color += (warm_sand-color)*sand[:,:,None]
    fleck = np.clip((0.28*n57+0.44*n130+0.28*n310-0.55)*5,0,1)
    color += fleck[:,:,None]*np.array([0.072,0.073,0.053])
    color *= (0.58 + 0.43*n23 + 0.31*n57 + 0.12*n310)[:,:,None]
    ripple = np.exp(-14*abs(np.sin(2*np.pi*(11*y+0.56*n3+0.62*n11))))
    color += (sand*ripple)[:,:,None]*np.array([0.026,0.034,0.021])

    rgba = np.ones((n, n, 4), np.float32)
    rgba[:, :, :3] = np.clip(color, 0, 1)
    while mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes[0])
    image = bpy.data.images.new("Lagoon gravel", width=n, height=n)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    uv = mesh.uv_layers.new(name="Ground")
    for loop in mesh.loops:
        co = mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (co.x / 10, -co.y / 10)
    mat = bpy.data.materials.new("Lagoon bottom")
    mat.use_nodes = True
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = image
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.96
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    obj.data.materials.clear()
    obj.data.materials.append(mat)
