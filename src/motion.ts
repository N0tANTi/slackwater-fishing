import type { State } from './game.ts';
import { clamp, FPS, smooth } from './math.ts';
import { floatHeight, paddle, rigRotation, strokePhase } from './rowing.ts';

export type V = [number, number, number];
const wave = Math.sin;

export function bodyPoint(s: State, x: number, y: number, z: number): V {
  const c = Math.cos(s.heading),
    h = Math.sin(s.heading);
  return [s.x + c * x + h * z, y, s.z - h * x + c * z];
}

export function quadBezier(p0: V, p1: V, p2: V, t: number): V {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    u * u * p0[2] + 2 * u * t * p1[2] + t * t * p2[2],
  ];
}

export interface CameraInfo {
  pos: V;
  lookAt: V;
  zoom: number;
  fov: number;
  focusDist: number;
}

export function getCamera(s: State): CameraInfo {
  const zoom = clamp(s.camZoom, 0, 1);
  const aimX = s.camX;
  const aimZ = s.camZ;
  // A fixed pitch lets the camera dolly toward the hands without a turn at the ends.
  const camZOff = 7.60 - 3.96 * zoom;
  const lookY = 0.12 + zoom * 0.38;
  const camY = lookY + camZOff * 0.98;
  return {
    pos: [aimX, camY, aimZ + camZOff],
    lookAt: [aimX, lookY, aimZ],
    zoom,
    fov: 0.665,
    focusDist: Math.hypot(camY - lookY, camZOff),
  };
}

/** Exact perspective projection from 3D Bevy world space to 1280x720 2D HUD pixels */
export function projectToScreen(world: V, cam: CameraInfo, width = 1280, height = 720): [number, number] {
  const fx = cam.lookAt[0] - cam.pos[0];
  const fy = cam.lookAt[1] - cam.pos[1];
  const fz = cam.lookAt[2] - cam.pos[2];
  const fl = Math.hypot(fx, fy, fz) || 1;
  const f: V = [fx / fl, fy / fl, fz / fl];

  // right = normalize(cross(forward, worldUp[0,1,0])) = (-f.z, 0, f.x)
  const rx = -f[2],
    rz = f[0];
  const rl = Math.hypot(rx, rz) || 1;
  const r: V = [rx / rl, 0, rz / rl];

  // up = cross(right, forward)
  const u: V = [
    r[1] * f[2] - r[2] * f[1],
    r[2] * f[0] - r[0] * f[2],
    r[0] * f[1] - r[1] * f[0],
  ];

  const dx = world[0] - cam.pos[0];
  const dy = world[1] - cam.pos[1];
  const dz = world[2] - cam.pos[2];

  const cx = dx * r[0] + dy * r[1] + dz * r[2];
  const cy = dx * u[0] + dy * u[1] + dz * u[2];
  const cz = Math.max(0.1, dx * f[0] + dy * f[1] + dz * f[2]);

  const tanHalf = Math.tan(cam.fov * 0.5);
  const aspect = width / height;
  const ndcX = cx / (cz * tanHalf * aspect);
  const ndcY = cy / (cz * tanHalf);

  return [(ndcX * 0.5 + 0.5) * width, (0.5 - ndcY * 0.5) * height];
}

export const RELEASE_TICK = 5;
export const CAST_TICKS = 28;

// A short leader swings back while the angler raises the rod.
export function attachedFloat(s: State, tip: V): V {
  const lag = 0.045 + 0.086*s.rodPitch;
  return [tip[0]-lag*Math.cos(s.heading), tip[1]-0.16, tip[2]+lag*Math.sin(s.heading)];
}

export function flightFraction(s: State) {
  return clamp((s.frame - s.since - RELEASE_TICK) / (CAST_TICKS - RELEASE_TICK), 0, 1);
}

export interface FishingKinematics {
  bob: number;
  roll: number;
  speed: number;
  isRowing: boolean;
  rowDeploy: number;
  rodLift: number;
  holdWeight: number;
  stroke: number;
  fisherYaw: number;
  boatSide: V;
  floatPos: V;
  fishPos: V;
  fishRot: V;
  fishTrail: V;
  splashOrigin: [number, number];
}

function evalWaitFish(s: State, age: number, boatSide: V): V {
  const dx = s.castX - boatSide[0];
  const dz = s.castZ - boatSide[2];
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len,
    uz = dz / len;
  const px = -uz,
    pz = ux;
  const u = smooth(age / Math.max(1, s.wait));
  const dist = (1 - u) * 1.55 + 0.14;
  const lateral = Math.sin(u * Math.PI * 1.5) * 0.48 * (1 - u);
  return [s.castX + ux * dist + px * lateral, -0.26 + 0.14 * u, s.castZ + uz * dist + pz * lateral];
}

function evalReelFish(s: State, age: number, reelVal: number, boatSide: V): V {
  const dx = s.castX - boatSide[0];
  const dz = s.castZ - boatSide[2];
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len,
    uz = dz / len;
  const px = -uz,
    pz = ux;
  const u = smooth(clamp(reelVal, 0, 1));
  const isChar = s.target === 'char';
  // Energetic S-curve darting fight underwater, tapering cleanly as the fish nears the boat gunwale
  const envelope = Math.sin(clamp(reelVal, 0, 1) * Math.PI);
  const lateralAmp = (isChar ? 0.92 : 0.70) * envelope + 0.12 * (1 - u);
  const sway =
    Math.sin(age * 0.25 + (isChar ? 0.9 : 0.0)) * lateralAmp +
    0.16 * Math.sin(age * 0.54) * (1 - u);
  const surge = Math.cos(age * 0.36) * 0.18 * envelope;
  const bx = s.castX + (boatSide[0] - s.castX) * u;
  const bz = s.castZ + (boatSide[2] - s.castZ) * u;
  const y = -0.06 + (0.055 * Math.sin(age * 0.65) - 0.03) * (1-u);
  return [bx + px * sway + ux * surge, y, bz + pz * sway + uz * surge];
}

export function getFishingKinematics(s: State, tip: V): FishingKinematics {
  const t = s.frame / FPS;
  const age = s.frame - s.since;
  const bob = floatHeight(s.frame);
  const roll = 0.015 * wave(t * 2.15);
  const speed = Math.min(1, Math.hypot(s.vx, s.vz) / 0.065);
  const rowDeploy = smooth(s.rowBlend);
  const rodLift = s.rodBlend;
  const holdWeight = smooth(s.holdBlend);
  const isRowing = rowDeploy > 0.01;
  const stroke = s.oarPhase;
  const workYaw = s.heading + 0.22 - 1.75 * rowDeploy;
  const fisherYaw = workYaw + Math.atan2(-Math.sin(workYaw), Math.cos(workYaw)) * holdWeight;

  // Exact water-surface landing spot beside starboard bow (continuous handoff from reel -> lift!)
  const boatSide = bodyPoint(s, 0.52, 0.0, 0.94);

  const restHeight = 0.064 + 0.015 * wave(t * 4.8);
  let floatPos: V = [s.castX, restHeight, s.castZ];
  if (s.phase === 'cast') {
    if (s.launch) {
      const u = flightFraction(s);
      const loft = 0.77 + 0.45*s.castPower;
      floatPos = lerpV(s.launch, [s.castX, 0.055, s.castZ], u);
      floatPos[1] += 4*loft*u*(1-u);
    } else {
      floatPos = attachedFloat(s, tip);
    }
  } else if (s.phase === 'wait') {
    // Keep downward momentum through contact, then let buoyancy damp the rebound.
    floatPos[1] = restHeight + Math.exp(-age/5.4) *
      ((0.055-restHeight)*Math.cos(age*0.64) - 0.120*Math.sin(age*0.64));
  }

  let fishPos: V = [s.castX, -0.25, s.castZ];
  let fishRot: V = [0, 0, 0];
  let fishTrail: V = [s.castX, 0, s.castZ];

  if (s.phase === 'wait') {
    fishPos = evalWaitFish(s, age, boatSide);
    const prev = evalWaitFish(s, Math.max(0, age - 1), boatSide);
    const yaw = Math.atan2(-(fishPos[2] - prev[2]), fishPos[0] - prev[0]);
    fishRot = [0, yaw + 0.08 * wave(t * 6), 0.05 * wave(t * 5)];
    fishTrail = prev;
  } else if (s.phase === 'bite') {
    const tap = s.target === 'smelt' ? 0.07 * Math.cos(age * 0.84)
      : s.target === 'char' ? 0.055 - 0.17 * smooth(age / 16) : 0.074 * Math.cos(age * 0.50);
    floatPos[1] = -0.012 + tap;
    const dx = s.castX - boatSide[0];
    const dz = s.castZ - boatSide[2];
    const baseYaw = Math.atan2(-dz, dx) + Math.PI;
    fishPos = [
      s.castX + 0.10 * Math.cos(age * 0.45),
      -0.11 + 0.04 * wave(age * 0.65),
      s.castZ + 0.10 * Math.sin(age * 0.45),
    ];
    fishRot = [0.08 * wave(age * 0.5), baseYaw + 0.35 * wave(age * 0.55), 0.25 * wave(age * 0.7)];
    fishTrail = [s.castX, 0, s.castZ];
  } else if (s.phase === 'reel') {
    fishPos = evalReelFish(s, age, s.reel, boatSide);
    const prev = evalReelFish(s, Math.max(0, age - 1.2), clamp(s.reel - 0.045, 0, 1), boatSide);
    const trailPt = evalReelFish(s, Math.max(0, age - 4.5), clamp(s.reel - 0.16, 0, 1), boatSide);
    const vx = fishPos[0] - prev[0];
    const vz = fishPos[2] - prev[2];
    const yaw = Math.hypot(vx, vz) > 0.002 ? Math.atan2(-vz, vx) : s.heading + Math.PI;
    fishRot = [0.14 * wave(age * 0.42), yaw, 0.38 * wave(age * 0.62)];
    // Red bobber stays right on the water surface tethered to the darting fish!
    floatPos = [fishPos[0], 0.028 + 0.032 * wave(age * 0.75), fishPos[2]];
    fishTrail = trailPt;
  } else if (s.phase === 'lift') {
    // Seamless parabolic leap from exact boatSide surface -> right into fisherman's cupped hands!
    const u = smooth(age / 21);
    const holdTarget = heldFish(s,fisherYaw,bob);
    fishPos = [
      boatSide[0] + (holdTarget[0] - boatSide[0]) * u,
      -0.06 + (holdTarget[1] + 0.06) * u + (s.target === 'smelt' ? 0.24 : 0.35) * Math.sin(u * Math.PI),
      boatSide[2] + (holdTarget[2] - boatSide[2]) * u,
    ];
    floatPos = [fishPos[0],fishPos[1]+0.055,fishPos[2]];
    const pitch = 0.48 * Math.cos(u * Math.PI) * (1 - u) + 0.08 * u;
    const yaw = Math.atan2(-(holdTarget[2] - boatSide[2]), holdTarget[0] - boatSide[0]);
    const turn = fisherYaw - 0.14 - yaw;
    fishRot = [0.16 * wave(age * 0.5) * (1-u), yaw + Math.atan2(Math.sin(turn),Math.cos(turn)) * u, pitch];
    fishTrail = boatSide;
  }

  const splashOrigin: [number, number] =
    s.phase === 'lift'
      ? [boatSide[0], boatSide[2]]
      : s.phase === 'reel'
        ? [fishPos[0], fishPos[2]]
        : [s.castX, s.castZ];

  return {
    bob,
    roll,
    speed,
    isRowing,
    rowDeploy,
    rodLift,
    holdWeight,
    stroke,
    fisherYaw,
    boatSide,
    floatPos,
    fishPos,
    fishRot,
    fishTrail,
    splashOrigin,
  };
}

export function floatAtRod(s: State, k: FishingKinematics, tip: V): V {
  const stowed = attachedFloat(s,tip);
  const age = s.frame-s.since;
  if (s.phase === 'lift') return lerpV(k.floatPos,stowed,smooth((age-10)/11));
  if (s.phase === 'miss' && s.retractFrom) return lerpV(s.retractFrom,stowed,smooth(age/12));
  if (s.phase === 'row' || s.phase === 'aim' || s.phase === 'catch') return stowed;
  if (s.phase === 'cast' && !s.launch) return stowed;
  return k.floatPos;
}

function fromJoint(origin: V, yaw: number, pitch: number, x: number, y: number, z: number): V {
  const cz = z*Math.cos(pitch) + y*Math.sin(pitch);
  return [origin[0] + x*Math.cos(yaw) + cz*Math.sin(yaw),
    origin[1] + y*Math.cos(pitch) - z*Math.sin(pitch),
    origin[2] - x*Math.sin(yaw) + cz*Math.cos(yaw)];
}

export function heldFish(s: State, yaw: number, bob: number): V {
  return fromJoint(bodyPoint(s,-0.18,0.416+bob,0), yaw, 0, 0, 0.410, 0.327);
}

export interface ArmIK {
  sign: -1 | 1;
  shoulderWorld: V;
  elbowWorld: V;
  handWorld: V;
}

function lerpV(a: V, b: V, t: number): V {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function solveTwoBoneIK(shoulder: V, target: V, L1: number, L2: number, bendHint: V): V {
  const dx = target[0] - shoulder[0];
  const dy = target[1] - shoulder[1];
  const dz = target[2] - shoulder[2];
  const rawD = Math.hypot(dx, dy, dz) || 0.001;
  const d = clamp(rawD, 0.06, L1 + L2 - 0.006);
  const ux = dx / rawD,
    uy = dy / rawD,
    uz = dz / rawD;

  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));

  const dot = bendHint[0] * ux + bendHint[1] * uy + bendHint[2] * uz;
  let bx = bendHint[0] - dot * ux;
  let by = bendHint[1] - dot * uy;
  let bz = bendHint[2] - dot * uz;
  const bl = Math.hypot(bx, by, bz) || 1;
  bx /= bl;
  by /= bl;
  bz /= bl;

  return [shoulder[0] + ux * a + bx * h, shoulder[1] + uy * a + by * h, shoulder[2] + uz * a + bz * h];
}

export function getUnifiedCharacterRig(s: State, k: FishingKinematics, activeRodHand: V, activeRodCtrl: V, activeRodTip: V) {
  const { rowDeploy, rodLift, holdWeight, fisherYaw, bob } = k;
  const phase = strokePhase(k.stroke);
  const hip = bodyPoint(s,-0.18,0.416+bob,0);
  const seatYaw = s.heading - 1.44;
  const castAge = s.frame - s.since;
  const follow = s.phase === 'cast' ? Math.sin(Math.PI*smooth(castAge/18)) : 0;
  const torsoPitch = (0.024 + 0.25*Math.cos(phase - 0.22)*s.rowDirection) * rowDeploy
    + (0.045 + 0.080*s.lineLoad - 0.18*s.rodPitch + 0.19*follow)*(1-rowDeploy);
  const torsoYaw = fisherYaw - 0.12*s.rodPitch + 0.13*follow + (0.045*Math.sin(phase) + 0.080*s.steerEffort)*rowDeploy;
  const neck = fromJoint(hip,torsoYaw,torsoPitch,0,0.445,0.009);
  const headYaw = fisherYaw + (1-rowDeploy)*(1-holdWeight)*0.18 + (0.22 + 0.085*Math.sin(phase-0.38))*rowDeploy;
  const presentation = s.phase === 'catch' ? smooth((s.frame-s.since-4)/23) : 0;
  const headPitch = -0.080 + 0.27*torsoPitch + 0.11*s.lineLoad - 0.13*rowDeploy - 0.14*presentation;

  const eyeLine = fromJoint(neck,headYaw,headPitch,0,0.159*1.24,0);
  const blinkPhase = ((s.frame+63)%127);
  const eyeOpen = 1 - 0.90*Math.sin(Math.PI*clamp(blinkPhase/5.4,0,1))**2;
  const oarL = paddle(s,-1), oarR = paddle(s,1);
  const stowedButt = bodyPoint(s, -0.055, 0.505 + bob, 0.30);
  const stowedTip = bodyPoint(s, 1.36, 0.471 + bob, 0.38);
  const rodRaise = smooth((rodLift-0.19)/0.81);
  const handGrab = smooth(rodLift/0.78);
  const pickup = (a: V,b: V,h: number): V => {
    const p = lerpV(a,b,rodRaise);
    p[1] += h*Math.sin(Math.PI*rodRaise);
    return p;
  };
  const rodButtWorld = pickup(stowedButt,activeRodHand,0.044);
  const rodCtrlWorld = pickup(lerpV(stowedButt,stowedTip,0.5),activeRodCtrl,0.070);
  const rodTipWorld = pickup(stowedTip,activeRodTip,0.094);

  const grip = lerpV(rodButtWorld,rodCtrlWorld,0.16);
  const dx = rodCtrlWorld[0]-rodButtWorld[0], dz = rodCtrlWorld[2]-rodButtWorld[2];
  const len = Math.hypot(dx,dz) || 1;
  const alongX = dx/len, alongZ = dz/len;
  const spindle: V = [grip[0]-alongZ*0.050,grip[1]-0.052,grip[2]+alongX*0.050];
  const hub: V = [spindle[0]-alongZ*0.060,spindle[1],spindle[2]+alongX*0.060];
  const crank: V = [hub[0]+alongX*0.045*Math.sin(s.reelTurn), hub[1]+0.045*Math.cos(s.reelTurn),
    hub[2]+alongZ*0.045*Math.sin(s.reelTurn)];
  const turningHand: V = [crank[0]-alongZ*0.022,crank[1],crank[2]+alongX*0.022];
  const gripFollow = rowDeploy;
  const spread = s.target === 'smelt' ? 0.079 : 0.128;
  const buildArm = (sign: -1 | 1, oarGrip: V): ArmIK => {
    const shoulderWorld = fromJoint(hip,torsoYaw,torsoPitch,0.169*sign,0.376,0.005);
    const rest = fromJoint(hip,torsoYaw,torsoPitch,sign*0.107,0.19,0.19);
    const gripWeight = sign === 1 ? handGrab : smooth(rodLift);
    const fishing = lerpV(rest,sign===1 ? rodButtWorld : turningHand,gripWeight);
    const palm = fromJoint(hip,fisherYaw,0,sign*spread,0.355,0.314);
    const reach = sign===1 ? smooth((holdWeight-0.21)/0.79) : smooth(holdWeight/0.80);
    const handWorld = lerpV(lerpV(fishing,oarGrip,gripFollow),palm,reach);
    handWorld[1] += Math.sin(Math.PI*gripFollow)*0.034;
    const bendHint = fromJoint([0,0,0],torsoYaw,0,sign*0.65,-0.68,-0.46);
    const elbowWorld = solveTwoBoneIK(shoulderWorld,handWorld,0.293,0.303,bendHint);
    return {sign,shoulderWorld,elbowWorld,handWorld};
  };
  return { rowDeploy, hip, seatYaw, neck, eyeLine, eyeOpen, torsoRotation: rigRotation(torsoYaw,torsoPitch),
    headRotation: rigRotation(headYaw,headPitch), oars: [oarL,oarR],
    arms: [buildArm(-1,oarL.gripWorld),buildArm(1,oarR.gripWorld)],
    rodButtWorld,rodCtrlWorld,rodTipWorld,grip,spindle,hub,crank };
}

export function anglerFrame(s: State) {
  const bob = floatHeight(s.frame);
  // Draw the grip towards the chest under load, then let it travel forward as the rod lowers.
  const hand = bodyPoint(s, 0.078 - 0.154*s.rodPitch, 0.710 + bob + 0.165*s.rodPitch, 0.191 + 0.045*s.lineLoad);
  const lift = s.rodPitch;
  const baseTip = bodyPoint(s, 0.64 - 1.01 * lift, 1.28 + bob + 0.65 * lift, 0.99 - 0.74 * lift);
  // First pass to obtain real-time fighting fish & bobber kinematics
  const k = getFishingKinematics(s, baseTip);

  // Rod bends dynamically directly toward the fighting fish's real-time water position!
  const tension = s.lineLoad;
  const pullTarget = s.phase === 'reel' ? k.fishPos : [s.castX, 0, s.castZ];
  const tip: V = [
    baseTip[0] + (pullTarget[0] - baseTip[0]) * 0.16 * tension,
    baseTip[1] - 0.34 * tension,
    baseTip[2] + (pullTarget[2] - baseTip[2]) * 0.16 * tension,
  ];
  const castAge = s.frame-s.since;
  const flex = s.phase === 'cast' ? 0.22*Math.sin(castAge*0.53)*Math.exp(-castAge/5.7) : 0;
  const rodCtrl: V = [
    (hand[0] + tip[0]) * 0.5 + (baseTip[0] - tip[0]) * 0.32,
    (hand[1] + tip[1]) * 0.5 + flex + 0.26 * (0.4 + tension),
    (hand[2] + tip[2]) * 0.5 + (baseTip[2] - tip[2]) * 0.32,
  ];

  const rig = getUnifiedCharacterRig(s, k, hand, rodCtrl, tip);
  return { k, rig };
}
