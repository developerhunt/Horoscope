import { coreAgeReadings } from './coreAgeReadings';
import { chartCaseReadings, type ChartPlanet } from './nadiChartCases';
import { corePartnerSeries } from './corePartnerSeries';
// Sign indices start with Aries at zero. Preserve all premises of each worked example.
const examples = [
  { source: 'Bhrigu Nandi Nadi, chart 417, PDF p.320', pdfPage: 320, chart: 417, signs: { 'சனி': 0, 'சந்திரன்': 0, 'சுக்கிரன்': 0 },
    text: 'மேஷத்தில் சனி, சந்திரன், சுக்கிரன் சேர்ந்திருப்பதால் நிலம் அல்லது விவசாயம் சார்ந்த பணியில் ஈடுபாடு வரலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 469, PDF p.361', pdfPage: 361, chart: 469, signs: { 'புதன்': 2, 'குரு': 3 },
    text: 'மிதுனத்தில் ஆட்சி பெற்ற புதனுக்கு இரண்டில் கடகத்தில் உச்ச குரு இருப்பதால் ஆழமாகப் படிக்கும் திறன் வெளிப்படலாம்.' },
  {
    ruleId: 'BNN-494-ENGINEERING',
    source: 'Bhrigu Nandi Nadi, chart 494, PDF p.374, printed p.378',
    pdfPage: 374, chart: 494,
    signs: { 'சூரியன்': 11, 'செவ்வாய்': 11, 'குரு': 5 },
    text: 'மீனத்தில் சூரியனும் செவ்வாயும் இணைந்து கன்னியில் உள்ள குருவின் பார்வை பெறுவதால், நாடி மரபின்படி பொறியியல் நிறுவனத்தில் பணியும் அங்கீகாரமும் கிடைக்கலாம்.'
  },
  { source: 'Bhrigu Nandi Nadi, chart 495, PDF p.375', pdfPage: 375, chart: 495, signs: { 'புதன்': 5, 'குரு': 5, 'சுக்கிரன்': 5 },
    text: 'கன்னியில் புதன், குரு, சுக்கிரன் சேர்ந்திருப்பதால் பல துறைகளில் அறிவை வளர்த்துக்கொள்ளும் ஆர்வம் அமையலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 496, PDF p.376', pdfPage: 376, chart: 496, signs: { 'சனி': 5, 'சந்திரன்': 6, 'குரு': 6, 'சுக்கிரன்': 0 },
    text: 'கன்னிச் சனியுடன் துலாமில் சந்திரன், குரு மற்றும் எதிரே மேஷத்தில் சுக்கிரன் அமைவதால் கலைப் படிப்பில் முதுகலை வரை செல்லும் ஆர்வம் இருக்கலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 497, PDF p.376', pdfPage: 376, chart: 497, signs: { 'சனி': 5, 'சந்திரன்': 5, 'குரு': 6, 'செவ்வாய்': 0 },
    text: 'கன்னியில் சனியும் சந்திரனும், அடுத்த ராசியில் குருவும், மேஷத்தில் செவ்வாயும் இருப்பதால் சமயக் கல்வி மற்றும் பொதுச் சொற்பொழிவில் ஈடுபாடு இருக்கலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 498, PDF p.377', pdfPage: 377, chart: 498, signs: { 'சனி': 7, 'சந்திரன்': 10, 'குரு': 0, 'செவ்வாய்': 2, 'சுக்கிரன்': 6, 'புதன்': 6 },
    text: 'விருச்சிகச் சனி, கும்பச் சந்திரன், மிதுனச் செவ்வாய் உள்ள அமைப்பில் மேஷக் குருவுக்கு எதிரே சுக்கிரனும் புதனும் இருப்பதால் கலைத் துறையில் உயர்கல்வி ஒரு சாத்தியம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 499, PDF p.377', pdfPage: 377, chart: 499, signs: { 'செவ்வாய்': 5, 'குரு': 7, 'சந்திரன்': 0, 'சுக்கிரன்': 2 },
    text: 'கன்னிச் செவ்வாய், விருச்சிகக் குரு, மேஷச் சந்திரன், மிதுனச் சுக்கிரன் அமைப்பில் இலக்கியம் மற்றும் உணர்வுகளை எழுத்தில் வெளிப்படுத்துவதில் ஆர்வம் தோன்றலாம்.' },
  { source: 'Core of Nadi Astrology, MY.7', signs: { 'புதன்': 5, 'குரு': 5 },
    text: 'கன்னியில் புதனும் குருவும் சேர்வதால் கற்றல், கற்பித்தல் மற்றும் வழிகாட்டுதலில் ஈடுபாடு அமையலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 7, p.19', signs: { 'குரு': 10, 'சந்திரன்': 4 },
    text: 'கும்பத்தில் குருவும் சிம்மத்தில் சந்திரனும் எதிரெதிராக இருப்பதால் பிறருக்கு உதவும் மனப்பான்மை வெளிப்படலாம்.' },
  { source: 'Core of Nadi Astrology, MY.8', signs: { 'புதன்': 5, 'சனி': 5 },
    text: 'கன்னியில் புதனும் சனியும் சேர்வதால் அறிவுசார்ந்த பணி, வணிகக் கணக்கு ஆகியவற்றில் ஈடுபாடு அமையலாம்.' },
  { source: 'Core of Nadi Astrology, MY.12', signs: { 'புதன்': 8, 'குரு': 5 },
    text: 'தனுசில் புதனும் கன்னியில் குருவும் பரிவர்த்தனை பெறுவதால், கல்விக்காக வெளியூர் செல்வது அல்லது ஆசிரியர் வழிகாட்டுதல் பெறுவது சாத்தியம்.' },
  { source: 'Core of Nadi Astrology, MY.13', signs: { 'சனி': 5, 'புதன்': 10 },
    text: 'கன்னிச் சனியும் கும்பப் புதனும் பரிவர்த்தனை பெறுவதால் இடமாற்றம் அல்லது பயணம் தொழிலில் உதவலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 1, pp.12–13', signs: { 'சனி': 6, 'புதன்': 6, 'செவ்வாய்': 0 },
    text: 'துலாமில் சனியுடன் புதன் சேர்ந்து மேஷச் செவ்வாயின் பார்வை பெறுவதால், பொறியியல் கல்வி அல்லது தொழில்நுட்பப் பயிற்சியில் ஈடுபாடு அமையலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 2, p.14', signs: { 'புதன்': 10, 'குரு': 11, 'சூரியன்': 11, 'கேது': 11 },
    text: 'கும்பப் புதனுக்கு அடுத்த ராசியில் குரு, சூரியன், கேது இருப்பதால் சட்டம் மற்றும் பல்துறைப் படிப்பில் ஆர்வம் அமையலாம்.' },
  { source: 'Bhrigu Nandi Nadi, chart 2, p.14', signs: { 'சனி': 0, 'சுக்கிரன்': 1, 'செவ்வாய்': 1 },
    text: 'மேஷச் சனிக்கு இரண்டில் சுக்கிரனும் செவ்வாயும் சேர்வதால் வீடு அல்லது வாகனம் தொடர்பான வாய்ப்புகளை இந்த அமைப்பு சுட்டுகிறது.' }
];

export interface NadiBookReading {
  book: 'core' | 'bnn';
  title: string;
  evidence: string;
  predictions: string[];
}

type Placement = ChartPlanet;
export function readNadiBooks(positions: Placement[], adultChart: 'ஆண்' | 'பெண்' | undefined = undefined, transitReadings: string[] = [], completedYears?: number): NadiBookReading[] {
  const planets = positions.filter(p => p.name !== 'லக்னம்' && Number.isInteger(p.sign) && p.sign >= 0 && p.sign < 12);
  const signs = new Map(planets.map(p => [p.name, p.sign]));
  const exact = examples.filter(rule => Object.entries(rule.signs).every(([name, sign]) => signs.get(name) === sign));
  const directions = ['கிழக்கு', 'தெற்கு', 'மேற்கு', 'வடக்கு'];
  const directionalGroups = directions.flatMap((direction, index) => {
    const names = planets.filter(p => p.sign % 4 === index).map(p => p.name);
    return names.length ? [direction + ' – ' + names.join(', ')] : [];
  });
  // BNN introductory method, PDF pp.2–3: adjacent and opposing signs from the topic planet.
  const saturn = signs.get('சனி');
  const neighbours = saturn === undefined ? [] : planets.filter(p => p.name !== 'சனி').flatMap(p => {
    const house = (p.sign - saturn + 12) % 12 + 1;
    return [1,2,7,12].includes(house) ? [p.name + ' (' + house + ')'] : [];
  });
  return [
    { book: 'core', title: 'திசை நாடி · Core of Nadi Astrology',
      evidence: directionalGroups.join('  ·  '),
      predictions: [...exact.filter(r => r.source.startsWith('Core')).map(r => r.text), ...relativeReadings(signs, 'core', adultChart), ...chartCaseReadings(planets,'core',adultChart),
        ...directionalReadings(signs), ...partnerReadings(signs, adultChart), ...corePartnerSeries(planets, adultChart), ...(adultChart === 'பெண்' ? partnerCareer(signs) : []), ...coreAgeReadings(completedYears)] },
    { book: 'bnn', title: 'பிருகு நந்தி நாடி · Bhrigu Nandi Nadi',
      evidence: saturn === undefined ? '' : neighbours.length ? 'தொழில் காரகனான சனியிலிருந்து கிரகங்களின் இடங்கள்: ' + neighbours.join(', ') :
        'தொழில் காரகனான சனியிலிருந்து 1, 2, 7, 12ஆம் இடங்களில் வேறு கிரகம் இல்லை.',
      predictions: [...exact.filter(r => r.source.startsWith('Bhrigu')).map(r => r.text), ...relativeReadings(signs, 'bnn', adultChart), ...chartCaseReadings(planets,'bnn',adultChart), ...transitReadings] }
  ];
}

export function nadiReadings(positions: Placement[], adultFemaleChart = false): string[] {
  return readNadiBooks(positions, adultFemaleChart ? 'பெண்' : undefined).flatMap(group => group.predictions);
}

// Core PDF pp.160–161 gives 1/5/7/9 from Venus in a man's chart.
// PDF pp.171–172 gives conjunctions with Mars in a woman's chart.
function partnerReadings(signs: Map<string, number>, adultChart?: 'ஆண்' | 'பெண்'): string[] {
  if (!adultChart) return [];
  const venusAnchor = adultChart === 'ஆண்';
  const anchor = venusAnchor ? 'சுக்கிரன்' : 'செவ்வாய்';
  const origin = signs.get(anchor);
  if (origin === undefined) return [];
  const pairs: Record<string, string> = venusAnchor ? {
    'சூரியன்':'துணை சேமிப்புக்கும் சுயமரியாதைக்கும் முக்கியத்துவம் கொடுக்கலாம்.',
    'சந்திரன்':'துணைக்குப் பயணத்தில் ஆர்வம் இருக்கலாம்.',
    'செவ்வாய்':'துணை தனது கருத்தை நேரடியாக வெளிப்படுத்தக்கூடும்.',
    'புதன்':'துணை பேச்சுத்திறனால் சிக்கலான சூழ்நிலைகளைச் சமாளிக்கக்கூடும்.',
    'குரு':'துணை பிறருக்கு வழிகாட்டுவதில் ஈடுபடலாம்.',
    'சனி':'துணைக்கு வேலை செய்து வருமானம் ஈட்டுவதில் ஈடுபாடு இருக்கலாம்.',
    'ராகு':'துணைக்கு வசதிகளையும் சேமிப்பையும் வளர்த்துக்கொள்வதில் விருப்பம் இருக்கலாம்.',
    'கேது':'துணை ஆன்மிகச் சிந்தனை அல்லது அறப்பணியில் ஈடுபடலாம்.'
  } : {
    'சூரியன்':'துணைக்கு அரசு சார்ந்த தொடர்புகள் உதவக்கூடும்.',
    'சந்திரன்':'துணையின் வாழ்க்கையில் பயணங்களுக்கு இடம் இருக்கலாம்.',
    'புதன்':'துணைக்கு வணிக முயற்சிகளில் ஆர்வம் இருக்கலாம்.',
    'குரு':'துணை கல்விக்கும் துணிவான முடிவுகளுக்கும் முக்கியத்துவம் தரலாம்.',
    'சுக்கிரன்':'திருமணத்திற்குப் பின் துணையின் வசதிகள் மேம்படக்கூடும்.',
    'சனி':'துணையின் ஆரம்பகாலத் தொழிலில் மாற்றமும் பின்னர் முன்னேற்றமும் வரலாம்.',
    'ராகு':'துணை சிறிய விஷயங்களையும் ஆழமாக எண்ணிப்பார்க்கக்கூடும்.',
    'கேது':'துணைக்கு எளிமையான வாழ்க்கை அல்லது ஆன்மிகத்தில் ஈடுபாடு இருக்கலாம்.'
  };
  return Object.entries(pairs).flatMap(([planet, reading]) => {
    const sign = signs.get(planet);
    if (sign === undefined) return [];
    const house = (sign - origin + 12) % 12 + 1;
    return (venusAnchor ? [1,5,7,9].includes(house) : house === 1)
      ? [`${anchor} கிரகத்திலிருந்து ${house}ஆம் இடத்தில் ${planet}. ${reading}`] : [];
  });
}

type RelativePlacement = [planet: string, countedFrom: string, house: number];
type RelativeRule = {
  pdfPage: number;
  source: 'core' | 'bnn';
  adultChart?: 'ஆண்' | 'பெண்';
  houses: RelativePlacement[];
  signs?: Record<string, number>;
  reading: string;
};

// The anchor matters: "second from Saturn" is directional even across Pisces.
const relativeRules: RelativeRule[] = [
  { source:'core', pdfPage:247, houses:[['செவ்வாய்','சூரியன்',1]], signs:{'சூரியன்':10}, reading:'சமூகப் பணிகளில் தைரியமாகக் கருத்துத் தெரிவிக்கும் இயல்பு அமையலாம்.' },
  { source:'core', pdfPage:247, houses:[['சந்திரன்','சூரியன்',1]], signs:{'சூரியன்':11,'குரு':3}, reading:'தந்தையின் இடமாற்றத்துக்குப் பின் செல்வாக்குள்ளவர்களின் ஆதரவு கிடைக்கலாம்.' },
  { source:'core', pdfPage:324, houses:[['கேது','சூரியன்',1],['செவ்வாய்','சூரியன்',5],['சந்திரன்','சூரியன்',9]], reading:'தந்தைக்கு விவசாயத்தில் முன்னேற்றம் அமையலாம்.' },
  { source:'core', pdfPage:325, houses:[['சந்திரன்','சனி',11]], reading:'வேலை நிமித்தமாகப் பயணம் செய்யும் வாய்ப்பு இருக்கலாம்.' },
  { source:'core', pdfPage:397, adultChart:'பெண்', houses:[['புதன்','சுக்கிரன்',1],['குரு','சுக்கிரன்',1]], reading:'கல்வியில் பல விஷயங்களைக் கற்றுப் பிறருக்கு வழிகாட்டும் திறன் அமையலாம்.' },
  { source:'core', pdfPage:399, adultChart:'பெண்', houses:[['குரு','செவ்வாய்',2],['புதன்','செவ்வாய்',2],['கேது','செவ்வாய்',2]], reading:'துணைக்கு வணிகத்தில் முன்னேற்றமும் ஆன்மிகத்தில் ஆர்வமும் அமையலாம்.' },
  { source:'bnn', pdfPage:6, houses:[['சுக்கிரன்','சூரியன்',1]], signs:{'சூரியன்':5}, reading:'தந்தைக்கு விவசாயம் சார்ந்த தொழில் வழியே சேமிப்பு அமையலாம்.' },
  { source:'bnn', pdfPage:8, houses:[['சுக்கிரன்','சூரியன்',1],['புதன்','சூரியன்',2],['சனி','சூரியன்',2],['செவ்வாய்','சனி',7]], signs:{'சூரியன்':5}, reading:'தந்தை வழி நிலச் சொத்து இருந்தாலும் அதன் மூலம் கிடைக்கும் வருமானம் குறைவாக இருக்கலாம்.' },
  {source:'bnn', pdfPage:35, houses:[['சூரியன்','சுக்கிரன்',2],['புதன்','சுக்கிரன்',2]], signs:{'சுக்கிரன்':10}, reading:'அரசு சார்ந்த பொறுப்புகளில் முன்னேற வாய்ப்பு அமையலாம்.'},
  {source:'bnn', pdfPage:56, houses:[['குரு','சூரியன்',7],['சனி','சூரியன்',7]], reading:'தந்தையின் தொழில் மருந்துப் பொருட்கள் சார்ந்த நிறுவனத்துடன் தொடர்புடையதாக அமையலாம்.'},
  {source:'bnn', pdfPage:116, houses:[['சந்திரன்','சனி',1]], reading:'சொந்த ஊரிலிருந்து தொலைவில் வேலை செய்யும் வாய்ப்பு அமையலாம்.'},
  {source:'bnn', pdfPage:116, houses:[['செவ்வாய்','புதன்',1],['சுக்கிரன்','புதன்',1],['கேது','புதன்',1]], signs:{'புதன்':3}, reading:'அறிவைப் பயன்படுத்துவதிலும் பலருடன் நட்பு ஏற்படுத்துவதிலும் திறமை வெளிப்படலாம்.'},
  {source:'bnn', pdfPage:206, houses:[['குரு','சனி',2]], reading:'தொழிலில் கூடுதல் பொறுப்பு ஏற்கும் வாய்ப்பு வரலாம்.'},
  {source:'bnn', pdfPage:316, houses:[['சூரியன்','சனி',1],['புதன்','சனி',2]], signs:{'சூரியன்':0}, reading:'அரசு அங்கீகாரம் பெற்ற வணிக நிறுவனத்தில் பணி அமையலாம்.'},
  {source:'bnn', pdfPage:368, houses:[['புதன்','சூரியன்',2],['சுக்கிரன்','சூரியன்',2]], reading:'தந்தைக்கு வணிகத்தின் மூலம் வருமான வாய்ப்பு அமையலாம்.'},
  {source:'bnn', pdfPage:372, houses:[['புதன்','சனி',1],['சந்திரன்','சனி',7]], signs:{'சனி':2}, reading:'கல்வி நிறுவனங்களுக்குப் பொருட்கள் அல்லது சேவைகள் வழங்கும் பணியில் ஈடுபடலாம்.'},
  {source:'bnn', pdfPage:372, houses:[['சனி','குரு',1],['சந்திரன்','குரு',1]], signs:{'குரு':0}, reading:'ஆன்மிகக் கருத்துகளைப் பிறருக்குக் கற்பிப்பதில் ஆர்வம் அமையலாம்.'},
  { source:'bnn', pdfPage:21, houses:[["கேது","சந்திரன்",2]], signs:{"சந்திரன்":11}, reading:"வெளிநாட்டுப் பயணம் செல்லும் வாய்ப்பு இருக்கலாம்." },
  { source:'bnn', pdfPage:37, houses:[["புதன்","சூரியன்",1]], signs:{"சூரியன்":8}, reading:"தந்தைக்குக் கல்வியிலும் ஆன்மிகத்திலும் ஈடுபாடு இருக்கலாம்." },
  { source:'bnn', pdfPage:44, houses:[["புதன்","சுக்கிரன்",1]], reading:"கற்றலில் ஈடுபாடு அமையலாம்." },
  { source:'bnn', pdfPage:64, houses:[["சனி","சூரியன்",1],["செவ்வாய்","சூரியன்",1]], reading:"இயந்திர வணிகத்திலும் தடைகளுக்குப் பின் நிலம் பெறுவதிலும் வாய்ப்பு இருக்கலாம்." },
  { source:'bnn', pdfPage:91, houses:[["குரு","புதன்",1]], reading:"உயர்கல்வியில் முன்னேற்றம் இருக்கலாம்." },
  { source:'bnn', pdfPage:160, houses:[["சனி","குரு",1],["கேது","குரு",2]], signs:{"குரு":11}, reading:"வெளியூரில் சுயதொழில் வாய்ப்பு இருக்கலாம்." },
  { source:'bnn', pdfPage:184, houses:[["புதன்","சுக்கிரன்",1]], signs:{"சுக்கிரன்":7}, reading:"வாகனங்களின் உதவியுடன் வணிகம் நடத்தும் வாய்ப்பு அமையலாம்." },
  { source:'bnn', pdfPage:217, houses:[["புதன்","சூரியன்",2],["கேது","சூரியன்",2]], reading:"தந்தைக்குக் கற்பித்தல் சார்ந்த பணி அமையலாம்." },
  { source:'bnn', pdfPage:239, houses:[["சுக்கிரன்","சூரியன்",1],["கேது","சூரியன்",1]], reading:"தந்தைக்கு அரசுப் பணியுடன் தொடர்பு இருக்கலாம்." },
  { source:'bnn', pdfPage:369, houses:[["செவ்வாய்","சனி",1]], signs:{"சனி":1}, reading:"பொறியியல் துறையில் பொறுப்பான பணி அமையலாம்." },
  { source:'bnn', pdfPage:173, houses:[['சுக்கிரன்','புதன்',2]], signs:{'சுக்கிரன்':9}, reading:'இசையில் ஆர்வமும் திறமையும் வெளிப்படலாம்.' },
  { source:'bnn', pdfPage:173, houses:[['சனி','குரு',2],['கேது','குரு',2]], reading:'வேதங்களைக் கற்பதில் ஈடுபாடு இருக்கலாம்.' },
  { source:'bnn', pdfPage:173, houses:[['செவ்வாய்','குரு',1],['சனி','குரு',2],['கேது','குரு',2]], signs:{'குரு':11}, reading:'பேச்சுத்திறன் பயன்படும் தொழிலில் வாய்ப்பு அமையலாம்.' },
  { source:'bnn', pdfPage:178, houses:[['குரு','சூரியன்',1],['சனி','சூரியன்',1]], signs:{'சூரியன்':0}, reading:'அரசு அல்லது நீதிமன்றம் சார்ந்த பணியில் தொடர்பு அமையலாம்.' },
  { source:'bnn', pdfPage:180, houses:[['சனி','சந்திரன்',1],['குரு','சந்திரன்',1],['கேது','சந்திரன்',12]], signs:{'சந்திரன்':0}, reading:'கற்பித்தலைத் தொழிலாகத் தேர்ந்தெடுக்கும் வாய்ப்பு இருக்கலாம்.' },
  { source:'bnn', pdfPage:33, houses:[['சந்திரன்','குரு',6],['சுக்கிரன்','குரு',11]], reading:'வாகன வசதி மற்றும் பொருளாதார வாய்ப்புகள் அமையலாம்.' },
  { source:'bnn', pdfPage:73, houses:[['புதன்','சூரியன்',1],['குரு','சூரியன்',1],['கேது','சூரியன்',1]], signs:{'சூரியன்':5}, reading:'உயர்கல்வி நிறுவனத்தில் பணி அமையலாம்.' },
  { source:'bnn', pdfPage:115, houses:[['சுக்கிரன்','செவ்வாய்',12]], reading:'திருமணப் பேச்சுகள் முடிவுக்கு வர கூடுதல் காலம் தேவைப்படலாம்.' },
  { source:'bnn', pdfPage:187, houses:[['சனி','குரு',1],['புதன்','குரு',3],['சூரியன்','புதன்',1],['சுக்கிரன்','குரு',4]], signs:{'குரு':1}, reading:'அரசு சார்ந்த நிதிப் பணியில் ஈடுபாடு வரலாம்.' },
  { source:'bnn', pdfPage:239, houses:[['சுக்கிரன்','சூரியன்',1],['கேது','சூரியன்',1]], reading:'தந்தையின் தொழிலில் அரசு சார்ந்த தொடர்பு இருக்கலாம்.' },
  // Planetary friendships and work interruptions, Core PDF pp.18–24.
  { source:'core', pdfPage:24, houses:[['சூரியன்','புதன்',1]], reading:'அறிவையும் தனிப்பட்ட நோக்கத்தையும் இணைத்து முடிவெடுப்பதில் கவனம் செலுத்தக்கூடும்.' },
  { source:'core', pdfPage:24, houses:[['சுக்கிரன்','புதன்',1]], reading:'அறிவைப் பொருளாதாரத் திட்டமிடுதலில் பயன்படுத்தும் ஆர்வம் அமையலாம்.' },
  { source:'core', pdfPage:21, houses:[['செவ்வாய்','சனி',1]], reading:'வேலையில் அவசரம் அல்லது கருத்து மோதல் காரணமாக இடைவெளி ஏற்படலாம்.' },
  { source:'core', pdfPage:20, houses:[['கேது','புதன்',1]], reading:'நிலம் தொடர்பான விவகாரங்களில் கருத்து வேறுபாடுகளைச் சமாளிக்க வேண்டியிருக்கலாம்.' },
  { source:'bnn', pdfPage:233, houses:[['குரு','புதன்',2],['சந்திரன்','புதன்',3]], reading:'கல்வியில் முன்னேற்றம் இருந்தாலும் இடையில் படிப்பு தடைபட்டு மீண்டும் தொடர வேண்டியிருக்கலாம்.' },
  { source:'bnn', pdfPage:233, houses:[['சுக்கிரன்','சனி',12],['செவ்வாய்','சனி',12],['சூரியன்','சனி',2]], reading:'ஒப்பந்த அடிப்படையில் தொழில் செய்யும் வாய்ப்பு இருக்கலாம்.' },
  { source:'bnn', pdfPage:304, houses:[['புதன்','சூரியன்',1],['சுக்கிரன்','சூரியன்',1]], signs:{'சூரியன்':8}, reading:'தந்தையின் பணியில் அரசு அல்லது கல்வி நிறுவனத் தொடர்பு அமையலாம்.' },
  { source:'bnn', pdfPage:361, houses:[['சந்திரன்','சனி',2],['சுக்கிரன்','சந்திரன்',7]], signs:{'சனி':6,'சுக்கிரன்':1}, reading:'தாய் வழியாகச் சொத்து சம்பந்தமான வாய்ப்பு அமையலாம்.' },
  { source:'bnn', pdfPage:81, houses:[['குரு','சூரியன்',1],['சந்திரன்','சூரியன்',7]], reading:'உணவுப் பொருட்களின் வணிகத்தில் ஈடுபாடு வரலாம்.' },
  { source:'bnn', pdfPage:81, houses:[['சுக்கிரன்','சூரியன்',2],['கேது','சூரியன்',3],['சனி','சூரியன்',4]], reading:'எண்ணெய் அல்லது வாகனங்கள் சார்ந்த வணிக வாய்ப்புகள் அமையலாம்.' },
  { source:'bnn', pdfPage:320, houses:[['சுக்கிரன்','சனி',2],['சந்திரன்','சனி',3],['ராகு','சனி',3],['செவ்வாய்','சந்திரன்',2]], reading:'உணவு தயாரிப்பு, சிற்றுண்டி அல்லது பானங்களின் விற்பனை ஒரு தொழில் வாய்ப்பாக அமையலாம்.' },
  { source:'bnn', pdfPage:144, houses:[['புதன்','சனி',2]], reading:'வணிகம் சார்ந்த பணியில் வாழ்வாதாரம் அமையலாம்.' },
  { source:'bnn', pdfPage:193, houses:[['சூரியன்','சனி',5]], reading:'அரசு நிர்வாகத்தின் கீழ் செயல்படும் நிறுவனங்களில் பணி வாய்ப்பு அமையலாம்.' },
  { source:'bnn', pdfPage:203, houses:[['குரு','சனி',2],['செவ்வாய்','சனி',7]], reading:'சொந்தத் தொழிலில் முடிவுகளைத் தனியாக எடுக்கும் வாய்ப்பு அமையலாம்.' },
  { source:'bnn', pdfPage:203, houses:[['குரு','புதன்',7]], reading:'முறையான கல்வியிலும் அறிவை வளர்த்துக்கொள்வதிலும் ஆர்வம் அமையலாம்.' },
  { source:'bnn', pdfPage:336, houses:[['குரு','புதன்',2]], reading:'உயர்கல்வியைத் தொடரும் வாய்ப்பை இந்த அமைப்பு சுட்டுகிறது.' },
  { source:'bnn', pdfPage:141, houses:[['சூரியன்','சனி',2],['சுக்கிரன்','சனி',2],['புதன்','சனி',2]], reading:'அரசு நிதி நிர்வாகம் அல்லது கருவூலப் பணியில் ஈடுபாடு அமையலாம்.' },
  { source:'bnn', pdfPage:153, houses:[['குரு','சனி',12],['கேது','சனி',2]], reading:'சமய நூல்களைக் கற்கும் ஆர்வம் ஏற்படலாம்.' },
  { source:'bnn', pdfPage:63, houses:[['கேது','புதன்',1],['செவ்வாய்','புதன்',2],['சனி','புதன்',2]], reading:'கற்றலில் திறன் இருந்தாலும் படிப்பின் தொடர்ச்சியில் இடையூறுகள் வரலாம்.' },
  { source:'bnn', pdfPage:259, houses:[['கேது','புதன்',1],['செவ்வாய்','புதன்',2]], reading:'தேர்ந்தெடுத்த படிப்பைத் தொடர கூடுதல் முயற்சி தேவைப்படலாம்.' },
  { source:'bnn', pdfPage:138, houses:[['சூரியன்','சனி',7]], signs:{'சூரியன்':5}, reading:'அரசு சார்ந்த வணிக நிறுவனத்தில் பணி அமையலாம்.' },
  { source:'bnn', pdfPage:293, houses:[['சந்திரன்','புதன்',2],['செவ்வாய்','புதன்',3]], signs:{'புதன்':9}, reading:'படிப்பின் நடுவில் இடைவெளி அல்லது பாதை மாற்றம் ஏற்படலாம்.' },
  { source:'bnn', pdfPage:189, houses:[['புதன்','குரு',5],['சுக்கிரன்','குரு',5]], signs:{'சூரியன்':4,'புதன்':5,'சுக்கிரன்':5,'ராகு':5}, reading:'தந்தையின் பணியில் எழுத்து அல்லது கல்வி நிறுவனத் தொடர்பு அமையலாம்.' },
  { source:'bnn', pdfPage:273, houses:[['செவ்வாய்','புதன்',1]], reading:'கல்வியில் இடைவெளி ஏற்பட்டாலும் மீண்டும் தொடர்வதில் கவனம் தேவைப்படலாம்.' },
  { source:'bnn', pdfPage:184, houses:[['சூரியன்','புதன்',1]], reading:'கற்றதை விரைவில் புரிந்துகொள்ளும் திறன் வெளிப்படலாம்.' },
  { source:'core', pdfPage:282, houses:[['சூரியன்','சனி',1],['கேது','சனி',1],['குரு','சனி',9]], reading:'அரசு அல்லது நீதிமன்றம் சார்ந்த பணியில் நாட்டம் அமையலாம்.' },
  { source:'core', pdfPage:324, houses:[['குரு','புதன்',1]], reading:'ஒரு பட்டத்துக்குப் பிறகும் மேற்கொண்டு படிக்கும் ஆர்வம் இருக்கலாம்.' },
  { source:'core', pdfPage:356, houses:[['குரு','புதன்',5]], signs:{'புதன்':2}, reading:'அறிவைப் பகிர்வது, கற்பிப்பது ஆகியவற்றில் திறன் வெளிப்படலாம்.' },
];

function relativeReadings(signs: Map<string, number>, book: RelativeRule['source'], adultChart?: 'ஆண்' | 'பெண்'): string[] {
  const result: string[] = [];
  for (const rule of relativeRules) {
    if (rule.source !== book || (rule.adultChart && adultChart !== rule.adultChart)) continue;
    if (!Object.entries(rule.signs ?? {}).every(([name, sign]) => signs.get(name) === sign)) continue;
    const matches = rule.houses.every(([planet, anchor, house]) => {
      const sign = signs.get(planet);
      const origin = signs.get(anchor);
      return sign !== undefined && origin !== undefined && (sign - origin + 12) % 12 + 1 === house;
    });
    if (matches) {
      const evidence = rule.houses.map(([planet, anchor, house]) => `${anchor} கிரகத்திலிருந்து ${house}ஆம் இடத்தில் ${planet}`);
      result.push(`${evidence.join(' · ')}. ${rule.reading}`);
    }
  }
  return result;
}

// Core, PDF pp.8–10: Aries/Leo/Sagittarius share east; the other triplicities
// follow south, west, north. These examples concern directional association.
function directionalReadings(signs: Map<string, number>) {
  const readings: string[] = [];
  const directions = ['கிழக்கு', 'தெற்கு', 'மேற்கு', 'வடக்கு'];
  function group(names: string[]) {
    const first = signs.get(names[0]);
    if (first === undefined) return;
    const direction = first % 4;
    if (names.every(name => (signs.get(name) ?? NaN) % 4 === direction)) return direction;
  }
  const guidance = group(['சனி', 'குரு', 'சூரியன்']);
  if (guidance !== undefined) {
    readings.push(`சனி, குரு, சூரியன் மூவரும் ${directions[guidance]} திசை ராசிகளில் உள்ளனர். பணியில் வழிகாட்டும் பொறுப்பும் அங்கீகாரமும் கிடைக்க வாய்ப்புள்ளது.`);
  }
  const writing = group(['புதன்', 'கேது', 'சுக்கிரன்']);
  if (writing !== undefined) {
    readings.push(`புதன், கேது, சுக்கிரன் ${directions[writing]} திசையில் இணைவதால் படைப்பிலக்கியத்தில் ஈடுபாடு வளரலாம்.`);
  }
  return readings;
}

// Core, PDF p.211: the two-planet partner-career examples explicitly allow
// the second, fifth and ninth signs as well as conjunction with Mars.
function partnerCareer(signs: Map<string, number>): string[] {
  const mars = signs.get('செவ்வாய்');
  if (mars === undefined) return [];
  const fields: Record<string, string> = {
    'சூரியன்': 'அரசு சார்ந்த பணி',
    'சந்திரன்': 'பயணம், ஆடை அல்லது கலை சார்ந்த தொழில்',
    'புதன்': 'பேச்சுத்திறன் பயன்படும் வணிகத் தொழில்',
    'ராகு': 'ஒளிப்படம் அல்லது இயந்திரங்கள் சார்ந்த பணி'
  };
  const readings: string[] = [];
  for (const [name, field] of Object.entries(fields)) {
    const sign = signs.get(name);
    if (sign === undefined) continue;
    const house = (sign - mars + 12) % 12 + 1;
    if ([1, 2, 5, 9].includes(house))
      readings.push(`துணையின் தொழில் குறித்த நாடி வாசிப்பு: செவ்வாயிலிருந்து ${house}ஆம் இடத்தில் ${name} இருப்பதால் ${field} ஒரு சாத்தியம்.`);
  }
  for (const [fifth, ninth, field] of careerTrines) {
    if (signs.get(fifth) === (mars + 4) % 12 && signs.get(ninth) === (mars + 8) % 12) {
      readings.push(`துணையின் தொழில் குறித்த நாடி வாசிப்பு: செவ்வாயிலிருந்து ஐந்தில் ${fifth}, ஒன்பதில் ${ninth} அமைவதால் ${field} ஒரு சாத்தியம்.`);
    }
  }
  // Core PDF pp.218–219 also illustrates this exact successive-house arrangement.
  if (signs.get('ராகு') === (mars + 1) % 12 && signs.get('சுக்கிரன்') === (mars + 2) % 12) {
    readings.push('செவ்வாய், ராகு, சுக்கிரன் அடுத்தடுத்த ராசிகளில் இருப்பதால் துணையின் பொருளாதார வசதிகள் திருமணத்திற்குப் பின் வளரக்கூடும்.');
  }
  return readings;
}

// Core, PDF pp.212–220. Each row uses Mars as the starting point.
// Distinct fifth and ninth signs preserve the listed order around the zodiac.
const careerTrines: [string, string, string][] = [
  ['சூரியன்', 'புதன்', 'பயணத்துடன் கூடிய வணிகம் அல்லது அரசு சார்ந்த பணி'],
  ['சூரியன்', 'குரு', 'அரசு நிர்வாகம்'],
  ['சூரியன்', 'சனி', 'அரசுப் பணி'],
  ['சூரியன்', 'ராகு', 'மின்சாரம் அல்லது மின்னணுவியல் வேலை'],
  ['சூரியன்', 'கேது', 'அரசு அல்லது சமூகப் பணி'],
  ['சந்திரன்', 'சூரியன்', 'இடமாற்றத்துடன் கூடிய அரசுப் பணி'],
  ['சந்திரன்', 'புதன்', 'உணவுப் பொருள் வணிகம் அல்லது வெளிநாட்டு வணிகப் பயணம்'],
  ['சந்திரன்', 'சுக்கிரன்', 'கலை அல்லது ஆடம்பரப் பொருட்களின் விற்பனை'],
  ['சந்திரன்', 'சனி', 'வெளியூர்களில் பணி'],
  ['சந்திரன்', 'ராகு', 'ஒளிப்படம் அல்லது பயணத்துடன் கூடிய தொழில்நுட்பப் பணி'],
  ['புதன்', 'சந்திரன்', 'கலை சார்ந்த வணிகம்'],
  ['புதன்', 'குரு', 'கணக்கு நிர்வாகம்'],
  ['புதன்', 'சுக்கிரன்', 'வணிகம்'],
  ['புதன்', 'கேது', 'வரைபடத் தொழில், சட்டம் அல்லது நிர்வாகம்'],
  ['குரு', 'சூரியன்', 'அரசு சார்ந்த பணி'],
  ['குரு', 'சந்திரன்', 'பயணம் சார்ந்த பணி'],
  ['குரு', 'சுக்கிரன்', 'கட்டட வடிவமைப்பு அல்லது நிதி நிர்வாகம்'],
  ['குரு', 'ராகு', 'தலைமைப் பொறுப்பு'],
  ['சுக்கிரன்', 'சந்திரன்', 'கலைப் பொருட்கள் அல்லது விலையுயர்ந்த பொருட்களின் விற்பனை'],
  ['சுக்கிரன்', 'புதன்', 'வங்கி அல்லது நிதி நிறுவனப் பணி'],
  ['சுக்கிரன்', 'குரு', 'பெரிய நிறுவனத்தில் பொறுப்பு'],
  ['சுக்கிரன்', 'ராகு', 'கணினி, மின்னணுவியல் அல்லது உள்துறை வடிவமைப்பு'],
  ['சனி', 'சூரியன்', 'அரசு சார்ந்த வேலை'],
  ['சனி', 'சந்திரன்', 'திரவப் பொருட்கள் அல்லது விவசாயம் சார்ந்த பணி'],
  ['சனி', 'புதன்', 'உறவினர்களுடன் கூட்டு வணிகம்'],
  ['சனி', 'குரு', 'பொறியியல் அல்லது தொழில்நுட்பப் பொறுப்பு'],
  ['சனி', 'ராகு', 'போக்குவரத்து அல்லது ஒளிப்படத் தொழில்'],
  ['ராகு', 'சூரியன்', 'அரசு சார்ந்த பணி'],
  ['ராகு', 'சந்திரன்', 'வெளிநாட்டுப் பயணம் சார்ந்த வேலை'],
  ['ராகு', 'புதன்', 'வணிகம்'],
  ['ராகு', 'குரு', 'அதிகாரிப் பொறுப்பு'],
  ['ராகு', 'சனி', 'தொழில்நுட்ப வேலை'],
  ['கேது', 'சூரியன்', 'அரசு அல்லது அரசியல் சார்ந்த பணி'],
  ['கேது', 'சந்திரன்', 'வெளியூரில் வரைதல் அல்லது எழுத்து சார்ந்த பணி'],
  ['கேது', 'புதன்', 'கணக்கு அல்லது எழுத்து சார்ந்த வேலை']
];
