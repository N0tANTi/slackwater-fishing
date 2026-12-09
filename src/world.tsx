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
import { dogPose } from './companion';
import { rigRotation } from './rowing';
import { castLocation, clamp, evening, FPS, smooth, type State } from './game';
import { floatAtRod, flightFraction, bodyPoint, getCamera, anglerFrame, heldFish, quadBezier, type V } from './motion';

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
      allowOverlap={id === 'lagoon' || id === 'bed' || id.startsWith('oar-') || id === 'lifting-fish' || id === 'skiff' || id === 'landed-fish' || id.startsWith('angler-') || id.startsWith('dog-')}
    />
  );
}

function Sleeve({ file, id, a, b }: { file: string; id: string; a: V; b: V }) {
  const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
  return <Asset id={id} file={file} at={a}
    rot={rigRotation(Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy))}
    size={[1,Math.max(0.001,Math.hypot(dx,dy,dz)),1]} />;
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
  const { k, rig } = anglerFrame(s);
  const bob = k.bob;
  const floatPos = floatAtRod(s,k,rig.rodTipWorld);
  const line = ['cast', 'wait', 'bite', 'reel', 'lift', 'miss'].includes(s.phase);
  const arc = s.phase === 'cast' && s.launch ? Math.sin(Math.PI*flightFraction(s)) : 0;
  const lineSag = s.phase === 'reel' || s.phase === 'lift' ? 0.012 : s.phase === 'bite' ? 0.035 : !line || s.phase === 'cast' ? 0.012 + 0.56*arc : 0.11;
  const lineCtrl: V = [
    (rig.rodTipWorld[0] + floatPos[0]) * 0.5 - 0.24*arc*Math.cos(s.heading),
    (rig.rodTipWorld[1] + floatPos[1]) * 0.5 - lineSag,
    (rig.rodTipWorld[2] + floatPos[2]) * 0.5 + 0.24*arc*Math.sin(s.heading),
  ];

  const bow = bodyPoint(s, 1.48, 0.70 + bob, 0.0);
  const lanternGlow = smooth((sun - 0.16) / 0.36);
  const dog = dogPose(s);
  const flight = s.phase === 'cast' && s.launch ? flightFraction(s) : 0;
  const tilt = s.phase === 'cast' ? -1.05*Math.sin(Math.PI*flight) :
    s.phase === 'wait' ? 0.56*Math.sin(age*0.57)*Math.exp(-age/5.6) : 0;
  const floatAxis: V = [Math.cos(s.heading)*Math.sin(tilt),Math.cos(tilt),-Math.sin(s.heading)*Math.sin(tilt)];
  const onFloat = (d: number): V => floatPos.map((v,i)=>v+d*floatAxis[i]) as V;
  const lure = onFloat(-0.157);
  // The light spoon streams behind the cork until the leader straightens on descent.
  lure[0] -= 0.13*arc*Math.cos(s.heading);
  lure[2] += 0.13*arc*Math.sin(s.heading);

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
        dog={[s.dogX, s.dogZ, s.dogYaw]}
        bow={bow}
        floatPos={floatPos}
        fishTrail={k.fishTrail}
        splashOrigin={k.splashOrigin}
      />


      <Asset id="dog-body" at={dog.at} rot={dog.rot} />
      <Asset id="dog-head" at={dog.head} rot={dog.headRot} />
      <Asset id="dog-tail" at={dog.tail} rot={dog.tailRot} />
      {dog.paws.map((paw,i) => <Asset key={i} id={'dog-leg-'+i} file="dog-paw" at={paw.at} rot={paw.rot} />)}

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

      <Asset id="angler-seat" at={rig.hip} rot={[0,rig.seatYaw,0]} />
      <Asset id="angler-parka" at={rig.hip} rot={rig.torsoRotation} />
      <Asset id="angler-head" at={rig.neck} rot={rig.headRotation} size={[1.38,1.24,1.30]} />
      <Asset id="angler-eyes" at={rig.eyeLine} rot={rig.headRotation} size={[1.38,1.24*rig.eyeOpen,1.30]} />

      {rig.arms.map((arm) => {
        const tag = arm.sign < 0 ? 'row-l' : 'row-r';
        const thumb: V = [arm.handWorld[0] - arm.sign * 0.027 * Math.cos(k.fisherYaw),
          arm.handWorld[1] + 0.028, arm.handWorld[2] + arm.sign * 0.027 * Math.sin(k.fisherYaw)];
        return (
          <Fragment key={tag}>
            <Sleeve file="angler-sleeve" id={'angler-'+tag+'-sleeve'} a={arm.shoulderWorld} b={arm.elbowWorld} />
            <Sleeve file="angler-glove" id={'angler-'+tag+'-glove'} a={arm.elbowWorld} b={arm.handWorld} />
            <Bead id={tag+'-thumb'} at={thumb} scale={[0.029,0.030,0.027]} color="#ac7951" />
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
          rot={oar.rotation}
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

      <Stick id="rod-reel-foot" a={rig.grip} b={rig.spindle} r={0.012} color="#807153" />
      <Stick id="rod-reel" a={rig.spindle} b={rig.hub} r={0.046} color="#485958" roughness={0.36} />
      <Stick id="rod-crank" a={rig.hub} b={rig.crank} r={0.010} color="#b99764" roughness={0.38} />

      {/* Droplets from the float landing and the fish clearing the water. */}
      {splash &&
        Array.from({ length: 7 }, (_, i) => {
          const span = (s.phase === 'lift' ? 14 : 9) + (i*7 % 4);
          const cycle = (age - (i*3 % 5)*0.65) / span;
          if (cycle <= 0 || cycle >= 1) return null;
          const a = i * 2.55;
          const radius = 0.029 + cycle * (s.phase === 'lift' ? 0.38 : 0.24) + (i % 3) * 0.017 * cycle;
          const drop = 0.007 + (s.phase === 'lift' ? 0.024 : 0.013) * Math.sin(Math.PI * cycle) ** 2;
          return (
            <Bead
              key={i}
              id={'spray-' + i}
              at={[
                k.splashOrigin[0] + radius * Math.cos(a),
                0.018 + cycle * (1 - cycle) * ((s.phase === 'lift' ? 1.15 : 0.65) + (i % 3) * 0.20),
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
          <Stick id="line-leader" a={onFloat(-0.030)} b={lure} r={0.0034} color="#b9c8bb" castShadow={false} />
          <Bead id="cork-spoon" at={lure} scale={[0.021,0.033,0.012]} color="#d6a25c" roughness={0.27} />
          <Bead id="cork" at={floatPos} scale={[0.063, 0.072, 0.063]} color="#dc4029" roughness={0.24} />
          <Bead
            id="cork-tip"
            at={onFloat(0.064)}
            scale={[0.036, 0.032, 0.036]}
            color="#f9dc94"
            roughness={0.30}
          />
      </>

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
          at={heldFish(s,k.fisherYaw,bob)}
          rot={[0.025 * wave(t * 5), k.fisherYaw - 0.14, 0.08]}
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
