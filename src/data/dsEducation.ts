import type { DSPlanetPosition } from './dsKnowledgeBase';

const lords = ['செவ்வாய்','சுக்கிரன்','புதன்','சந்திரன்','சூரியன்','புதன்','சுக்கிரன்','செவ்வாய்','குரு','சனி','சனி','குரு'];

function connected(a: DSPlanetPosition, b: DSPlanetPosition): boolean {
  const offset = (b.sign - a.sign + 12) % 12;
  if ([0,4,6,8].includes(offset) || lords[a.sign] === b.name || lords[b.sign] === a.name || a.starLord === b.name || b.starLord === a.name) return true;
  const extra: Record<string, number[]> = { 'செவ்வாய்': [3,7], 'குரு': [4,8], 'சனி': [2,9] };
  return !!(extra[a.name]?.includes(offset) || extra[b.name]?.includes((12-offset)%12));
}

export function educationReadings(planets: DSPlanetPosition[]) {
  const find = (name: string) => planets.find(p => p.name === name);
  const sun = find('சூரியன்'), mercury = find('புதன்');
  const moon = find('சந்திரன்'), saturn = find('சனி');
  const matches: {ruleId: string; sourcePage: number; title: string; section: string}[] = [];
  const record = (id: string, page: number, title: string) =>
    matches.push({ruleId: 'DS-EDU-' + id, sourcePage: page, title, section: 'கல்வி'});
  if (!sun || !mercury) return matches;

  const delta = ((mercury.rawLon - sun.rawLon + 540) % 360) - 180;
  if (Math.abs(delta) <= 15) record('002', 18, `சூரியன்–புதன் இடைவெளி ${Math.abs(delta).toFixed(2)}°. கற்றதை எளிதில் புரிந்துகொள்ளும் திறன் வெளிப்படலாம்.`);
  else if (delta > 15 && mercury.isRetrograde) record('003', 18, 'சூரியனுக்கு முன்னே 15° கடந்த புதன் வக்ரமாக இருப்பதால், இடைவெளிக்குப் பின் படிப்பை மீண்டும் தொடர வாய்ப்புள்ளது.');
  else if (delta < -15) record('004', 18, 'சூரியனுக்குப் பின்னால் 15° கடந்த புதன் இருப்பதால் முயற்சிக்குப் பின் கல்வியில் முன்னேற்றம் அமையலாம்.');

  const exchange = mercury.sign === 4 && [2, 5].includes(sun.sign);
  if (exchange) record('005', 19, 'சூரியன்–புதன் வீடுகள் பரிவர்த்தனை பெறுவதால் திட்டமிட்ட பாடத்திற்குப் பதில் வேறு பாடத்தைத் தேர்ந்தெடுக்கும் சூழல் வரலாம்.');
  else if (mercury.sign === 4 || [2, 5].includes(sun.sign) || sun.starLord === mercury.name || mercury.starLord === sun.name)
    record('005', 19, 'சூரியனும் புதனும் வீடு அல்லது நட்சத்திர அதிபதி வழியாகத் தொடர்பு பெறுவதால் கல்வியைத் தொடர ஆதரவு அமையலாம்.');

  if (Math.abs(delta) > 15 && sun.sign !== mercury.sign) {
    const sunLord = find(lords[sun.sign]), mercuryLord = find(lords[mercury.sign]);
    const sunStar = sun.starLord && find(sun.starLord), mercuryStar = mercury.starLord && find(mercury.starLord);
    if (sunLord && connected(sunLord, mercury) && mercuryLord && connected(mercuryLord, sun) &&
        sunStar && mercuryStar && connected(sunStar, mercuryStar) && !matches.some(r => r.ruleId === 'DS-EDU-005')) {
      record('005', 19, 'சூரியன், புதன் வெவ்வேறு ராசிகளில் இருந்தாலும் இருவரின் ராசி மற்றும் நட்சத்திர அதிபதிகள் தொடர்பு பெறுவதால் கல்வியைத் தொடர ஆதரவு அமையலாம்.');
    }
  }
  if (saturn && moon && (saturn.sign % 4 === mercury.sign % 4 && moon.sign % 4 === mercury.sign % 4 ||
      connected(saturn, mercury) && connected(moon, mercury))) {
    record('006', 20, 'கல்விக்குரிய புதனுடன் சனியும் சந்திரனும் தொடர்பு பெறுவதால் மருத்துவம் சார்ந்த படிப்பில் ஆர்வம் அமையலாம்.');
    const specialties: Record<string,string> = {
      'செவ்வாய்':'அறுவைச் சிகிச்சை, பல் அல்லது எலும்பியல்', 'சூரியன்':'கண் மருத்துவம் அல்லது மருத்துவ நிர்வாகம்',
      'சுக்கிரன்':'மகப்பேறு மருத்துவம்', 'குரு':'குழந்தைகள் நலம் அல்லது ஆராய்ச்சி',
      'ராகு':'மருந்தியல் ஆராய்ச்சி', 'கேது':'மயக்கவியல் அல்லது ஆராய்ச்சி'
    };
    for (const [name, field] of Object.entries(specialties)) {
      const body = find(name);
      if (body && connected(body, mercury) && connected(body, saturn) && connected(body, moon))
        record('006-' + name, 20, `இந்த மூன்று கிரகங்களுடனும் ${name} தொடர்பு பெறுவதால் ${field} சார்ந்த கல்வி ஒரு சாத்தியம்.`);
    }
  }
  return matches;
}
