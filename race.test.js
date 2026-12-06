import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clap,reset,advance,snapshot,ranked} from './race.js';
const player=id=>{const p={id};reset(p);return p;};
test('counts unique claps and builds combo speed',()=>{
  const p=player('a');
  assert.equal(clap(p,100),true);
  assert.equal(clap(p,120),false);
  for(let i=1;i<20;i++)clap(p,100+i*150);
  assert.equal(p.count,20);assert.equal(p.best,20);
  const speed=p.speed;advance(p,3900);assert.ok(p.speed<speed);
  clap(p,4000);assert.equal(p.combo,1);
});
test('awards first crossing and reports other distances at the finish',()=>{
  const a=player('a'),b=player('b'),start=1000;
  const room={start,players:[a,b]};
  for(let time=0;time<=8000;time+=150)clap(b,time);
  clap(a,150);
  const state=snapshot(room,start+12000);
  assert.equal(state.phase,'done');
  assert.equal(ranked(state.players)[0].id,'b');
  assert.equal(state.players[1].distance,100);
  assert.ok(state.players[1].finish<9000);
});
test('times out after 30 seconds and ranks by distance',()=>{
  const a=player('a'),b=player('b'),room={start:5000,players:[a,b]};
  clap(b,3000);
  assert.equal(snapshot(room,34999).phase,'race');
  const state=snapshot(room,35000);
  assert.equal(state.phase,'done');
  assert.equal(ranked(state.players)[0].id,'b');
});
