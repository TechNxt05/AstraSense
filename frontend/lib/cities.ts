export interface City { name: string; lat: number; lon: number; tz: string }

const IST = "Asia/Kolkata";
export const CITIES: City[] = [
  { name: "Ahmedabad", lat: 23.02, lon: 72.57, tz: IST },
  { name: "Bengaluru", lat: 12.97, lon: 77.59, tz: IST },
  { name: "Bhopal", lat: 23.26, lon: 77.41, tz: IST },
  { name: "Chennai", lat: 13.08, lon: 80.27, tz: IST },
  { name: "Delhi", lat: 28.61, lon: 77.21, tz: IST },
  { name: "Guwahati", lat: 26.14, lon: 91.74, tz: IST },
  { name: "Hanle (Ladakh)", lat: 32.78, lon: 78.96, tz: IST },
  { name: "Hyderabad", lat: 17.39, lon: 78.49, tz: IST },
  { name: "Jaipur", lat: 26.91, lon: 75.79, tz: IST },
  { name: "Kolkata", lat: 22.57, lon: 88.36, tz: IST },
  { name: "Lucknow", lat: 26.85, lon: 80.95, tz: IST },
  { name: "Mumbai", lat: 19.08, lon: 72.88, tz: IST },
  { name: "Nainital", lat: 29.38, lon: 79.45, tz: IST },
  { name: "Pune", lat: 18.52, lon: 73.86, tz: IST },
  { name: "Cape Town", lat: -33.92, lon: 18.42, tz: "Africa/Johannesburg" },
  { name: "La Palma", lat: 28.76, lon: -17.89, tz: "Atlantic/Canary" },
  { name: "London", lat: 51.51, lon: -0.13, tz: "Europe/London" },
  { name: "New York", lat: 40.71, lon: -74.01, tz: "America/New_York" },
  { name: "San Francisco", lat: 37.77, lon: -122.42, tz: "America/Los_Angeles" },
  { name: "Santiago", lat: -33.45, lon: -70.67, tz: "America/Santiago" },
  { name: "Singapore", lat: 1.35, lon: 103.82, tz: "Asia/Singapore" },
  { name: "Sydney", lat: -33.87, lon: 151.21, tz: "Australia/Sydney" },
  { name: "Tokyo", lat: 35.68, lon: 139.69, tz: "Asia/Tokyo" },
];
