import { Composition, registerRoot } from 'raea';
import { Session } from './src/session';
function Demo() {
  return <Session demo width={1920} height={1080} />;
}
registerRoot(() => (
  <Composition
    id="slackwater-demo"
    component={Demo}
    width={1920}
    height={1080}
    fps={60}
    durationInFrames={1476}
  />
));
