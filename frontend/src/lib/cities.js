export const CITIES = [
  { name: "Patna", lat: 25.5941, lon: 85.1376 },
  { name: "Delhi", lat: 28.6139, lon: 77.209 },
  { name: "Lucknow", lat: 26.8467, lon: 80.9462 },
  { name: "Jaipur", lat: 26.9124, lon: 75.7873 },
  { name: "Chandigarh", lat: 30.7333, lon: 76.7794 },
];

export function findCity(name) {
  return CITIES.find((city) => city.name === name) ?? null;
}
