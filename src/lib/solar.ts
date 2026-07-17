export interface Location {
  id: 'zurich' | 'singapore' | 'sydney';
  name: string;
  flag: string;
  lat: number;
}

export const LOCATIONS: Location[] = [
  { id: 'zurich', name: 'Zurich', flag: '🇨🇭', lat: 47.4 },
  { id: 'singapore', name: 'Singapore', flag: '🇸🇬', lat: 1.35 },
  { id: 'sydney', name: 'Sydney', flag: '🇦🇺', lat: -33.9 },
];

const DEG = Math.PI / 180;

export function declinationDeg(day: number): number {
  return 23.44 * Math.sin((2 * Math.PI * (day - 80)) / 365);
}

export interface SunPos {
  altDeg: number;
  azDeg: number;
}
// azDeg measured from north, clockwise, 0..360 (N=0, E=90, S=180, W=270).

export function sunPosition(latDeg: number, day: number, hours: number): SunPos {
  const lat = latDeg * DEG;
  const dec = declinationDeg(day) * DEG;
  const H = (hours - 12) * 15 * DEG;

  const sinAlt =
    Math.sin(lat) * Math.sin(dec) +
    Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const altClamped = Math.max(-1, Math.min(1, sinAlt));
  const alt = Math.asin(altClamped);
  const cosAlt = Math.cos(alt);

  let azDeg: number;
  if (Math.abs(cosAlt) < 1e-6) {
    azDeg = 180;
  } else {
    let cosAz =
      (Math.sin(dec) - sinAlt * Math.sin(lat)) / (cosAlt * Math.cos(lat));
    cosAz = Math.max(-1, Math.min(1, cosAz));
    let az = Math.acos(cosAz) / DEG;
    if (H > 0) az = 360 - az;
    azDeg = az;
  }

  return { altDeg: alt / DEG, azDeg };
}

export function sunTimes(
  latDeg: number,
  day: number
): { sunrise: number; sunset: number } {
  const lat = latDeg * DEG;
  const dec = declinationDeg(day) * DEG;
  let cosH0 = -Math.tan(lat) * Math.tan(dec);
  cosH0 = Math.max(-1, Math.min(1, cosH0));
  const H0hours = Math.acos(cosH0) / DEG / 15;
  return { sunrise: 12 - H0hours, sunset: 12 + H0hours };
}

export function facingAzimuthDeg(latDeg: number, day: number): number {
  return declinationDeg(day) > latDeg ? 0 : 180;
}

export function wrap180(deg: number): number {
  let d = deg % 360;
  if (d <= -180) d += 360;
  if (d > 180) d -= 360;
  return d;
}

export const MONTH_STARTS: number[] = [
  0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334,
];

export const MONTH_NAMES: string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function dayToDate(day: number): {
  month: number;
  dayOfMonth: number;
  monthName: string;
} {
  const d = Math.max(0, Math.min(364, Math.floor(day)));
  let month = 0;
  for (let i = MONTH_STARTS.length - 1; i >= 0; i--) {
    if (d >= MONTH_STARTS[i]) {
      month = i;
      break;
    }
  }
  const dayOfMonth = d - MONTH_STARTS[month] + 1;
  return { month, dayOfMonth, monthName: MONTH_NAMES[month] };
}

export function seasonLabel(latDeg: number, day: number): string {
  if (Math.abs(latDeg) < 10) return 'Warm all year 🌴';

  const { month } = dayToDate(day);
  // Northern hemisphere seasons by month (0-based).
  let north: string;
  if (month === 11 || month === 0 || month === 1) north = 'Winter ❄️';
  else if (month >= 2 && month <= 4) north = 'Spring 🌸';
  else if (month >= 5 && month <= 7) north = 'Summer ☀️';
  else north = 'Autumn 🍂';

  if (latDeg >= 0) return north;

  // Southern hemisphere: swap opposite seasons.
  switch (north) {
    case 'Winter ❄️':
      return 'Summer ☀️';
    case 'Summer ☀️':
      return 'Winter ❄️';
    case 'Spring 🌸':
      return 'Autumn 🍂';
    default:
      return 'Spring 🌸';
  }
}
