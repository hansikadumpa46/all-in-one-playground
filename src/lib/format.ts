export const CATEGORIES = [
  { id: "vegetables", emoji: "🥬" },
  { id: "fruits", emoji: "🍌" },
  { id: "grains", emoji: "🌾" },
  { id: "pulses", emoji: "🫘" },
  { id: "rice", emoji: "🍚" },
  { id: "spices", emoji: "🌶️" },
  { id: "dairy", emoji: "🥛" },
  { id: "other", emoji: "🧺" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const UNITS = ["kg", "quintal", "ton", "dozen", "litre", "piece", "bunch"] as const;

const inrFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function inr(amount: number): string {
  return inrFormat.format(amount);
}

export function qty(n: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);
}

export function place(village: string, district: string): string {
  return [village, district].filter((p) => p.trim() !== "").join(", ");
}
