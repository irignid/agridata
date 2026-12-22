// Sri Lanka's 25 districts with province and approximate centroid (lat, lon).
export const DISTRICTS = [
  { name: 'Colombo', province: 'Western', lat: 6.93, lon: 79.86, r: 0.12 },
  { name: 'Gampaha', province: 'Western', lat: 7.09, lon: 80.0, r: 0.17 },
  { name: 'Kalutara', province: 'Western', lat: 6.58, lon: 80.05, r: 0.17 },
  { name: 'Kandy', province: 'Central', lat: 7.29, lon: 80.63, r: 0.2 },
  { name: 'Matale', province: 'Central', lat: 7.47, lon: 80.62, r: 0.2 },
  { name: 'Nuwara Eliya', province: 'Central', lat: 6.97, lon: 80.77, r: 0.17 },
  { name: 'Galle', province: 'Southern', lat: 6.05, lon: 80.22, r: 0.16 },
  { name: 'Matara', province: 'Southern', lat: 5.95, lon: 80.55, r: 0.15 },
  { name: 'Hambantota', province: 'Southern', lat: 6.12, lon: 81.12, r: 0.26 },
  { name: 'Jaffna', province: 'Northern', lat: 9.66, lon: 80.02, r: 0.16 },
  { name: 'Kilinochchi', province: 'Northern', lat: 9.4, lon: 80.4, r: 0.17 },
  { name: 'Mannar', province: 'Northern', lat: 8.98, lon: 79.92, r: 0.2 },
  { name: 'Vavuniya', province: 'Northern', lat: 8.75, lon: 80.5, r: 0.2 },
  { name: 'Mullaitivu', province: 'Northern', lat: 9.27, lon: 80.81, r: 0.22 },
  { name: 'Batticaloa', province: 'Eastern', lat: 7.72, lon: 81.7, r: 0.22 },
  { name: 'Ampara', province: 'Eastern', lat: 7.3, lon: 81.67, r: 0.26 },
  { name: 'Trincomalee', province: 'Eastern', lat: 8.57, lon: 81.23, r: 0.24 },
  { name: 'Kurunegala', province: 'North Western', lat: 7.49, lon: 80.37, r: 0.26 },
  { name: 'Puttalam', province: 'North Western', lat: 8.03, lon: 79.83, r: 0.22 },
  { name: 'Anuradhapura', province: 'North Central', lat: 8.31, lon: 80.4, r: 0.3 },
  { name: 'Polonnaruwa', province: 'North Central', lat: 7.94, lon: 81.0, r: 0.24 },
  { name: 'Badulla', province: 'Uva', lat: 6.99, lon: 81.06, r: 0.22 },
  { name: 'Monaragala', province: 'Uva', lat: 6.87, lon: 81.35, r: 0.26 },
  { name: 'Ratnapura', province: 'Sabaragamuwa', lat: 6.68, lon: 80.4, r: 0.22 },
  { name: 'Kegalle', province: 'Sabaragamuwa', lat: 7.25, lon: 80.35, r: 0.16 },
];

const ALIASES = {
  nuwaraeliya: 'Nuwara Eliya',
  moneragala: 'Monaragala',
  mullativu: 'Mullaitivu',
  mulativu: 'Mullaitivu',
  kegalla: 'Kegalle',
  rathnapura: 'Ratnapura',
  hambanthota: 'Hambantota',
  anuradapura: 'Anuradhapura',
  polonaruwa: 'Polonnaruwa',
  amparai: 'Ampara',
  kilinochi: 'Kilinochchi',
  trincomale: 'Trincomalee',
  puttlam: 'Puttalam',
  mannaar: 'Mannar',
};

const KEY_INDEX = {};
for (const d of DISTRICTS) KEY_INDEX[d.name.toLowerCase().replace(/[^a-z]/g, '')] = d.name;
for (const [k, v] of Object.entries(ALIASES)) KEY_INDEX[k] = v;

/**
 * Map any spelling of a district (a string, or a GeoJSON/API properties object)
 * to our canonical name. Returns null when it is not one of the 25 districts.
 */
export function canonicalName(input) {
  if (!input) return null;
  let raw = input;
  if (typeof input === 'object') {
    raw =
      input.adm2_en ?? input.ADM2_EN ?? input.shapeName ?? input.NAME_2 ??
      input.name ?? input.district ?? input.DISTRICT ?? input.NAME;
  }
  if (!raw) return null;
  const key = String(raw).toLowerCase().replace(/[^a-z]/g, '').replace(/district$/, '');
  return KEY_INDEX[key] ?? null;
}

export const provinceOf = (name) => DISTRICTS.find((d) => d.name === name)?.province ?? '';

/**
 * Coarse offline outline: one 14-sided blob per district, centred on its
 * centroid. Only used when no real boundary file can be downloaded.
 */
export function approximateGeo() {
  const features = DISTRICTS.map((d) => {
    const ring = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const wobble = 1 + 0.12 * Math.sin(i * 2.3 + d.lat);
      ring.push([+(d.lon + Math.cos(a) * d.r * wobble).toFixed(4), +(d.lat + Math.sin(a) * d.r * wobble).toFixed(4)]);
    }
    ring.push(ring[0]);
    return {
      type: 'Feature',
      properties: { name: d.name, approximate: true },
      geometry: { type: 'Polygon', coordinates: [ring] },
    };
  });
  return { type: 'FeatureCollection', features };
}
