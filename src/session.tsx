import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useGameState } from 'raea';
import { FPS, initial, sampleDemo, step, type State } from './game';
import { Hud } from './hud';
import { World } from './world';

type View = { width?: number; height?: number; demo?: boolean };

export function Session({ demo = false, width = 1280, height = 720 }: View) {
  return demo ? <Replay width={width} height={height} /> : <Live width={width} height={height} />;
}

function Replay({ width, height }: View) {
  const frame = useCurrentFrame();
  return <Scene s={sampleDemo(frame / 2)} demo width={width} height={height} renderFps={FPS * 2} />;
}

function Live({ width, height }: View) {
  const s = useGameState(initial, step);
  return <Scene s={s} width={width} height={height} renderFps={FPS} />;
}

function Scene({ s, demo = false, width = 1280, height = 720, renderFps }: View & { s: State; renderFps: number }) {
  const frame = useCurrentFrame();
  const soundAge = s.frame - s.soundAt;
  const effectFrames: Record<string, number> = { cast: 13, splash: 15, plop: 16, strike: 19, land: 33 };
  const effectGainDb: Record<string, number> = { cast: -8, splash: -5, plop: -6, strike: -6, land: -5 };
  const length = effectFrames[s.sound] ?? 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#1f3643', fontFamily: 'Microsoft YaHei' }}>
      <World s={s} />
      <Hud s={s} demo={demo} width={width} height={height} />
      {/* Winter guitar, keys and bells, on a 25-second loop */}
      <Sequence from={Math.floor(frame / (25 * renderFps)) * 25 * renderFps} durationInFrames={25 * renderFps} layout="none">
        <Audio src={staticFile('bgm.wav')} gainDb={-5.5} />
      </Sequence>
      {/* Gentle soft lakeside lapping ambience tucked warmly underneath the BGM */}
      <Sequence from={Math.floor(frame / (12 * renderFps)) * 12 * renderFps} durationInFrames={12 * renderFps} layout="none">
        <Audio src={staticFile('lake.wav')} gainDb={-15} />
      </Sequence>
      {/* Fishing cues follow the live phase transitions */}
      {s.sound && soundAge >= 0 && soundAge < length && (
        <Sequence key={s.sound + s.soundAt} from={s.soundAt * renderFps / FPS} durationInFrames={length * renderFps / FPS} layout="none">
          <Audio key={s.sound} src={staticFile(s.sound + '.wav')} gainDb={effectGainDb[s.sound] ?? -6} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
}
