import { openWater, type Species, type State } from './game.ts';
import { clamp, FPS, smooth } from './math.ts';
import { rigRotation, type Vec } from './rowing.ts';

type Point = [number, number];
interface Habitat {
  name: string;
  kind: Species;
  count: number;
  path: Point[];
  seconds: number;
  offset: number;
}

// Closed cubic courses cross the open channels. Schools use the same bend with a
// slight delay, instead of rotating a rigid formation about a common centre.
function course(path: Point[], phase: number): Point {
  const pos = ((phase % 1 + 1) % 1) * path.length;
  const i = Math.floor(pos), t = pos-i;
  const at = (offset: number) => path[(i+offset+path.length)%path.length];
  const a=at(-1), b=at(0), c=at(1), d=at(2);
  const axis = (k: 0|1) => 0.5*((2*b[k])+(-a[k]+c[k])*t+
    (2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t);
  return [axis(0),axis(1)];
}

const habitats: Habitat[] = [];
function channel(name: string, kind: Species, count: number, center: Point, spread: Point, angle: number, seconds: number, offset: number) {
  // Use different channel sizes around the ice. Keep space for the outside
  // member, its tail and the short sideways dodge following a splash.
  const bends: Point[]=[[-1,-.15],[-.47,-.70],[.20,-.53],[.82,-.77],[1,.09],[.42,.69],[-.20,.43],[-.79,.67]];
  const c=Math.cos(angle), h=Math.sin(angle);
  for(let scale=1;scale>=0.30;scale*=0.83) {
    const path: Point[]=bends.map(([x,z])=>[center[0]+scale*(spread[0]*x*c-spread[1]*z*h),
      center[1]+scale*(spread[0]*x*h+spread[1]*z*c)]);
    if(Array.from({length:80},(_,i)=>course(path,i/80)).every(([x,z])=>openWater(x,z,0.67))) {
      habitats.push({name,kind,count,path,seconds:seconds*Math.sqrt(scale),offset});
      return;
    }
  }
}

// The three central passages are visible from the first fishing seat.
channel('silver-run','smelt',6,[1.3,1.18],[3.6,1.34],-.22,18,.12);
channel('copper-pair','char',3,[2.8,.13],[2.5,1.46],.51,16,.64);
channel('parr-turn','yamame',3,[3.65,-2.56],[2.80,1.22],-.20,16,.27);
channel('east-shoal','smelt',5,[6.2,-2.88],[2.48,1.56],.32,15,.82);
channel('deep-channel','char',2,[6.18,-4.36],[2.40,1.19],-.25,19,.48);
channel('amber-crossing','char',2,[1.94,-1.24],[2.85,1.42],-.72,17,.24);
channel('birch-bank','yamame',2,[-1.66,-.70],[1.80,1.17],-.39,15,.74);
channel('south-channel','yamame',3,[-.65,5.85],[2.77,1.84],.22,19,.26);
channel('west-reach','smelt',4,[-9.8,-1.64],[2.70,1.65],-.40,17,.46);
channel('north-reach','char',3,[.15,-9.38],[2.96,1.78],.13,20,.23);
channel('outer-east','yamame',3,[9.71,4.46],[2.65,1.79],-.58,19,.57);
channel('south-reach','smelt',4,[-.73,10.2],[2.75,1.34],-.20,16,.12);

// Surge is the fraction of cruising speed gained during a kick and lost on the
// glide. Trout dart and coast, char cruise in longer turns, smelt pulse in a school.
const swimming = {
  smelt:  { surge: 0.48, tempo: 1.24, tailBeat: 8.2, depth: 0.096, dive: 0.018, size: 0.46 },
  yamame: { surge: 0.82, tempo: 1.43, tailBeat: 7.1, depth: 0.122, dive: 0.074, size: 0.59 },
  char:   { surge: 0.24, tempo: 0.61, tailBeat: 4.9, depth: 0.143, dive: 0.045, size: 0.62 },
};

function swimmer(h: Habitat, i: number, s: State, t: number): Vec {
  const style = swimming[h.kind];
  const cycle = t * style.tempo + h.offset * 8 - i * 0.23;
  const lag = Math.floor((i + 1) / 2) * 0.047 + (i % 2) * 0.021;
  const stride = t + style.surge * Math.sin(cycle) / style.tempo;
  const phase = stride / h.seconds + h.offset - lag;
  const p = course(h.path, phase), q = course(h.path, phase + 0.0008);
  const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz) || 1;

  const lane = i === 0 ? 0 : (i % 2 === 0 ? -1 : 1) * (0.25 + 0.072 * Math.floor(i / 2));
  const age = t - s.impactAt / FPS;
  const startled = smooth((age - 0.04 - i * 0.036) / 0.27) * (1 - smooth((age - 0.47) / 0.94)) *
    (1 - smooth(Math.hypot(p[0] - s.castX, p[1] - s.castZ) / 2.0));
  const shift = lane * (0.84 + 0.23 * Math.sin(t * 0.58 + h.offset)) +
    0.060 * Math.sin(cycle + i * 1.8) + startled * (i % 2 === 0 ? -0.20 : 0.20);
  const x = p[0] - dz / len * shift, z = p[1] + dx / len * shift;
  const boatDistance = Math.hypot(x - s.x, z - s.z);
  const depth = style.depth + style.dive * (1 - Math.cos(cycle - 0.4)) / 2 +
    0.034 * Math.sin(t * 0.88 - i * 0.60 + h.offset * 9) + 0.021 * Math.sin(t * 0.41 + i) +
    0.22 * (1 - smooth((boatDistance - 0.85) / 0.95)) + 0.09 * startled;
  return [x, -depth, z];
}

function fishPose(h: Habitat, i: number, s: State, t: number, at: Vec) {
  const a = swimmer(h, i, s, t - 0.08), b = swimmer(h, i, s, t + 0.08);
  const yaw0 = Math.atan2(a[2] - at[2], at[0] - a[0]), yaw1 = Math.atan2(at[2] - b[2], b[0] - at[0]);
  const turn = Math.atan2(Math.sin(yaw1 - yaw0), Math.cos(yaw1 - yaw0));
  const speed = Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.16;
  const yaw = Math.atan2(a[2] - b[2], b[0] - a[0]);
  const pitch = Math.atan2(b[1] - a[1], Math.max(0.040, speed * 0.16));
  const style = swimming[h.kind];
  const cycle = t * style.tempo + h.offset * 8 - i * 0.23;
  const beat = t * style.tailBeat + h.offset * 14 + i * 2.27 + style.surge * 2.7 * Math.sin(cycle);
  const effort = 0.21 + 0.70 * smooth(speed / 1.1);
  const sin = Math.sin(beat) * effort, cos = Math.cos(beat) * effort;
  const roll = clamp(-2.0 * turn, -0.47, 0.47) + 0.09 * Math.cos(beat);
  return {
    id: h.name + '-' + i, kind: h.kind, at, size: style.size * (1 + 0.10 * Math.cos(i * 2.4 + h.offset)),
    rot: rigRotation(yaw, roll, clamp(pitch, -0.34, 0.34)),
    morphs: [Math.max(0, sin), Math.max(0, -sin), Math.max(0, cos), Math.max(0, -cos)],
  };
}

export function shoalFrame(s: State) {
  const t = s.frame / FPS;
  const fish = [];
  for (const h of habitats) {
    if (h.path.every(([x,z]) => Math.abs(x-s.camX) > 12 || Math.abs(z-s.camZ) > 12)) continue;
    for (let i = 0; i < h.count; i++) {
      const at = swimmer(h, i, s, t);
      if (Math.abs(at[0]-s.camX) < 10.2 && Math.abs(at[2]-s.camZ) < 11.2) {
        fish.push(fishPose(h, i, s, t, at));
      }
    }
  }
  return fish;
}
