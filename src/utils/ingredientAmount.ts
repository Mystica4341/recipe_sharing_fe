const KITCHEN_DENOMINATORS = [2, 3, 4, 6, 8] as const;
const FRACTION_TOLERANCE = 0.002;

export const QUICK_FRACTION_CHIPS = ['1/4', '1/3', '1/2', '2/3', '3/4'] as const;

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅙': '1/6',
  '⅚': '5/6',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
};

function roundTo4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * Parses a number or kitchen fraction string ("1/4", "2/3", "1 1/2", "0,5")
 * into a non-negative number rounded to 4 decimal places. Returns null if invalid.
 */
export function parseIngredientAmount(raw: number | string): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? roundTo4(raw) : null;
  }

  let normalized = raw.trim();
  if (!normalized) {
    return null;
  }

  for (const [symbol, ascii] of Object.entries(UNICODE_FRACTIONS)) {
    if (normalized.includes(symbol)) {
      normalized = normalized.replaceAll(symbol, ` ${ascii} `);
    }
  }
  normalized = normalized.replace(/\s+/g, ' ').trim();

  // Mixed number: "1 1/2"
  const mixedMatch = normalized.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den <= 0) return null;
    return roundTo4(whole + num / den);
  }

  // Simple fraction: "1/4", "2/3"
  const fractionMatch = normalized.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fractionMatch) {
    const num = Number(fractionMatch[1]);
    const den = Number(fractionMatch[2]);
    if (den <= 0) return null;
    return roundTo4(num / den);
  }

  // Integer or decimal (supports "." and ",")
  const decimalNormalized = normalized.replace(',', '.');
  if (/^\d+(?:\.\d+)?$/.test(decimalNormalized)) {
    const parsed = Number(decimalNormalized);
    return Number.isFinite(parsed) && parsed >= 0 ? roundTo4(parsed) : null;
  }

  return null;
}

/**
 * Formats a numeric ingredient amount as a readable kitchen ASCII fraction when it matches
 * common denominators {2, 3, 4, 6, 8} (e.g. 0.25 -> "1/4", 0.6667 -> "2/3", 1.5 -> "1 1/2").
 */
export function formatIngredientAmount(value: number): string {
  if (!Number.isFinite(value) || value < 0) {
    return String(value);
  }

  const nearestInt = Math.round(value);
  if (Math.abs(value - nearestInt) < 1e-4) {
    return String(nearestInt);
  }

  const whole = Math.floor(value + 1e-6);
  const remainder = value - whole;

  if (remainder < 1e-4) {
    return String(whole);
  }

  for (const den of KITCHEN_DENOMINATORS) {
    const num = Math.round(remainder * den);
    if (num > 0 && num < den && gcd(num, den) === 1) {
      if (Math.abs(remainder - num / den) <= FRACTION_TOLERANCE) {
        return whole > 0 ? `${whole} ${num}/${den}` : `${num}/${den}`;
      }
    }
  }

  return String(Number(value.toFixed(4)));
}
