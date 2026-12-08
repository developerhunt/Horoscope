// All period boundaries represent civil dates in the chart calendar.
export function timelineDate(value: string): Date {
  const parts = value.split(/[-/]/);
  if (parts.length !== 3) return new Date(NaN);
  const [year, month, day] = (parts[0].length === 4 ? parts : parts.reverse()).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date : new Date(NaN);
}
