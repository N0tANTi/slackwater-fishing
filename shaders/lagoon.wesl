import bevy_pbr::render::forward_io::VertexOutput;

@group(constants::MATERIAL_BIND_GROUP) @binding(0) var<uniform> water_clock: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(1) var<uniform> boat_pose: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(2) var<uniform> float_pose: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(3) var<uniform> ripple_a: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(4) var<uniform> ripple_b: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(5) var<uniform> ripple_c: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(6) var<uniform> otter_pose: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(7) var<uniform> lantern_pose: vec4<f32>;

/* WINTER_REFLECTION_TREES */

fn hash21(p: vec2<f32>) -> f32 {
  let p3 = fract(vec3<f32>(p.x, p.y, p.x) * 0.1031);
  let p3b = p3 + dot(p3, p3.yzx + 33.33);
  return fract((p3b.x + p3b.y) * p3b.z);
}

fn hash22(p: vec2<f32>) -> vec2<f32> {
  let n = sin(vec2<f32>(dot(p, vec2<f32>(127.1, 311.7)), dot(p, vec2<f32>(269.5, 183.3))));
  return fract(n * 43758.5453);
}

fn noise(p: vec2<f32>) -> f32 {
  let cell = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(cell), hash21(cell + vec2<f32>(1.0, 0.0)), u.x),
    mix(hash21(cell + vec2<f32>(0.0, 1.0)), hash21(cell + vec2<f32>(1.0, 1.0)), u.x),
    u.y,
  );
}

fn fbm(p: vec2<f32>) -> f32 {
  var v = 0.0;
  var a = 0.5;
  var q = p;
  for (var i = 0; i < 3; i++) {
    v += a * noise(q);
    q = mat2x2<f32>(1.6, 1.2, -1.2, 1.6) * q;
    a *= 0.5;
  }
  return v;
}

fn caustic_net(p: vec2<f32>, t: f32) -> f32 {
  let g = floor(p);
  let f = fract(p);
  var d1 = 8.0;
  var d2 = 8.0;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let o = vec2<f32>(f32(i), f32(j));
      let rnd = hash22(g + o);
      let pt = o + 0.5 + 0.36 * sin(t * 0.9 + 6.2831 * rnd);
      let dist = length(pt - f);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return pow(1.0 - smoothstep(0.0, 0.22, d2 - d1), 2.5);
}

fn basin_depth(p: vec2<f32>) -> f32 {
  let h = -1.12
    + 0.28 * sin(p.x * 0.42 + p.y * 0.18)
    + 0.22 * cos(p.y * 0.52 - p.x * 0.21)
    + 0.14 * sin(p.x * 1.15 - p.y * 0.65)
    - 0.18 * exp(-dot(p - vec2<f32>(0.5, 0.8), p - vec2<f32>(0.5, 0.8)) * 0.035);
  return clamp(-h, 0.22, 2.2);
}

fn passing_wake(p: vec2<f32>, w: vec4<f32>) -> f32 {
  if (w.w < 0.002) {
    return 0.0;
  }
  let rel = p - w.xy;
  let r = length(rel * vec2<f32>(0.88, 1.0));
  let boost = clamp(w.w * 24.0, 0.0, 2.2);
  let ring = exp(-mix(48.0, 22.0, clamp(boost - 0.8, 0.0, 1.0)) * abs(r - (0.55 + w.z * 0.62))) * exp(-1.05 * w.z);
  let arc_mask = smoothstep(-0.25, 0.55, sin(atan2(rel.y, rel.x) * 2.0 + w.z * 2.0));
  return ring * (0.48 + 0.52 * arc_mask) * min(1.35, boost);
}

// Four wave trains of different length. Fade the steep short waves at their pixel footprint.
fn slope(p: vec2<f32>, t: f32, dir: vec2<f32>, k: f32, speed: f32, steep: f32, pixel: f32) -> vec2<f32> {
  let keep = 1.0 - smoothstep(0.55, 1.5, k * pixel);
  return dir * (steep * cos(dot(p,dir) * k - t * speed)) * keep;
}

fn reflected_pine(p: vec2<f32>, r: vec3<f32>, tree: vec4<f32>) -> f32 {
  let at_crown = p + r.xz * (tree.z * 0.54 / max(0.25,r.y));
  let d = (at_crown-tree.xy)/tree.w;
  return 1.0 - smoothstep(0.25,1.0,dot(d,d));
}

@fragment
fn fragment(in: VertexOutput) -> @location(0) vec4<f32> {
  let p = in.world_position.xz;
  let t = water_clock.x;
  let gold = water_clock.y;
  let splash_t = water_clock.z;

  let depth = basin_depth(p);
  let depth_t = smoothstep(0.45, 1.65, depth);

  let warp = vec2<f32>(
    fbm(p * 0.72 + vec2<f32>(0.14 * t, -0.10 * t)),
    fbm(p * 0.78 + vec2<f32>(-0.11 * t, 0.15 * t) + vec2<f32>(5.2, 1.3)),
  );
  let swell = fbm(p * 1.05 + warp * 1.15 + vec2<f32>(0.08 * t, -0.12 * t));
  let micro = noise(p * 4.2 + warp * 2.2 + vec2<f32>(-0.35 * t, 0.28 * t));

  let pixel = max(length(dpdx(p)),length(dpdy(p)));
  let q = p + 0.95 * warp;
  let grad = slope(q,t,vec2<f32>(0.26,0.966),6.9,2.1,0.099,pixel)
    + slope(q,t,vec2<f32>(-0.32,0.947),12.3,3.7,0.069,pixel)
    + slope(q,t,vec2<f32>(0.62,0.785),19.8,4.4,0.069,pixel)
    + slope(q,t,vec2<f32>(-0.08,0.997),34.6,5.8,0.034,pixel);
  let n = normalize(vec3<f32>(-grad.x,1.0,-grad.y));
  let eye = normalize(vec3<f32>(water_clock.w, otter_pose.w, lantern_pose.w) - in.world_position.xyz);
  let sky_ray = reflect(-eye,n);
  let sun_direction = normalize(mix(vec3<f32>(0.32,0.71,-0.65),vec3<f32>(0.36,0.62,-0.71),gold));
  let facet = max(dot(n,normalize(sun_direction+eye)),0.0);
  let sun_lane = smoothstep(0.26,0.61,fbm(p*0.29 + vec2<f32>(0.0,t*0.014)));
  let breakup = noise(vec2<f32>(p.x*8.4,p.y*17.0) + warp*4.6 + vec2<f32>(-0.25*t,0.7*t));
  let liquid_glint = smoothstep(0.24,0.98,pow(facet,610.0)) * (0.24+0.76*smoothstep(0.27,0.72,breakup)) * (0.20 + 0.80*sun_lane) * (0.60+0.40*micro);
  let fresnel = 0.023 + 0.977*pow(1.0-max(dot(n,eye),0.0),5.0);
  let wooded = max(max(reflected_pine(p,sky_ray,pine_a),reflected_pine(p,sky_ray,pine_b)),
                   max(reflected_pine(p,sky_ray,pine_c),reflected_pine(p,sky_ray,pine_d)));
  let caust_uv = p * 1.68 + warp * 1.86 + grad*1.15 + vec2<f32>(0.035*t,-0.022*t);
  let caustics = caustic_net(caust_uv,t*0.56)*(1.0-0.6*depth_t)*smoothstep(0.31,0.66,swell);

  // Boat hull crisp graphic crescent outline + stern wake arcs
  let d = p - boat_pose.xy;
  let dir = vec2<f32>(cos(boat_pose.z), -sin(boat_pose.z));
  let boat = vec2<f32>(dot(d, dir), dot(d, vec2<f32>(-dir.y, dir.x)));
  let bow_taper = mix(1.0, 0.42, smoothstep(0.2, 1.85, boat.x));
  let hull_d = length(vec2<f32>(boat.x / 1.84, boat.y / (0.72 * bow_taper)));
  // Crisp thin stylized crescent foam hugging the skiff waterline
  let hull_rim = exp(-42.0 * abs(hull_d - 1.04)) * smoothstep(0.24, 0.58, micro);
  let stern_arc = exp(-46.0 * abs(hull_d - 1.24)) * (1.0 - smoothstep(-0.9, 0.1, boat.x)) * 0.75;

  let trail = max(-boat.x, 0.0);
  let spread = 0.52 + 0.17 * trail + 0.028 * trail * sin(trail*2.35-t*2.1) + 0.055*(warp.x-0.5);
  let wake_arm = exp(-28.0 * abs(abs(boat.y) - spread))
    * smoothstep(0.85, 1.55, trail) * exp(-0.42 * trail) * boat_pose.w;
  let wake = wake_arm * smoothstep(0.25,0.69,micro) * (0.50+0.50*cos(trail*6.4-t*3.6));

  // Bobber crisp graphic concentric ripple arcs + fish leap splash burst
  let fd_vec = p - float_pose.xy;
  let fd = length(fd_vec);
  let fd_ang = atan2(fd_vec.y, fd_vec.x);
  let bite_boost = float_pose.w;
  let ring_wave = sin(fd * mix(22.0, 28.0, bite_boost) - t * mix(4.8, 9.0, bite_boost));
  let arc_break = smoothstep(-0.35, 0.35, sin(fd_ang * 3.0 + fd * 4.0 - t * 1.4));
  let rings = smoothstep(0.76, 0.94, ring_wave) * arc_break * exp(-2.8 * fd) * float_pose.z * (0.24 + 0.76 * bite_boost);

  // Dramatic graphic white splash burst ring on fish leap / strike!
  let sp_r = 0.16 + splash_t * 0.72;
  let sp_ring = exp(-30.0 * abs(fd - sp_r)) * (1.0 - splash_t) * step(0.001, splash_t)
    * (0.45 + 0.55 * smoothstep(0.18, 0.65, sin(fd_ang * 7.0 + micro * 5.0)));
  let sp_outer = exp(-44.0 * abs(fd - (sp_r + 0.28))) * (1.0 - splash_t) * step(0.001, splash_t) * 0.72;

  // Active fighting fish surface swirl rings trailing behind the darting fish during reel
  let fight_ring = smoothstep(0.74, 0.94, sin(fd * 24.0 - t * 11.0)) * arc_break
    * exp(-1.9 * fd) * step(0.5, bite_boost) * 0.85;

  // Back-floating companion otter crisp white halo ripple
  let od = p - otter_pose.xy;
  let o_dist = length(od);
  let o_ang = atan2(od.y, od.x);
  let otter_rim = exp(-48.0 * abs(o_dist - 0.36)) * (0.45 + 0.55 * smoothstep(-0.2, 0.5, sin(o_ang * 2.0 + t * 1.5))) * 0.72;
  let otter_ring = smoothstep(0.80, 0.95, sin(o_dist * 20.0 - t * 3.8)) * exp(-3.4 * o_dist) * smoothstep(0.32, 0.45, o_dist) * 0.45;

  let trailing = (passing_wake(p, ripple_a) + passing_wake(p, ripple_b) + passing_wake(p, ripple_c));

  let day_tint = mix(vec3<f32>(0.006, 0.103, 0.091), vec3<f32>(0.002, 0.039, 0.052), depth_t);
  let dusk_tint = mix(vec3<f32>(0.020, 0.105, 0.149), vec3<f32>(0.007, 0.039, 0.082), depth_t);
  let base_tint = mix(day_tint, dusk_tint, gold) * (0.85 + 0.30 * swell);

  let l_dist = length(p - lantern_pose.xy);
  let lantern_pool = exp(-l_dist * 2.15) * lantern_pose.z;
  let lantern_core = exp(-l_dist * 4.2) * lantern_pose.z;
  let warm_glow = vec3<f32>(0.96, 0.58, 0.18) * (lantern_pool * 0.52)
    + vec3<f32>(1.26, 0.82, 0.30) * (lantern_core * 0.44);

  let caustic_col = mix(vec3<f32>(0.36, 0.68, 0.60), vec3<f32>(0.78, 0.66, 0.38), gold * 0.72);
  let sky = mix(vec3<f32>(0.27,0.48,0.56),vec3<f32>(0.035,0.112,0.103),wooded);
  let shore_dark = 1.0 - 0.33 * wooded;
  var col = base_tint * shore_dark + caustic_col * caustics * 0.17 + warm_glow
    + sky * (fresnel * 1.70 + 0.034 * (1.0 - n.y));

  let line_amt = clamp(hull_rim * 0.43 + stern_arc * 0.29 + wake + rings + fight_ring + sp_ring + sp_outer + trailing + otter_rim + otter_ring, 0.0, 1.0);
  let glint_amt = clamp(liquid_glint * 2.30, 0.0, 1.0);

  let line_col = mix(vec3<f32>(0.96, 1.00, 0.98), vec3<f32>(1.12, 0.98, 0.82), clamp(gold * 0.52 + lantern_pool, 0.0, 1.0));
  let glint_col = mix(vec3<f32>(1.42, 1.48, 1.40), vec3<f32>(1.78, 1.44, 0.82), clamp(gold * 0.78 + lantern_pool * 0.5, 0.0, 1.0));

  col = mix(col, line_col, line_amt * 0.90);
  col = mix(col, glint_col, glint_amt);

  let water_alpha = mix(0.29, 0.53, depth_t) + 0.042 * swell + 0.24 * wooded + 0.28*fresnel + lantern_pool * 0.16;
  let alpha = clamp(water_alpha + line_amt * 0.62 + glint_amt * 0.68, 0.16, 0.96);
  return vec4<f32>(col, alpha);
}
