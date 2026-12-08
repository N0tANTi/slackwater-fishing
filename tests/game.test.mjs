import { anglerFrame, heldFish } from '../src/motion.ts';
import { paddle } from '../src/rowing.ts';
import assert from 'node:assert/strict';
import { castLocation, demoKeys, demoStep, initial, openWater, sampleDemo, species, step } from '../src/game.ts';

function simulate(stop, script) {
  let state = initial,
    keys = [];
  const history = [];
  for (let f = 0; f <= stop; f++) {
    if (script[f]) keys = script[f];
    state = step(state, { keys }, f);
    history.push(state);
  }
  return history;
}
const demo = simulate(737, demoKeys);
assert.deepEqual(demo.at(-1).caught, { smelt: 1, yamame: 0, char: 1 });
assert.equal(demo.at(-1).phase, 'row');
assert.equal(demo.at(-1).journal, true);
assert.deepEqual(demo.at(-1), demo.reduce((s, _, f) => demoStep(s, { keys: [] }, f), initial));

// The marker and released float must agree for short, medium, long and auto-release casts.
for (const [charge, kind] of [[12, 'smelt'], [24, 'yamame'], [36, 'char'], [43, 'char']]) {
  const script = { 0: [' '], [charge]: charge === 43 ? [' '] : [] };
  const cast = simulate(charge, script).at(-1);
  assert.equal(cast.phase, 'cast');
  assert.equal(cast.target, kind);
  const point = castLocation(cast, charge);
  assert.deepEqual([cast.castX, cast.castZ], [point.x, point.z]);
  const hook = charge + 20 + cast.wait + 3;
  if (charge === 43) script[44] = [];
  script[hook] = [' '];
  const caught = simulate(hook + 60, script).at(-1);
  assert.equal(caught.phase, 'catch');
  assert.equal(caught.caught[kind], 1);
  assert.equal(caught.best[kind], cast.size);
  assert.equal(caught.isRecord, true);
  assert.ok(cast.size >= species[kind].min && cast.size < species[kind].min + species[kind].range);
  assert.equal(caught.x, 0);
  assert.equal(caught.z, 0);
}
const tooSoon = simulate(90, { 3: [' '], 6: [], 40: [' '], 42: [] });
assert.equal(tooSoon[40].miss, '提竿太早了，再等等浮漂');
assert.equal(tooSoon.at(-1).phase, 'row');
const missed = simulate(210, { 3: [' '], 6: [] });
assert(missed.some((s) => s.miss === '鱼儿悄悄溜走了'));
const slack = simulate(245, { 3: [' '], 6: [], 91: [' '], 93: [] });
assert(slack.some((s) => s.miss === '鱼线松了，鱼儿脱钩了'));
const cancel = simulate(120, { 0: [' '], 12: [], 45: ['x'], 46: [] });
assert.equal(cancel[45].miss, '已收回鱼线');
assert.equal(cancel.at(-1).phase, 'row');
const journalToggle = simulate(10, { 2: ['j'], 4: [], 6: ['j'], 8: [] });
assert.equal(journalToggle[2].journal, true);
assert.equal(journalToggle[6].journal, false);
// Approach the long axis of an ice shelf. Both the hull and the bobber stop on open water.
const nearIce = { ...initial, x: -8.7, z: 2.2, heading: 1.06 };
const edge = castLocation(nearIce, 36);
assert.ok(openWater(edge.x, edge.z, 0.12));
assert.ok(edge.x < -7.6 && edge.x > nearIce.x);
let hull = { ...initial, x: -9.8, z: 2.2, heading: 0 };
for (let f = 0; f < 150; f++) {
  hull = step(hull, { keys: ['ArrowUp'] }, f);
  assert.ok(openWater(hull.x, hull.z, 1.52));
}
assert.ok(hull.x < -8.0);
const bounded = simulate(400, { 0: ['ArrowUp'] }).at(-1);
assert(bounded.x <= 12 && bounded.x > 11.9);
assert.deepEqual(initial.caught, { smelt: 0, yamame: 0, char: 0 });
for (let frame = 0; frame < demo.length; frame++) assert.deepEqual(sampleDemo(frame), demo[frame]);
const half = sampleDemo(18.5);
assert.equal(half.x, (demo[18].x + demo[19].x) / 2);
assert.notEqual(half.oarPhase, demo[18].oarPhase);
assert.equal(sampleDemo(220.5).caught.smelt, 0);
assert.equal(sampleDemo(221).caught.smelt, 1);

const shortCast = simulate(35, { 0: [' '], 8: [] });
assert.ok(Math.abs(shortCast[8].rodPitch - shortCast[7].rodPitch) < 0.1);
assert.ok(demo[218].holdBlend > 0.5);
assert.ok(demo[218].camZoom > 0 && demo[218].camZoom < 1);
// Check the transform the renderer applies to the +Z paddle mesh against the grip and blade used by IK.
const gap = (a,b) => Math.hypot(...a.map((v,i)=>v-b[i]));
const shifted = (p,d,n) => p.map((v,i)=>v+d[i]*n);
for (const heading of [-2.9,-0.55,0,1.57,2.57]) {
  for (const phase of [-1.6,0.4,1.8,3.7]) {
    const s = { ...initial, rowBlend: 1, heading, oarPhase: phase };
    for (const side of [-1,1]) {
      const blade = paddle(s,side);
      const [x,y] = blade.rotation;
      const axis = [Math.sin(y),-Math.sin(x)*Math.cos(y),Math.cos(x)*Math.cos(y)];
      assert.ok(gap(shifted(blade.pivotWorld,axis,-0.37),blade.gripWorld)<1e-6);
      assert.ok(gap(shifted(blade.pivotWorld,axis,0.88),blade.bladeWorld)<1e-6);
    }
  }
}
assert.ok(demo.some(s=>s.bladeMarks.every(Boolean)));
let previous;
for (let tick=0; tick<737; tick+=0.5) {
  const state = sampleDemo(tick), {rig,k} = anglerFrame(state);
  for (const [i,arm] of rig.arms.entries()) {
    assert.ok(Math.abs(gap(arm.shoulderWorld,arm.elbowWorld)-0.293)<1e-5);
    assert.ok(Math.abs(gap(arm.elbowWorld,arm.handWorld)-0.303)<1e-5);
    if (k.rowDeploy===1) assert.ok(gap(arm.handWorld,rig.oars[i].gripWorld)<1e-6);
    if (previous) assert.ok(gap(arm.handWorld,previous.arms[i].handWorld)<0.10);
  }
  if (state.phase==='catch' && k.holdWeight===1) {
    const fish = heldFish(state,k.fisherYaw,k.bob);
    assert.ok(rig.arms.every(a=>a.handWorld[1]<fish[1] && gap(a.handWorld,fish)<0.16));
  }
  previous=rig;
}
assert.ok(demo[198].reelTurn-demo[186].reelTurn>3.5);
assert.ok(demo[219].rodBlend<0.2);
console.log('Passed: winter fishing, replay, blade contact, grip alignment, arm reach, reeling and landing.');
