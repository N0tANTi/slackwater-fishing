import bevy_pbr::render::forward_io::VertexOutput;

@group(constants::MATERIAL_BIND_GROUP) @binding(0) var<uniform> water_clock: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(1) var<uniform> boat_pose: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(2) var<uniform> float_pose: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(3) var<uniform> ripple_a: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(4) var<uniform> ripple_b: vec4<f32>;
@group(constants::MATERIAL_BIND_GROUP) @binding(5) var<uniform> ripple_c: vec4<f32>;
struct DogSurface { pose: vec4<f32>, left: vec4<f32>, right: vec4<f32> }
@group(constants::MATERIAL_BIND_GROUP) @binding(6) var<uniform> dog_surface: DogSurface;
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

// A blade sheds a short-lived patch of ripples at its exit point; the boat can glide away.
fn blade_ripple(p: vec2<f32>, mark: vec4<f32>, texture_noise: f32) -> f32 {
  let rel = (p - mark.xy) * vec2<f32>(0.91,1.06);
  let r = length(rel) + 0.035*(texture_noise-0.5);
  let front = 0.08 + 0.52*mark.z;
  let edge = exp(-26.0*abs(r-front)) + 0.28*exp(-32.0*abs(r-front+0.11));
  return mark.w*mark.w * smoothstep(0.0,0.13,mark.z) * edge * smoothstep(0.17,0.70,texture_noise);
}

// Each little crescent stays at the place where a forepaw crossed the surface.
fn paw_ripple(p: vec2<f32>, mark: vec4<f32>, side: f32) -> f32 {
  let d = (p-mark.xy)*vec2<f32>(0.95,1.08);
  let radius = 0.026+0.255*mark.z;
  let r = length(d);
  let arc = 0.55+0.45*sin(atan2(d.y,d.x)*2.0+side);
  let crest = exp(-100.0*abs(r-radius));
  let echo = smoothstep(0.18,0.31,mark.z)*exp(-115.0*abs(r-radius+0.052));
  return (crest+0.27*echo)*arc*mark.w*smoothstep(0.0,0.080,mark.z);
}

// Wave trains of different length. Fade the steep short waves at their pixel footprint.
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
  // Longer swell changes the horizon reflected by each patch. Capillary waves break
  // its sun path into many short strokes, narrowing the crests as the wind eases.
  let gust = noise(p*0.41 + vec2<f32>(-0.042*t,0.027*t));
  let q = p + 0.82*warp + vec2<f32>(0.27*sin(p.y*1.17-t*0.31),0.17*sin(p.x*1.09+t*0.22));
  let long_slope = slope(q,t,vec2<f32>(0.93,0.368),1.7,1.55,0.103,pixel)
    + slope(q,t,vec2<f32>(-0.28,0.96),3.55,2.24,0.119,pixel);
  let capillary = slope(q,t,vec2<f32>(0.19,0.982),10.7,3.64,0.101,pixel)
    + slope(q,t,vec2<f32>(-0.24,0.971),19.4,5.42,0.069,pixel)
    + slope(q,t,vec2<f32>(0.39,0.921),32.8,7.05,0.045,pixel)
    + slope(q,t,vec2<f32>(-0.12,0.993),50.1,8.44,0.027,pixel);
  let crossing = slope(q,t,vec2<f32>(0.80,0.60),12.7,3.9,0.079,pixel)
    + slope(q,t,vec2<f32>(0.71,-0.704),25.2,6.19,0.047,pixel);
  let grad = crossing * (0.32+gust) + long_slope + capillary * (0.51+0.73*gust);
  let n = normalize(vec3<f32>(-grad.x,1.0,-grad.y));
  let eye = normalize(vec3<f32>(water_clock.w, dog_surface.pose.w, lantern_pose.w) - in.world_position.xyz);
  let sky_ray = reflect(-eye,n);
  let sun_direction = normalize(mix(vec3<f32>(0.16,0.68,-0.72),vec3<f32>(0.23,0.59,-0.78),gold));
  let half_vec = normalize(sun_direction+eye);
  let miss = grad + half_vec.xz/max(half_vec.y,0.01);
  let facet = exp(-dot(miss,miss)*680.0);
  let crest_phase = dot(q,vec2<f32>(3.6,34.1))-t*6.3 + 2.1*micro;
  let crest = sin(crest_phase);
  let aa = clamp(fwidth(crest),0.07,0.50);
  let broken_sun = smoothstep(0.18-aa,0.60+aa,crest) * (0.28+0.72*micro);
  let sun_tip = smoothstep(0.25,0.91,facet) * (0.26+1.68*broken_sun);
  // Only a few tilted facets reflect the two pale openings in the winter sky.
  let gap1 = normalize(eye + normalize(vec3<f32>(-0.51,0.64,-0.64)));
  let gap2 = normalize(eye + normalize(vec3<f32>(0.64,0.57,-0.52)));
  let g1 = grad + gap1.xz / gap1.y;
  let g2 = grad + gap2.xz / gap2.y;
  let gap_light = max(exp(-dot(g1,g1)*950.0),0.72*exp(-dot(g2,g2)*1060.0));
  let liquid_glint = sun_tip + 0.080*facet + gap_light * (0.26+1.16*broken_sun) * (1.0-0.56*gold);
  // Broader skylight survives between the bright peaks, with both a pale and a dark side.
  let sky_band = exp(-dot(miss*vec2<f32>(2.0,1.0),miss)*28.0);
  let sky_ripple = sky_band * (0.48+0.52*crest) * (0.45+0.55*gust);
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
  let hull_rim = exp(-56.0 * abs(hull_d - 1.02 - 0.019*(micro-0.5))) * smoothstep(0.42, 0.78, micro);
  let stern_arc = exp(-46.0 * abs(hull_d - 1.24)) * (1.0 - smoothstep(-0.9, 0.1, boat.x)) * boat_pose.w * 0.36;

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

  // Two wavefronts start at contact. The second follows the returning float.
  let sp_r = 0.042 + 0.82*splash_t - 0.19*splash_t*splash_t;
  let ripple_edge = fd + 0.008*sin(3.0*fd_ang+t*1.1) + 0.005*sin(7.0*fd_ang);
  let fade = (1.0-splash_t) * smoothstep(0.0,0.045,splash_t);
  let sp_ring = exp(-39.0*abs(ripple_edge-sp_r))*fade
    * (0.56+0.44*smoothstep(-0.35,0.55,sin(3.0*fd_ang+micro*3.0)));
  let sp_outer = exp(-52.0*abs(ripple_edge-(sp_r-0.135)))*fade*smoothstep(0.19,0.33,splash_t)*0.49;

  // Active fighting fish surface swirl rings trailing behind the darting fish during reel
  let fight_ring = smoothstep(0.74, 0.94, sin(fd * 24.0 - t * 11.0)) * arc_break
    * exp(-1.9 * fd) * step(0.5, bite_boost) * 0.85;

  // Shoulder bow wave and a broken V behind the paddling pup.
  let od = p - dog_surface.pose.xy;
  let forward = vec2<f32>(cos(dog_surface.pose.z),-sin(dog_surface.pose.z));
  let along = dot(od,forward);
  let side = dot(od,vec2<f32>(-forward.y,forward.x));
  let shoulder = length(vec2<f32>((along-0.060)*0.63,side));
  let dog_rim = exp(-62.0*abs(shoulder-0.172))*smoothstep(-0.18,0.18,along)*0.77;
  let behind = max(-along,0.0);
  let arm = exp(-42.0*abs(abs(side)-(0.132+0.28*behind)));
  let dog_ring = arm*smoothstep(0.03,0.18,behind)*exp(-2.6*behind)*(0.54+0.46*cos(13.0*behind-t*5.8));

  let paw_rings = paw_ripple(p,dog_surface.left,1.0)+paw_ripple(p,dog_surface.right,-1.0);
  let wet_fur = 1.0-smoothstep(0.83,1.16,length(vec2<f32>((along+0.035)/0.36,side/0.165)));
  let trailing = 0.44*(blade_ripple(p,ripple_a,micro)+blade_ripple(p,ripple_b,micro)) + 0.40*passing_wake(p,ripple_c);

  let day_tint = mix(vec3<f32>(0.006, 0.103, 0.091), vec3<f32>(0.002, 0.039, 0.052), depth_t);
  let dusk_tint = mix(vec3<f32>(0.020, 0.105, 0.149), vec3<f32>(0.007, 0.039, 0.082), depth_t);
  let base_tint = mix(day_tint, dusk_tint, gold) * (0.85 + 0.30 * swell) * (1.0-0.14*wet_fur);

  let l_dist = length(p - lantern_pose.xy);
  let lantern_pool = exp(-l_dist * 2.15) * lantern_pose.z;
  let lantern_core = exp(-l_dist * 4.2) * lantern_pose.z;
  let warm_glow = vec3<f32>(0.96, 0.58, 0.18) * (lantern_pool * 0.52)
    + vec3<f32>(1.26, 0.82, 0.30) * (lantern_core * 0.44);

  let caustic_col = mix(vec3<f32>(0.36, 0.68, 0.60), vec3<f32>(0.78, 0.66, 0.38), gold * 0.72);
  let sky = mix(vec3<f32>(0.27,0.48,0.56),vec3<f32>(0.035,0.112,0.103),wooded);
  let shore_dark = 1.0 - 0.33 * wooded;
  var col = base_tint * shore_dark * (0.86 + 0.20*swell) + caustic_col * caustics * 0.090 + warm_glow
    + sky * (fresnel * 1.70 + 0.034 * (1.0 - n.y));

  col += mix(vec3<f32>(0.044,0.092,0.102),vec3<f32>(0.15,0.13,0.097),gold)*sky_ripple;
  let line_amt = clamp(hull_rim * 0.17 + stern_arc * 0.18 + wake + rings + fight_ring + sp_ring + sp_outer + trailing + dog_rim * 0.37 + dog_ring * 0.38 + paw_rings * 0.82, 0.0, 1.0);
  let glint_amt = clamp(liquid_glint,0.0,1.0);

  let line_col = mix(vec3<f32>(0.96, 1.00, 0.98), vec3<f32>(1.12, 0.98, 0.82), clamp(gold * 0.52 + lantern_pool, 0.0, 1.0));
  let glint_col = mix(vec3<f32>(1.42, 1.48, 1.40), vec3<f32>(1.78, 1.44, 0.82), clamp(gold * 0.78 + lantern_pool * 0.5, 0.0, 1.0));

  col = mix(col, line_col, line_amt * 0.90);
  col += glint_col * (glint_amt*1.63 + 0.056*sky_ripple);

  let water_alpha = mix(0.31, 0.55, depth_t) + 0.042 * swell + 0.24 * wooded + 0.28*fresnel + lantern_pool * 0.16;
  let alpha = clamp(water_alpha + 0.25*wet_fur + line_amt * 0.62 + glint_amt * 0.66 + 0.05*sky_ripple, 0.16, 0.96);
  return vec4<f32>(col, alpha);
}
