import type { State } from './game.ts';

export type Vec = [number, number, number];
export type OarMark = [number, number, number];
const ease = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

export function floatHeight(frame: number) {
  return 0.024 * Math.sin(frame * 2.4 / 30) + 0.010 * Math.sin(frame * 3.7 / 30);
}

// Model.rotation uses XYZ. Build yaw about the lake's vertical first, then pitch and feather locally.
export function rigRotation(yaw: number, pitch: number, twist = 0): Vec {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const ct = Math.cos(twist), st = Math.sin(twist), m02 = sy * cp;
  if (Math.hypot(sp, cy * cp) < 1e-7) {
    return [Math.atan2(sy * st + cy * sp * ct, cp * ct), Math.asin(Math.max(-1, Math.min(1,m02))), 0];
  }
  return [Math.atan2(sp,cy*cp), Math.asin(Math.max(-1,Math.min(1,m02))),
    Math.atan2(cy*st-sy*sp*ct,cy*ct+sy*sp*st)];
}

export function strokePhase(phase: number) {
  return phase + 0.35 * (1 - Math.cos(phase));
}

export function paddle(s: State, sign: -1 | 1) {
  const deploy = ease(s.rowBlend);
  const a = strokePhase(s.oarPhase) + sign * 0.035;
  const immersion = ease((Math.sin(a) + 0.20) / 0.68);
  const drive = s.rowDirection * (0.59 - 0.17 * sign * s.steerEffort);
  const sweep = -1.28 + (1.28 + drive * Math.cos(a)) * deploy;
  const dip = 0.11 + (-0.14 + 0.70 * immersion - 0.11) * deploy - Math.sin(Math.PI * deploy) * 0.14;
  const feather = sign * deploy * (0.12 + 1.16 * immersion);
  const yaw = s.heading + (sign > 0 ? sweep : Math.PI - sweep);
  const cs = Math.cos(s.heading), sn = Math.sin(s.heading);
  const pivotWorld: Vec = [s.x - 0.39*cs + sign*0.66*sn, 0.427 + floatHeight(s.frame),
    s.z + 0.39*sn + sign*0.66*cs];
  const axis: Vec = [Math.sin(yaw)*Math.cos(dip), -Math.sin(dip), Math.cos(yaw)*Math.cos(dip)];
  const onShaft = (distance: number): Vec => [pivotWorld[0]+distance*axis[0],pivotWorld[1]+distance*axis[1],pivotWorld[2]+distance*axis[2]];
  const bladeWorld = onShaft(0.88);
  return { sign, pivotWorld, gripWorld: onShaft(-0.37), bladeWorld, rotation: rigRotation(yaw,dip,feather),
    inWater: deploy > 0.65 && bladeWorld[1] < 0.015 };
}
