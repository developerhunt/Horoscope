import type { DSPlanetPosition } from './dsKnowledgeBase';

const topics: Record<number, string> = {
  1: 'உறவுகள், குடும்ப வளர்ச்சி மற்றும் சமூக அங்கீகாரம்',
  5: 'உறவுகள், குடும்ப வளர்ச்சி மற்றும் சமூக அங்கீகாரம்',
  9: 'உறவுகள், குடும்ப வளர்ச்சி மற்றும் சமூக அங்கீகாரம்',
  4: 'வீடு, சொத்து, வாகனம் மற்றும் குடும்பப் பொறுப்புகள்',
  7: 'தொழில், கூட்டுப் பொறுப்பு மற்றும் துணையுடனான உறவு',
  10: 'பணி, தொழில் மற்றும் பொருள் சார்ந்த பொறுப்புகள்',
  3: 'தொடர்ந்த முயற்சியால் அடையக்கூடிய முன்னேற்றம்',
  11: 'தொடர்ந்த முயற்சியால் அடையக்கூடிய முன்னேற்றம்',
  6: 'உத்தியோகம், கடன் மற்றும் எதிர்கொள்ள வேண்டிய பொறுப்புகள்',
  8: 'எதிர்பாராத மாற்றங்கள் மற்றும் சொத்து சார்ந்த விவகாரங்கள்',
  2: 'குடும்பம், வரவு மற்றும் செலவு',
  12: 'குடும்பம், வரவு மற்றும் செலவு'
};

// D.S., printed pp.6–9. Both rulers are taken from the period planet.
// The houses identify topics; a favourable outcome requires further strength rules.
export function periodReading(pivot: DSPlanetPosition, dispositor: DSPlanetPosition, star: DSPlanetPosition) {
  const house = (star.sign - dispositor.sign + 12) % 12 + 1;
  const phase = ['ஆரம்பம்', 'மத்திம பகுதி', 'முடிவு'][pivot.sign % 3];
  const dayPart = ['காலை', 'பகல்', 'மாலை'][pivot.sign % 3];
  const season = ['கோடை', 'காற்று', 'மழை', 'குளிர்'][Math.floor(((pivot.sign + 1) % 12) / 3)];
  return {
    timing: `கால அதிபதியின் ராசிக்குரிய காலக் குறிப்புகள்: ${phase}, ${dayPart}, ${season} காலம்.`,
    summary: `இந்தக் காலத்தில் ${topics[house]} பற்றிய கேள்விகள் முக்கியமாகலாம்.`,
    evidence: `${pivot.name} இருக்கும் ராசியின் அதிபதி ${dispositor.name}. ${pivot.name} இருக்கும் நட்சத்திரத்தின் அதிபதி ${star.name}. ராசி அதிபதியிலிருந்து நட்சத்திர அதிபதி ${house}ஆம் இடத்தில் உள்ளார்.`,
    house
  };
}
