import type { State } from './game.ts';
import { clamp, smooth } from './math.ts';
import { rigRotation, type Vec } from './rowing.ts';

export function swimStep(s: State, isWater: (x: number, z: number, margin: number) => boolean) {
  const t = s.frame / 30;
  const x = -2.03 + 0.49*Math.sin(t*0.71);
  const z = 1.35 + 0.42*Math.sin(t*0.54);
  const c = Math.cos(s.heading), h = Math.sin(s.heading);
  let dx = s.x + x*c + z*h - s.dogX, dz = s.z - x*h + z*c - s.dogZ;
  if (!isWater(s.dogX+dx, s.dogZ+dz, 0.34)) {
    dx = s.x - s.dogX;
    dz = s.z - s.dogZ;
  }
  const distance = Math.hypot(dx,dz);
  const desired = Math.atan2(-dz,dx);
  const course = Math.atan2(Math.sin(desired-s.dogYaw), Math.cos(desired-s.dogYaw));
  const impactAge = s.frame-s.impactAt;
  const listen = smooth((impactAge-3)/9)*(1-smooth((impactAge-17)/17));
  const turn = course*(1-listen) + clamp(s.dogListenYaw-s.dogYaw,-Math.PI,Math.PI)*listen;
  s.dogYaw += clamp(turn,-0.090,0.090)*smooth(distance/0.16);
  const advance = Math.min(0.093, distance*0.075) * (0.45+0.55*Math.max(0,Math.cos(turn)));
  const nx = s.dogX + advance*Math.cos(s.dogYaw), nz = s.dogZ - advance*Math.sin(s.dogYaw);
  if (isWater(nx,nz,0.30)) { s.dogX = nx; s.dogZ = nz; }
  s.dogStroke += 0.15 + advance*1.8;
}

export function dogPose(s: State) {
  const phase = s.dogStroke, yaw = s.dogYaw;
  const y = 0.001 + 0.014*Math.cos(phase*2-0.36);
  const roll = 0.055*Math.sin(phase);
  const pivot = (x: number, h: number, z: number): Vec => {
    const side = z*Math.cos(roll)+h*Math.sin(roll);
    return [s.dogX+x*Math.cos(yaw)+side*Math.sin(yaw),
      y+h*Math.cos(roll)-z*Math.sin(roll), s.dogZ-x*Math.sin(yaw)+side*Math.cos(yaw)];
  };
  const sinceImpact = s.frame-s.impactAt;
  const listen = smooth((sinceImpact-2)/7)*(1-smooth((sinceImpact-20)/21));
  const turn = clamp(s.dogListenYaw-yaw,-0.88,0.88);
  const glance = turn*listen + 0.12*Math.sin(phase*0.32);
  const paws = [-1,1].flatMap(side => [true,false].map(front => {
    const p = phase + (side<0 ? Math.PI : 0) + (front ? 0 : Math.PI+0.24);
    return { at: pivot(front ? 0.17 : -0.19, 0.037 + 0.035*Math.cos(p), side*0.111),
      rot: rigRotation(yaw, -side*(0.53+0.18*Math.cos(p)), (front ? 1.04 : 0.84)*Math.sin(p)) };
  }));
  return { at: pivot(0,0,0), rot: rigRotation(yaw,roll),
    head: pivot(0.215,0.167,0), headRot: rigRotation(yaw+glance,roll+0.105*listen,0.14 + 0.035*Math.cos(2*phase)+0.13*listen),
    tail: pivot(-0.29,0.078,0), tailRot: rigRotation(yaw+0.28*Math.sin(phase*1.55),roll),
    paws };
}
