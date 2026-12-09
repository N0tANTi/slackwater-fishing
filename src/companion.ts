import type { State } from './game.ts';
import { clamp, smooth } from './math.ts';
import { rigRotation, type Vec } from './rowing.ts';

export type PawMark = [number, number, number];

export function swimStep(s: State, old: State, isWater: (x: number, z: number, margin: number) => boolean) {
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
  // A few beats after the sound the eyes and muzzle lead; the body turns later.
  const listen = smooth((impactAge-8)/14)*(1-smooth((impactAge-42)/26));
  const azimuth = Math.atan2(s.dogZ-s.castZ,s.castX-s.dogX);
  const relative = azimuth-s.dogYaw;
  const shortest = Math.atan2(Math.sin(relative),Math.cos(relative));
  // Preserve the chosen side when a splash comes from directly astern.
  const bearing = Math.abs(shortest)>2.78 ? Math.sign(s.dogListenYaw-s.dogYaw || 1)*Math.abs(shortest) : shortest;
  const turn = course*(1-listen) + bearing*listen;
  s.dogYaw += clamp(turn*0.17,-0.076,0.076)*Math.max(smooth(distance/0.16),listen);
  const focus = smooth((impactAge-4)/7)*(1-smooth((impactAge-43)/23));
  const target = clamp(bearing,-1.05,1.05)*focus;
  s.dogGlanceV += 0.094*(target-s.dogGlance)-0.51*s.dogGlanceV;
  s.dogGlance += s.dogGlanceV;
  const advance = Math.min(0.093, distance*0.075) * (0.45+0.55*Math.max(0,Math.cos(turn)));
  const nx = s.dogX + advance*Math.cos(s.dogYaw), nz = s.dogZ - advance*Math.sin(s.dogYaw);
  if (isWater(nx,nz,0.30)) { s.dogX = nx; s.dogZ = nz; }
  s.dogStroke += 0.15 + advance*1.8;
  for (const side of [-1,1] as const) {
    const before = pawPose(old,side,true).toe, after = pawPose(s,side,true).toe;
    if (before[1]>0 && after[1]<=0) {
      const k = before[1]/(before[1]-after[1]);
      s.dogPawMarks = [...s.dogPawMarks];
      s.dogPawMarks[side===-1?0:1]=[before[0]+k*(after[0]-before[0]),before[2]+k*(after[2]-before[2]),s.frame-1+k];
    }
  }
}

const bodyRoll = (s: State) => 0.037*Math.sin(s.dogStroke);
function dogPoint(s: State,x: number,h: number,z: number): Vec {
  const yaw=s.dogYaw, roll=bodyRoll(s);
  const lateral=z*Math.cos(roll)+h*Math.sin(roll);
  return [s.dogX+x*Math.cos(yaw)+lateral*Math.sin(yaw),
    -0.125+0.008*Math.cos(s.dogStroke*2-.36)+h*Math.cos(roll)-z*Math.sin(roll),
    s.dogZ-x*Math.sin(yaw)+lateral*Math.cos(yaw)];
}

export function pawPose(s: State,side: -1|1,front: boolean) {
  const p=s.dogStroke+(side<0?Math.PI:0)+(front?0:Math.PI+.24);
  const at=dogPoint(s,front?.172:-.19,front?.160+.026*Math.cos(p-.18):.033,side*(front?.112:.105));
  const sweep=(front?.08:-.28)+(front?1.24:.83)*Math.cos(p);
  const bank=-side*(.57+.15*Math.cos(p));
  // The cream toe on dog-paw.glb is centred at (+.012, -.130, 0).
  const x=.012*Math.cos(sweep)+.130*Math.sin(sweep), y=.012*Math.sin(sweep)-.130*Math.cos(sweep);
  const z=y*Math.sin(bank);
  const toe: Vec=[at[0]+x*Math.cos(s.dogYaw)+z*Math.sin(s.dogYaw),at[1]+y*Math.cos(bank),
    at[2]-x*Math.sin(s.dogYaw)+z*Math.cos(s.dogYaw)];
  return {at,rot:rigRotation(s.dogYaw,bank,sweep),toe};
}

export function dogPose(s: State) {
  const phase = s.dogStroke, yaw = s.dogYaw, roll=bodyRoll(s);
  const pivot = (x:number,h:number,z:number) => dogPoint(s,x,h,z);
  const sinceImpact = s.frame-s.impactAt;
  const listen = smooth((sinceImpact-4)/12)*(1-smooth((sinceImpact-41)/24));
  const glance = s.dogGlance + 0.065*Math.sin(phase*0.32)*(1-listen);
  const paws = ([-1,1] as const).flatMap(side=>[pawPose(s,side,true),pawPose(s,side,false)]);
  return { at: pivot(0,0,0), rot: rigRotation(yaw,roll),
    head: pivot(0.193,0.226,0), headRot: rigRotation(yaw+glance,roll+0.058*listen,0.16 + 0.023*Math.cos(2*phase)+0.062*listen),
    tail: pivot(-0.29,0.071,0), tailRot: rigRotation(yaw+0.24*Math.sin(phase*1.55),roll+0.37,0.12),
    paws };
}
