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

test('partner-career triplets distinguish reversed trines, missing planets and adjacent signs', () => {
  const read = (a: number, b: number, adult = true) => nadiReadings([
    planet('செவ்வாய்', 330), planet('சுக்கிரன்', a), planet('புதன்', b)
  ], adult).join(' ');
  assert.match(read(90, 210), /வங்கி அல்லது நிதி/);
  assert.doesNotMatch(read(210, 90), /வங்கி அல்லது நிதி/);
  assert.doesNotMatch(read(90, 180), /வங்கி அல்லது நிதி/);
  assert.doesNotMatch(read(90, 210, false), /வங்கி அல்லது நிதி/);
});

import { evaluatePremiumChart, RASI_DIRECTION_MAP, RASI_SOIL_MAP, SIGN_LORDS } from '../src/data/dsKnowledgeBase';
import { periodReading } from '../src/data/dsPeriod';

test('period houses count inclusively from the dispositor across Pisces', () => {
  for (let offset = 0; offset < 12; offset++) {
    const reading = periodReading(planet('சனி', 240), planet('குரு', 330), planet('புதன்', ((11 + offset) % 12) * 30));
    assert.equal(reading.house, offset + 1);
    assert.ok(!reading.summary.includes('undefined'));
  }
});
test('period switch follows the actual ruler and missing data produces no period result', () => {
  const positions = Object.entries({'செவ்வாய்':0,'புதன்':2,'சனி':9,'குரு':1,'சுக்கிரன்':3})
    .map(([name, sign]) => ({...planet(name, sign * 30), starLord:'குரு'}));
  const run = (mode: 'dasa' | 'bhukti', source = positions) => evaluatePremiumChart(source,
    {dasaLord:'சனி', bhuktiLord:'புதன்'}, 3, undefined, 'ஆண்', mode).general;
  assert.match(run('dasa').reasoning, /சனி இருக்கும்/);
  assert.match(run('bhukti').reasoning, /புதன் இருக்கும்/);
  assert.equal(run('dasa', positions.filter(p => p.name !== SIGN_LORDS[9])), undefined);
  assert.equal(run('bhukti', positions.filter(p => p.name !== 'குரு')), undefined);
});
test('DS chart tables start at Aries in the second cell and finish at Pisces in the first', () => {
  assert.equal(RASI_DIRECTION_MAP[0].direction, 'கிழக்கு');
  assert.equal(RASI_DIRECTION_MAP[11].streetType, 'முட்டு சந்து');
  assert.equal(RASI_SOIL_MAP[0].crop, 'நெல்');
  assert.equal(RASI_SOIL_MAP[11].crop, 'கரும்பு');
  assert.equal(RASI_SOIL_MAP[9].landType, 'நீர்க்கரை');
});

import { scanDasaSandhi } from '../src/data/poruthamEngine';
import type { HoroscopeData } from '../src/types';
test('two-chart dasa sandhi reads day-first dates and enforces the one-year boundary', () => {
  const chart = (date: string) => ({dasaTimelines:[
    {dasaLord:'குரு', startDate:'01-01-2000', endDate:date},
    {dasaLord:'சனி', startDate:date, endDate:'01-01-2060'}
  ]} as HoroscopeData);
  assert.ok(scanDasaSandhi(chart('24-05-2030'),chart('24-05-2031')).hasSandhiAlert);
  assert.equal(scanDasaSandhi(chart('24-05-2030'),chart('25-05-2031')).hasSandhiAlert,false);
});

test('Venus pair readings require the actual conjunction and an adult chart', () => {
  const read = (mercury: number, age: number) => evaluatePremiumChart([
    planet('சுக்கிரன்',80), planet('புதன்',mercury), planet('செவ்வாய்',125)
  ], {dasaLord:'சுக்கிரன்'}, 0, undefined, 'பெண்', 'dasa', age).intimacy;
  assert.match(read(65, 25).summary,/வெளிப்படையாக/);
  assert.equal(read(95, 25), undefined);
  assert.equal(read(65, 17), undefined);
});

test('the DS Mars–Mandi signal needs the computed point in the same natal sign', () => {
  const positions = [planet('செவ்வாய்', 75),planet('சனி',305),planet('சுக்கிரன்',98)];
  const matches = (sign?: number) => evaluatePremiumChart(positions, {dasaLord:'சனி'},
    3, undefined, 'ஆண்', 'dasa', 28, undefined, sign).marriage.matchedRules.some(r => r.ruleId === 'DS-MAR-MANDI');
  assert.ok(matches(2));
  assert.ok(!matches(3));
  assert.ok(!matches());
});
