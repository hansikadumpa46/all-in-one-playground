// Turns a spoken or typed sentence (Telugu or English) into something the app can do.
export type VoiceIntent =
  | { type: "sell"; product: string }
  | { type: "orders" }
  | { type: "add"; product: string }
  | { type: "cart" }
  | { type: "browse"; category: string }
  | { type: "search"; query: string }
  | { type: "unknown" };

const PRODUCT_WORDS: { en: string; words: string[] }[] = [
  { en: "tomato", words: ["tomato", "టమాట", "టమోట", "టొమాట"] },
  { en: "onion", words: ["onion", "ఉల్లి"] },
  { en: "potato", words: ["potato", "బంగాళ", "ఆలుగడ్డ", "ఆలూ"] },
  { en: "rice", words: ["rice", "బియ్యం", "బియ్య"] },
  { en: "chilli", words: ["chilli", "chili", "chillies", "మిరప", "మిర్చి"] },
  { en: "banana", words: ["banana", "అరటి"] },
  { en: "milk", words: ["milk", "పాలు"] },
  { en: "turmeric", words: ["turmeric", "పసుపు"] },
  { en: "mango", words: ["mango", "మామిడి"] },
  { en: "brinjal", words: ["brinjal", "eggplant", "వంకాయ"] },
];

const CATEGORY_WORDS: { id: string; words: string[] }[] = [
  { id: "vegetables", words: ["vegetable", "కూరగాయ"] },
  { id: "fruits", words: ["fruit", "పండ్ల", "పండ్లు", "పళ్ళు"] },
  { id: "grains", words: ["grain", "ధాన్య"] },
  { id: "pulses", words: ["pulse", "dal", "పప్పు"] },
  { id: "spices", words: ["spice", "మసాలా", "సుగంధ"] },
  { id: "dairy", words: ["dairy", "పాల ఉత్పత్తు"] },
];

function findProduct(text: string): string | null {
  for (const p of PRODUCT_WORDS) {
    if (p.words.some((w) => text.includes(w))) return p.en;
  }
  return null;
}

/** Search terms to try for a typed or spoken query, e.g. "ఉల్లిపాయలు" also matches "onion". */
export function searchTerms(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (q === "") return [];
  const product = findProduct(q);
  return product && product !== q ? [q, product] : [q];
}

export function parseVoiceCommand(input: string): VoiceIntent {
  const text = input.trim().toLowerCase();
  if (text === "") return { type: "unknown" };
  const product = findProduct(text);

  if (/\bsell\b|అమ్మ/.test(text)) return { type: "sell", product: product ?? "" };
  if (/order|ఆర్డర్/.test(text)) return { type: "orders" };
  if (/cart|కార్ట్|బుట్ట/.test(text)) {
    return product ? { type: "add", product } : { type: "cart" };
  }
  for (const c of CATEGORY_WORDS) {
    if (c.words.some((w) => text.includes(w))) return { type: "browse", category: c.id };
  }
  if (product) return { type: "search", query: product };

  const wants = /\b(want|need|show|find|search|buy)\b|కావాలి|చూపించ|వెతుకు|కొనాలి/.test(text);
  if (wants) {
    const cleaned = text
      .replace(/\b(i|me|my|we|want|need|show|find|search|buy|for|some|fresh|please|to|the|a)\b/g, " ")
      .replace(/నాకు|నేను|కావాలి|చూపించు|చూపించండి|వెతుకు|కొనాలి|తాజా/g, " ")
      .replace(/[?.!,]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned !== "") return { type: "search", query: cleaned };
  }
  return { type: "unknown" };
}
