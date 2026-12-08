import { Fragment } from 'react';
import { staticFile } from 'raea';
import {
  AmbientOcclusion,
  Bloom,
  DepthOfField,
  Grade,
  Model,
  Shadows,
  Sphere,
  ToneMapping,
} from 'raea/3d';
import { Camera3d } from 'raea/camera';
import { LinearRgba, Srgba } from 'raea/color';
import { AmbientLight, DirectionalLight, PointLight } from 'raea/light';
import { Cylinder, Mesh3d, Torus } from 'raea/mesh';
import { StandardMaterial } from 'raea/pbr';
import { Quat, Transform } from 'raea/transform';
import { Water } from './water';
import { castLocation, clamp, evening, FPS, smooth, type State } from './game';
import { bodyPoint, getCamera, getFishingKinematics, getUnifiedCharacterRig, quadBezier, type V } from './motion';

const wave = Math.sin;

function Asset({
  id,
  file = id,
  at = [0, 0, 0],
  rot = [0, 0, 0],
  size = 1,
}: {
  id: string;
  file?: string;
  at?: V;
  rot?: V;
  size?: number | V;
}) {
  const swimming = ['smelt', 'yamame', 'char'].includes(file);
  return (
    <Model
      name={id}
      src={staticFile(file + '.glb')}
      position={at}
      rotation={rot}
      scale={size}
      animation={swimming ? 0 : undefined}
      allowOverlap={id === 'lagoon' || id === 'bed' || id.startsWith('oar-') || id === 'lifting-fish' || id === 'skiff' || id === 'landed-fish' || id === 'angler'}
    />
  );
}

function Bead({
  id,
  at,
  scale,
  color,
  emissiveMul = 0,
  roughness = 0.55,
  castShadow = true,
}: {
  id: string;
  at: V;
  scale: V;
  color: string;
  emissiveMul?: number;
  roughness?: number;
  castShadow?: boolean;
}) {
  return (
    <Mesh3d
      name={id}
      castShadow={castShadow}
      allowOverlap={
        id.startsWith('cork') || id.startsWith('cove-glow') ||
        id === 'lantern' ||
        id.startsWith('mote') ||
        id.startsWith('spray') ||
        id.startsWith('row-') ||
        id.startsWith('oar-spray')
      }
      transform={Transform.fromXyz(...at).withScale(scale)}
    >
      <Sphere radius={1} />
      <StandardMaterial
        base_color={color}
        perceptual_roughness={roughness}
        emissive={emissiveMul > 0 ? LinearRgba.from(Srgba.hex(color)).mul(emissiveMul) : undefined}
      />
    </Mesh3d>
  );
}

function Stick({
  id,
  a,
  b,
  r,
  color,
  castShadow = true,
  roughness = 0.52,
}: {
  id: string;
  a: V;
  b: V;
  r: number;
  color: string;
  castShadow?: boolean;
  roughness?: number;
}) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    len = Math.max(0.001, Math.hypot(dx, dy, dz));
  const rot = Quat.fromEuler('YXZ', Math.atan2(dx, dz), Math.acos(clamp(dy / len, -1, 1)), 0);
  return (
    <Mesh3d
      name={id}
      castShadow={castShadow}
      allowOverlap={id.startsWith('rod-') || id.startsWith('line-') || id.startsWith('row-')}
      transform={Transform.fromXyz((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2).withRotation(rot)}
    >
      <Cylinder radius={r} half_height={len / 2} />
      <StandardMaterial base_color={color} perceptual_roughness={roughness} />
    </Mesh3d>
  );
}

function Ring({
  id,
  at,
  r,
  color,
  tube = 0.012,
  emissiveMul = 0,
}: {
  id: string;
  at: V;
  r: number;
  color: string;
  tube?: number;
  emissiveMul?: number;
}) {
  return (
    <Mesh3d name={id} castShadow={false} allowOverlap transform={Transform.fromXyz(...at)}>
      <Torus major_radius={Math.max(0.022, r)} minor_radius={tube} />
      <StandardMaterial
        base_color={color}
        perceptual_roughness={0.40}
        emissive={emissiveMul > 0 ? LinearRgba.from(Srgba.hex(color)).mul(emissiveMul) : undefined}
      />
    </Mesh3d>
  );
}

function Shoal({ s }: { s: State }) {
  const t = s.frame / FPS;
  return (
    <>
      {Array.from({ length: 20 }, (_, i) => {
        const group = Math.floor(i / 4),
          member = i % 4;
        const phase = t * (0.24 + 0.014 * group) + group * 1.91 + member * 0.20;
        const baseX = Math.sin(group * 17.43 + 2.2) * 5.2,
          baseZ = Math.sin(group * 8.19 + 0.2) * 3.8;
        const cx = baseX + 15 * Math.round((s.x - baseX) / 15),
          cz = baseZ + 13 * Math.round((s.z - baseZ) / 13);
        const x = cx + Math.sin(phase) * (1.5 + group * 0.08) + member * 0.19;
        const z = cz + Math.cos(phase) * 0.72 + Math.sin(phase * 2 + member) * 0.18 + member * 0.21;
        const yaw =
          Math.atan2(0.72 * Math.sin(phase), (1.5 + group * 0.08) * Math.cos(phase)) +
          0.095 * wave(t * 7 + i * 3);
        const file = group % 4 === 3 ? 'char' : group % 4 === 2 ? 'yamame' : 'smelt';
        return (
          <Asset
            key={i}
            id={'shoal-' + i}
            file={file}
            at={[x, -0.32 + 0.07 * wave(i + t * 2.1), z]}
            rot={[0, yaw, 0]}
            size={file === 'smelt' ? 0.25 + 0.035 * member : 0.43 + 0.055 * member}
          />
        );
      })}
    </>
  );
}

export function World({ s }: { s: State }) {
  const t = s.frame / FPS,
    age = s.frame - s.since,
    hold = s.phase === 'catch',
    sun = evening(s.frame);

  const cam = getCamera(s);
  const bob = 0.024 * wave(t * 2.4) + 0.010 * wave(t * 3.7);
  const hand = bodyPoint(s, 0.13, 0.71 + bob, 0.24);
  const lift = s.rodPitch;
  const baseTip = bodyPoint(s, 0.64 - 0.56 * lift, 1.28 + bob + 0.74 * lift, 0.99 - 0.42 * lift);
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
  const rodCtrl: V = [
    (hand[0] + tip[0]) * 0.5 + (baseTip[0] - tip[0]) * 0.32,
    (hand[1] + tip[1]) * 0.5 + 0.26 * (0.4 + tension),
    (hand[2] + tip[2]) * 0.5 + (baseTip[2] - tip[2]) * 0.32,
  ];

  // Unified continuous character + oar + rod rig (ZERO 1-frame hard swaps across rowing, stowing, casting & holding!)
  const rig = getUnifiedCharacterRig(s, k, hand, rodCtrl, tip);

  // Re-evaluate cast flying float from final interpolated rod tip
  const floatPos: V = s.phase === 'cast' ? getFishingKinematics(s, rig.rodTipWorld).floatPos : k.floatPos;

  const line = ['cast', 'wait', 'bite', 'reel'].includes(s.phase);
  const lineSag = s.phase === 'reel' ? 0.012 : s.phase === 'bite' ? 0.035 : 0.11;
  const lineCtrl: V = [
    (rig.rodTipWorld[0] + floatPos[0]) * 0.5,
    (rig.rodTipWorld[1] + floatPos[1]) * 0.5 - lineSag,
    (rig.rodTipWorld[2] + floatPos[2]) * 0.5,
  ];

  const bow = bodyPoint(s, 1.48, 0.70 + bob, 0.0);
  const lanternGlow = smooth((sun - 0.16) / 0.36);
  const swimYaw = s.heading - 0.35 + 0.11 * wave(t * 1.3);
  const buddy = bodyPoint(
    s,
    -1.73 + 0.49 * wave(t * 0.51),
    0.010 + 0.015 * wave(t * 4),
    -1.7 + 0.35 * wave(t * 0.63),
  );

  const mixHex = (a: number[], b: number[], w: number) =>
    '#' +
    a
      .map((v, i) =>
        Math.round(v + (b[i] - v) * w)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');

  // Small fish disturb the surface on landing and lift. The shader carries their submerged trail.
  const splash = (s.phase === 'wait' && age < 14) || (s.phase === 'lift' && age < 17);

  const rodPts = Array.from({ length: 5 }, (_, i) =>
    quadBezier(rig.rodButtWorld, rig.rodCtrlWorld, rig.rodTipWorld, i / 4),
  );
  const linePts = Array.from({ length: 7 }, (_, i) => quadBezier(rig.rodTipWorld, lineCtrl, floatPos, i / 6));

  return (
    <>
      <Camera3d
        transform={Transform.fromXyz(...cam.pos).lookingAt(cam.lookAt)}
        projection={{ Perspective: { fov: cam.fov, near: 0.1, far: 90 } }}
      >
        <DepthOfField
          focal_distance={cam.focusDist}
          aperture_f_stops={6.4 - 3.4 * cam.zoom}
          max_circle_of_confusion_diameter={8 + 10 * cam.zoom}
        />
      </Camera3d>

      <ToneMapping mode="agx" exposure={0.03} />
      <AmbientOcclusion quality="medium" thickness={0.22} />
      <Bloom intensity={0.18} threshold={1.12} />
      <Shadows distance={32} firstCascade={8} mapSize={2048} />
      <Grade
        temperature={-0.025 - sun * 0.014}
        saturation={1.04 + sun * 0.015}
        vignette={{ intensity: 0.12 + sun * 0.12, radius: 0.74, smoothness: 0.48 }}
      />

      <AmbientLight color={mixHex([211, 234, 246], [126, 167, 209], sun)} brightness={265 - sun * 52} />
      <DirectionalLight
        color={mixHex([216, 238, 255], [134, 166, 224], sun)}
        illuminance={2200 - sun * 420}
        transform={Transform.fromXyz(2, 4.5, 7).lookingAt([0, 0, 0])}
      />
      <DirectionalLight
        color={mixHex([253, 246, 225], [255, 205, 176], sun)}
        illuminance={11700 - sun * 5900}
        shadow_maps_enabled
        soft_shadow_size={2.3}
        transform={Transform.fromXyz(-2.8, 10.5 - sun * 3.4, 5.9).lookingAt([0, 0, 0])}
      />

      <Asset id="bed" />
      <Asset id="lagoon" />
      <Shoal s={s} />
      <Water
        s={s}
        otter={[buddy[0], buddy[2], swimYaw]}
        bow={bow}
        floatPos={floatPos}
        fishTrail={k.fishTrail}
        splashOrigin={k.splashOrigin}
      />


      <Asset id="otter" at={buddy} rot={[0.06 * wave(t * 3), swimYaw, 0.05 * wave(t * 2.7)]} size={0.86} />

      {lanternGlow > 0.02 && (
        <PointLight
          transform={Transform.fromXyz(bow[0], bow[1] + 0.12, bow[2])}
          color="#ffb038"
          intensity={79000 * lanternGlow}
          range={2.9}
        />
      )}

      {/* Winter lanterns on the pier and sheltered shore. */}
      {(
        [
          [-2.97, 1.56, -3.53, 380000, 8.8],
          [6.2, 1.18, -7.2, 340000, 8.0],
          [3.8, 1.15, 4.9, 340000, 8.0],
          [-4.4, 1.06, 1.8, 280000, 7.0],
        ] as [number, number, number, number, number][]
      ).map(([lx, ly, lz, inten, rngL], i) => {
        const g = smooth((sun - 0.06) / 0.36);
        return (
          <Fragment key={'cl-' + i}>
            {g > 0.02 && (
              <PointLight
                transform={Transform.fromXyz(lx, ly, lz)}
                color="#ff9e32"
                intensity={inten * g * 0.16}
                range={rngL * 0.40}
              />
            )}
            <Bead
              id={'cove-glow-' + i}
              at={[lx, ly, lz]}
              scale={[0.095, 0.105, 0.095]}
              color="#ffe085"
              emissiveMul={5.8 * g}
              castShadow={false}
            />
          </Fragment>
        );
      })}
      <Asset id="skiff" at={[s.x, bob, s.z]} rot={[k.roll, s.heading, 0.009 * wave(t * 1.8)]} />

      {/* Unified hip-pivoted fisherman torso (single continuous mesh across ALL phases -> zero pose snap!) */}
      <Asset
        id="angler"
        file="fisher-row"
        at={rig.torsoOffset}
        rot={[k.roll, k.fisherYaw, rig.torsoPitch]}
      />

      {/* Unified real-time 2-bone IK arms blending seamlessly across oars <-> rod <-> held catch! */}
      {rig.arms.map((arm) => {
        const tag = arm.sign < 0 ? 'row-l' : 'row-r';
        const wrist = arm.handWorld.map((v,i) => v + 0.24 * (arm.elbowWorld[i] - v)) as V;
        const thumb: V = [arm.handWorld[0] - arm.sign * 0.035, arm.handWorld[1] + 0.035, arm.handWorld[2] + 0.034];
        return (
          <Fragment key={tag}>
            <Stick id={tag + '-upper'} a={arm.shoulderWorld} b={arm.elbowWorld} r={0.072} color="#375c69" roughness={0.86} />
            <Bead id={tag + '-elbow'} at={arm.elbowWorld} scale={[0.066, 0.066, 0.066]} color="#375c69" roughness={0.86} />
            <Stick id={tag + '-fore'} a={arm.elbowWorld} b={arm.handWorld} r={0.067} color="#345462" roughness={0.68} />
            <Stick id={tag + '-cuff'} a={wrist} b={arm.handWorld} r={0.069} color="#51483f" roughness={0.89} />
            <Bead id={tag + '-thumb'} at={thumb} scale={[0.035,0.032,0.037]} color="#b77e53" />
            <Bead id={tag + '-hand'} at={arm.handWorld} scale={[0.073, 0.069, 0.064]} color="#ae7046" roughness={0.68} />
          </Fragment>
        );
      })}

      {/* Symmetrical oars with smooth lift-and-stow arc (never teleporting when starting or stopping rowing!) */}
      {rig.oars.map((oar) => (
        <Asset
          key={oar.sign}
          id={'oar-' + oar.sign}
          file="oar"
          at={oar.pivotWorld}
          rot={[oar.dip, oar.rotY, 0]}
          size={1}
        />
      ))}

      {/* Crisp water spray droplets kicked up by both dipping oar blades during each power stroke */}
      {rig.rowDeploy > 0.5 &&
        rig.oars.map((oar) =>
          oar.inWater ? (
            <Fragment key={'os-' + oar.sign}>
              {[0, 1, 2].map((i) => {
                const ph = ((s.frame + i * 3) % 9) / 9;
                const ang = i * 2.1 + oar.sign * 0.6;
                const rad = 0.08 + ph * 0.24;
                const drop = 0.007 + 0.013 * Math.sin(Math.PI * ph) ** 2;
                return (
                  <Bead
                    key={i}
                    id={`oar-spray-${oar.sign}-${i}`}
                    at={[
                      oar.bladeWorld[0] + rad * Math.cos(ang),
                      0.03 + ph * (1 - ph) * 0.34,
                      oar.bladeWorld[2] + rad * Math.sin(ang),
                    ]}
                    scale={[drop, drop * 1.3, drop]}
                    color="#eefaf6"
                    emissiveMul={0.5}
                    roughness={0.18}
                    castShadow={false}
                  />
                );
              })}
            </Fragment>
          ) : null,
        )}

      {/* Continuously interpolated bamboo rod (lifts smoothly off the gunwale into hand & lays smoothly back down!) */}
      {rodPts.slice(0, -1).map((p0, idx) => (
        <Stick
          key={idx}
          id={'rod-' + idx}
          a={p0}
          b={rodPts[idx + 1]}
          r={0.019 - idx * 0.003}
          color={idx === 0 ? '#784828' : '#b86838'}
          roughness={0.40}
        />
      ))}

      {/* Red cork bobber riding neatly at the rod tip whenever line is not cast */}
      {!line && s.phase !== 'lift' && (
        <Bead
          id="cork-stowed"
          at={[rig.rodTipWorld[0], rig.rodTipWorld[1] - 0.045, rig.rodTipWorld[2]]}
          scale={[0.056, 0.074, 0.056]}
          color="#ef3c26"
          roughness={0.22}
        />
      )}

      {/* Droplets from the float landing and the fish clearing the water. */}
      {splash &&
        Array.from({ length: 7 }, (_, i) => {
          const cycle = clamp(age / (s.phase === 'lift' ? 17 : 14), 0, 1);
          const a = i * 2.55;
          const radius = 0.08 + cycle * (s.phase === 'lift' ? 0.38 : 0.24) + (i % 3) * 0.04;
          const drop = 0.007 + (s.phase === 'lift' ? 0.024 : 0.013) * Math.sin(Math.PI * cycle) ** 2;
          return (
            <Bead
              key={i}
              id={'spray-' + i}
              at={[
                k.splashOrigin[0] + radius * Math.cos(a),
                0.04 + cycle * (1 - cycle) * ((s.phase === 'lift' ? 1.15 : 0.65) + (i % 3) * 0.20),
                k.splashOrigin[1] + radius * Math.sin(a),
              ]}
              scale={[drop, drop * 1.45, drop]}
              color="#eefaf6"
              emissiveMul={0.55}
              roughness={0.15}
              castShadow={false}
            />
          );
        })}

      {/* Taut fishing line + red-and-cream cork float tracking the darting fish */}
      {line && (
        <>
          {linePts.slice(0, -1).map((p0, idx) => (
            <Stick
              key={idx}
              id={'line-' + idx}
              a={p0}
              b={linePts[idx + 1]}
              r={0.0042}
              color="#f8f5ec"
              castShadow={false}
              roughness={0.25}
            />
          ))}
          <Bead id="cork" at={floatPos} scale={[0.072, 0.098, 0.072]} color="#ef3c26" roughness={0.22} />
          <Bead
            id="cork-tip"
            at={[floatPos[0], floatPos[1] + 0.082, floatPos[2]]}
            scale={[0.033, 0.046, 0.033]}
            color="#f9dc94"
            roughness={0.30}
          />
        </>
      )}

      {/* Aiming cast marker */}
      {s.phase === 'aim' && (
        <Ring
          id="cast-marker"
          at={(() => {
            const landing = castLocation(s, age);
            return [landing.x, 0.036, landing.z] as V;
          })()}
          r={0.16 + clamp(age / 43, 0, 1) * 0.16}
          color="#ffe388"
          tube={0.015}
          emissiveMul={1.2}
        />
      )}

      {/* Subtle golden water pulse ring only during bite (during reel, our crisp circular HUD stamina gauge takes over!) */}
      {s.phase === 'bite' && (
        <Ring
          id="strike-ring"
          at={[floatPos[0], 0.055, floatPos[2]]}
          r={0.22 + 0.18 * (1 - (age % 16) / 16)}
          color="#fff0a0"
          tube={0.020}
          emissiveMul={1.9}
        />
      )}

      {/* Fluidly approaching / biting / underwater-fighting fish with velocity-aligned heading */}
      {['wait', 'bite', 'reel'].includes(s.phase) && (
        <Asset
          id="approaching-fish"
          file={s.target}
          at={k.fishPos}
          rot={k.fishRot}
          size={s.size / 32}
        />
      )}

      {hold && (
        <Asset
          id="landed-fish"
          file={s.target}
          at={bodyPoint({ ...s, heading: k.fisherYaw }, -0.14, 0.905 + bob, 0.45)}
          rot={[0.025 * wave(t * 5), k.fisherYaw - 0.26, 0.08]}
          size={s.size / 32}
        />
      )}

      {/* Seamless breakout leap from exact boatSide water surface directly into fisherman's cupped hands! */}
      {s.phase === 'lift' && (
        <>
          <Asset
            id="lifting-fish"
            file={s.target}
            at={k.fishPos}
            rot={k.fishRot}
            size={s.size / 32}
          />
          <Bead
            id="cork-leap"
            at={[k.fishPos[0] + 0.10, k.fishPos[1] + 0.14, k.fishPos[2]]}
            scale={[0.066, 0.090, 0.066]}
            color="#ef3c26"
            roughness={0.22}
          />
        </>
      )}

      {lanternGlow > 0.02 && (
        <Bead
          id="lantern"
          at={bow}
          scale={[0.048, 0.058, 0.048]}
          color="#ffda75"
          emissiveMul={6.2 * lanternGlow}
          roughness={0.12}
          castShadow={false}
        />
      )}
    </>
  );
}
