import { staticFile } from 'raea';
import { Mesh3d, Plane3d } from 'raea/mesh';
import { Affine2 } from 'raea/math';
import { StandardMaterial } from 'raea/pbr';
import { Transform } from 'raea/transform';
import { Material } from '@raea/render/bevy3d';
import { clamp, evening, FPS, smooth, type State } from './game';
import { getCamera, type V } from './motion';

export function Water({
  s,
  dog,
  bow,
  floatPos,
  fishTrail,
  splashOrigin,
}: {
  s: State;
  dog: [number, number, number];
  bow: V;
  floatPos: V;
  fishTrail: V;
  splashOrigin: [number, number];
}) {
  const pawWake = (i: 0|1) => {
    const contact = s.dogPawMarks[i];
    if (!contact) return [0,0,0,0];
    const age=(s.frame-contact[2])/FPS;
    return [contact[0],contact[1],age,1-smooth(age/.86)];
  };
  const camera = getCamera(s).pos;
  const floating = ['wait', 'bite', 'reel'].includes(s.phase);
  const biting = s.phase === 'bite' ? 1 : s.phase === 'reel' ? 0.85 : 0;
  const age = s.frame - s.since;
  const splashT =
    s.phase === 'lift' && age < 18
      ? clamp(age / 18, 0.01, 1)
      : s.phase === 'wait' && age < 29 ? clamp(age / 29, 0.006, 1)
      : s.phase === 'reel' && age < 14
        ? clamp(age / 14, 0.01, 1)
        : 0;
  const sun = evening(s.frame);
  const lanternOn = smooth((sun - 0.18) / 0.38);

  const trail = (lag: number) => {
    const point = s.trails[s.trails.length - 1 - lag];
    return point ? [point[0], point[1], (s.frame - point[2]) / FPS, point[4]] : [0, 0, 0, 0];
  };

  const bladeWake = (i: 0 | 1) => {
    const mark = s.bladeMarks[i];
    if (!mark) return [0,0,0,0];
    const seconds = (s.frame-mark[2])/FPS;
    return [mark[0],mark[1],seconds,Math.max(0,1-seconds/1.65)];
  };

  // During lift, anchor float_pose at the exact water breakout point so the splash ring explodes right under the leaping fish!
  const fx = s.phase === 'lift' ? splashOrigin[0] : floatPos[0];
  const fz = s.phase === 'lift' ? splashOrigin[1] : floatPos[2];

  // During reel, repurpose ripple_c to paint crisp curved white wake arcs trailing behind the darting fish!
  const rippleC =
    s.phase === 'reel' ? [fishTrail[0], fishTrail[2], 0.28, 0.08] : trail(8);

  return (
    <>
      <Mesh3d name="water-refraction" castShadow={false} receiveShadow={false} allowOverlap transform={Transform.fromXyz(0,-0.025,0)}>
        <Plane3d half_size={[28,28]} />
        <StandardMaterial base_color="#bfe7e5" specular_transmission={1} ior={1.16} thickness={0.16}
          attenuation_color="#307f7d" attenuation_distance={0.95} reflectance={0.18} perceptual_roughness={0.16}
          normal_map_texture={staticFile('wave-normal.png')}
          uv_transform={Affine2.fromScaleAngleTranslation([18,18],0.10,[s.frame*0.00037,s.frame*0.00024])} />
      </Mesh3d>
      <Mesh3d name="lagoon-surface" castShadow={false} receiveShadow={false} allowOverlap>
        <Plane3d half_size={[28, 28]} />
        <Material
          fragment={staticFile('lagoon.wesl')}
          alpha_mode="Blend"
          uniforms={{
            water_clock: [s.frame / FPS, sun, splashT, camera[0]],
            boat_pose: [s.x, s.z, s.heading, Math.min(1, Math.hypot(s.vx, s.vz) * 18)],
            float_pose: [fx, fz, floating ? (s.phase === 'wait' ? smooth(age/22) : 1) : 0, biting],
            ripple_a: bladeWake(0),
            ripple_b: bladeWake(1),
            ripple_c: rippleC,
            dog_surface: { pose: [dog[0],dog[1],dog[2],camera[1]], left: pawWake(0), right: pawWake(1) },
            lantern_pose: [bow[0], bow[2], lanternOn, camera[2]],
          }}
        />
      </Mesh3d>
    </>
  );
}
