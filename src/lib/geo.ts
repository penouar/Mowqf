// Distances + the design's SVG map (360x180) mapped onto a real Casablanca–Berrechid bounding box.
export const MAP_BOX = { north: 33.62, south: 33.25, west: -7.75, east: -7.35 }; // Maarif .. Berrechid
export const MAP_W = 360;
export const MAP_H = 180;

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function toSvg(lat: number, lng: number) {
  const x = ((lng - MAP_BOX.west) / (MAP_BOX.east - MAP_BOX.west)) * MAP_W;
  const y = ((MAP_BOX.north - lat) / (MAP_BOX.north - MAP_BOX.south)) * MAP_H;
  return { x: Math.max(6, Math.min(MAP_W - 6, x)), y: Math.max(6, Math.min(MAP_H - 6, y)) };
}

export function fromSvg(x: number, y: number) {
  const lng = MAP_BOX.west + (x / MAP_W) * (MAP_BOX.east - MAP_BOX.west);
  const lat = MAP_BOX.north - (y / MAP_H) * (MAP_BOX.north - MAP_BOX.south);
  return { lat: +lat.toFixed(5), lng: +lng.toFixed(5) };
}

/** Named districts drawn on the design map (approximate real coordinates). */
export const DISTRICTS = [
  { ar: 'المعاريف', fr: 'Maarif', lat: 33.585, lng: -7.635 },
  { ar: 'سيدي معروف', fr: 'Sidi Maarouf', lat: 33.53, lng: -7.64 },
  { ar: 'بوسكورة', fr: 'Bouskoura', lat: 33.47, lng: -7.65 },
  { ar: 'عين السبع', fr: 'Ain Sebaa', lat: 33.6, lng: -7.53 },
  { ar: 'الحي الحسني', fr: 'Hay Hassani', lat: 33.56, lng: -7.68 },
  { ar: 'برشيد', fr: 'Berrechid', lat: 33.27, lng: -7.58 },
  { ar: 'دار بوعزة', fr: 'Dar Bouazza', lat: 33.52, lng: -7.74 },
];

export function nearestDistrict(lat: number, lng: number) {
  let best = DISTRICTS[0];
  let bestD = Infinity;
  for (const d of DISTRICTS) {
    const dist = haversineKm(lat, lng, d.lat, d.lng);
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return best;
}

export const fmtKm = (km: number) => (km < 10 ? km.toFixed(1) : Math.round(km).toString());
