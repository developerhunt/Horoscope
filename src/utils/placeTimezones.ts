import { getAllTimezones, getCountry } from 'countries-and-timezones';

// Use the country returned for the selected place. Some countries need a
// regional choice even when their zones have the same present-day offset.
export function placeTimezones(countryCode?: string): string[] {
  const country = countryCode && getCountry(countryCode.toUpperCase());
  return country && country.timezones.length ? country.timezones : Object.keys(getAllTimezones()).sort();
}
