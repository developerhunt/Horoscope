import test from 'node:test';
import assert from 'node:assert/strict';
import { educationReadings } from '../src/data/dsEducation';
import { nadiReadings } from '../src/data/nadiReadings';
import { correlateTiming } from '../src/data/dsKnowledgeBase';

const planet = (name: string, rawLon: number, isRetrograde = false) => ({
  name, rawLon, sign: Math.floor(rawLon / 30), degree: rawLon % 30, isRetrograde
});
test('education handles wraparound, retrograde, behind-Sun and the inclusive 15° edge', () => {
  const ids = (sun: number, mercury: number, retro = false) =>
    educationReadings([planet('சூரியன்',sun),planet('புதன்',mercury,retro)]).map(r => r.ruleId);
  assert.ok(ids(350,5).includes('DS-EDU-002'));
  assert.ok(!ids(350,6).includes('DS-EDU-002'));
  assert.ok(!ids(350,6).includes('DS-EDU-003'));
  assert.ok(ids(350,6,true).includes('DS-EDU-003'));
  assert.ok(ids(6,350).includes('DS-EDU-004'));
});
test('medical education trine requires the Moon as well as Mercury and Saturn', () => {
  const has = (moon: number) => educationReadings([planet('சூரியன்',140),planet('புதன்',160),
    planet('சனி',280),planet('சந்திரன்',moon)]).some(r=>r.ruleId==='DS-EDU-006');
  assert.ok(has(40));
  assert.ok(has(70)); // Moon in Gemini also links to its ruler Mercury.
  assert.ok(!has(100));
});
test('Bhrigu counting is inclusive and crosses Pisces; reversed pair does not fire', () => {
  const read = (a: number,b: number) => nadiReadings([planet('சனி',a),planet('புதன்',b)]).join(' ');
  assert.match(read(335,2), /வணிகம் சார்ந்த/);
  assert.doesNotMatch(read(2,335), /வணிகம் சார்ந்த/);
});
test('Core directional combination requires all three planets in the same direction', () => {
  const read = (sun: number) => nadiReadings([planet('சனி',0),planet('குரு',120),planet('சூரியன்',sun)]).join(' ');
  assert.match(read(240), /கிழக்கு/);
  assert.doesNotMatch(read(270), /கிழக்கு/);
});
test('dasa windows parse backend day-first dates', () => {
  const timing = correlateTiming([{dasaLord:'சனி',startDate:'24-03-2040',endDate:'24-03-2059',duration:'',
    bhuktis:[{bhuktiLord:'புதன்',startDate:'24-03-2041',endDate:'29-08-2043',duration:''}]}],
    ['புதன்'],'சனி','புதன்','2000-01-01',40,44);
  assert.equal(timing.endDate,'29-08-2043');
  assert.match(timing.window,/ஆகஸ்ட் 2043/);
});
test('partner-career rules retain chart context and directional house conditions', () => {
  const positions = [planet('செவ்வாய்',335),planet('ராகு',0)];
  assert.match(nadiReadings(positions,true).join(' '),/ஒளிப்படம்/);
  assert.doesNotMatch(nadiReadings(positions,false).join(' '),/ஒளிப்படம்/);
  assert.doesNotMatch(nadiReadings([positions[0],planet('ராகு',30)],true).join(' '),/ஒளிப்படம்/);
});
