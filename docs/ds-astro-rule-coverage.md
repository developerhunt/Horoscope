# D.S.Astro System Rule Coverage Documentation

**Source Book**: *D.S.Astro System - தசாநாதன் இருக்கும் இடத்தை லக்கினமாக பாவித்து பலன் எடுக்கும் முறை*  
**Author**: T. ஜெய்சங்கர், மதுரை (Ayyan Astro Academy, Madurai)  
**Total Pages**: 131 Pages  

---

## 1. System Overview & Core Methodology

The D.S.Astro System is an empirical, deterministic predictive astrological methodology established by Astrologer T. Jeyashankar of Ayyan Astro Academy, Madurai.

### Core Calculation Flow:
1. **Current Dasa Lord** (தசா நாதன்)
2. **Sign Occupied by Dasa Lord** $\rightarrow$ **Temporary Lagna** (தற்காலிக லக்னம்)
3. **Lord of that Sign** $\rightarrow$ **Temporary Lagna Lord** (தசாநாதனுக்கு வீடு கொடுத்தவர்)
4. **House, Star Lord, Relationships, Sthana Balam, Aspects, Transits, Timing** $\rightarrow$ **Predictive Assessment**

---

## Reading the inventory

The table lists topics and rule identifiers in the original project catalogue. A catalogued topic can include rules awaiting verification. Runtime implementations are in `src/data/dsKnowledgeBase.ts`, `dsPeriod.ts` and `dsEducation.ts`. The period calculation and the sign grids were checked against printed pp.6–16. The adult relationship section uses Venus conjunctions on printed pp.122–124. These are traditional interpretations of chart placements. Personal conduct and medical conditions cannot be established from them.

The other two books use separate interpretive methods. `nadiReadings.ts` identifies the page or worked chart for each implemented group. A single chart biography can depend on a transit, a palm sign, or family history that birth details alone cannot supply. The present rules cover a subset of both Nadi books. Page references identify evidence for individual conditions and do not certify whole-book coverage.

## 2. Topic and rule inventory

| Page Range | Topic / Section | Rule IDs | Status | Notes |
|---|---|---|---|---|
| **1–6** | Core Methodology & Temporary Lagna | `DS-GEN-001`, `DS-GEN-002` | Catalogued | Dasa Lord sign = Temporary Lagna; Dispositor = Lagna Lord |
| **7–10** | Uyir & Porul Karakatvam, 1-5-9, Kendra, 3-11, 6-8, 2-12 | `DS-GEN-003` to `DS-GEN-007` | Catalogued | Trine activates Uyir; Kendra activates Porul; 3-11 requires struggles; 6-8/2-12 evaluated with Sthana Balam |
| **10–11** | Timing within Dasa/Bhukti, Seasons, Time of Day | `DS-ADV-003` | Catalogued | Beginning/Middle/End sections of signs; Morning/Noon/Evening/Night mapping |
| **12** | 12 Zodiac Signs Body Organs Mapping | `DS-BOD-001` | Catalogued | Head to Feet anatomical mappings |
| **13–14** | Direction of Alliance, Street Layout, Legs of Signs | `DS-TRV-002`, `DS-VEH-003` | Catalogued | 4 cardinal directions, street types, vehicle wheel counts |
| **15–16** | Agriculture Land, Soil Fertility, Crop Varieties | `DS-AGR-001`, `DS-AGR-002` | Catalogued | Soil strength points (Full, Half, Arid, Barren) |
| **17–21** | Education, Budhaditya, Medical MBBS, Aviation, CA/Banking | `DS-EDU-001` to `DS-EDU-009` | Catalogued | Mercury primary rule, 15° threshold, retrograde exceptions, medical specializations |
| **21–27** | Marriage Timing, Mars Mangalakaraka, 12th Lord, Bhuktis | `DS-MAR-001` to `DS-MAR-004`, `DS-ASP-001` | Catalogued | Mars free from Ketu/Saturn/Mandi; Dasa Lord + 12th Lord link; double 12th lord bhukti rule |
| **28–29** | Parivarthanai (Exchange) & Alliance Origin | `DS-EXC-001`, `DS-EXC-002`, `DS-MAR-006` | Catalogued | Exchange yields disappointment/direction change; relative vs outsider match |
| **30–35** | Love Marriage, Divorce, Second Marriage, Sensual Unions | `DS-MAR-005`, `DS-MAR-007` to `DS-MAR-009` | Catalogued | 2/7 with 5/11 & Mercury for love; 2nd lord with 6/8/Ketu for divorce; Papakarthari Mars for 2nd marriage |
| **36–42** | Progeny, 15 Gender Rules, Twins, Adoption | `DS-CHD-001` to `DS-CHD-005` | Catalogued | 5th house/Guru strength; male/female sign & visibility; Ubaya Rasi twins; 9/10 adoption |
| **43–47** | Career: Govt (Central/State), Business, Hereditary, Stability | `DS-CAR-001` to `DS-CAR-005`, `DS-CAR-007` | Catalogued | Central govt (Mer+Ven/Jup + Sat/Sun/Mars); State govt (Mer+Sun+Mars+Sat); 30-40 yr career (Sun+Sat) |
| **47–51** | Wealth, Debt Resolution, 8th House Windfall, Foreign Career | `DS-FIN-001` to `DS-FIN-004`, `DS-CAR-006`, `DS-TRV-001` | Catalogued | 2/11 millionaire yoga; 6th lord/Ketu debt clearing; foreign job in 3/6/8/12; permanent citizenship |
| **52–57** | 6th Lord Diseases, Recovery, Own House, Vehicles, In-laws, Senior Home | `DS-HLT-001` to `DS-HLT-004`, `DS-PROP-001` to `003`, `DS-VEH-001`, `DS-MAR-010`, `DS-HOU-002`, `DS-PAR-003` | Catalogued | Planetary disease table; Moon for house; Venus+Rahu for luxury car; 11th in 2/4 for matrilocal marriage |
| **58–60** | Spouse Characteristics & Ubaya Rasi Twins | `DS-MAR-011`, `DS-CHD-003` | Catalogued | 7th lord & Venus associations with 9 planets |
| **61–75** | Longevity, Parents & Sibling Vulnerabilities, Sthana Balam Points | `DS-PAR-001`, `DS-PAR-002`, `DS-SIB-001` to `004` | Catalogued | Sthana Balam table (Exalt=6, Moola=5, Own=4, Friend=3, Neutral=2, Enemy=1, Deb=0); 5th for maternal uncle |
| **76–85** | Rahu/Ketu Secrets, Dispositor Exaltation/Retrograde, Aspects | `DS-RAK-001`, `DS-RAK-002`, `DS-RAK-004`, `DS-ASP-001` to `003` | Catalogued | Rahu amplifies, Ketu restricts; Mars 4/8, Jupiter 5/9, Saturn 3/10 special aspects |
| **86–90** | Chandra-Mangala, Rahu-Ketu Midpoints, Punarphoo, Accidents | `DS-ADV-001`, `DS-ADV-002`, `DS-RAK-003`, `DS-HLT-005` | Catalogued | Midpoint 4th axis from Rahu-Ketu; Punarphoo land/gold/romance desires; unnatural death combinations |
| **91–105** | Deceased Chart Detection, Developmental Afflictions | `DS-CHD-005`, `DS-HLT-001`, `DS-HLT-004` | Catalogued | Debilitated Dasa Lord and dispositor; ENT, speech, and brain developmental markers |
| **106–131** | 12 Houses Secrets, Private Anatomy, Breast Health, Lactation | `DS-HOU-001`, `DS-BOD-002` | Catalogued | 12 Bhavas intimate significations, Cancer/Moon/Venus lactation rules |
