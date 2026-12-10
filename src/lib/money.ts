/**
 * Money is integer kobo. Server arithmetic uses bigint; JSON carries decimal strings (TRD §5).
 * 1 NGN = 100 kobo. No floating point anywhere in money paths.
 */
export type KoboString = string;

const KOBO_PATTERN = /^(0|[1-9]\d{0,15})$/;

export function toKobo(value: bigint | number | string): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new RangeError("kobo amounts must be safe integers");
    return BigInt(value);
  }
  if (!KOBO_PATTERN.test(value)) throw new RangeError(`invalid kobo string: ${value}`);
  return BigInt(value);
}

export const koboToString = (k: bigint): KoboString => k.toString(10);

/** Format kobo for display, e.g. 150050n -> "₦1,500.50", 150000n -> "₦1,500". */
export function formatNaira(kobo: bigint | string | number): string {
  const k = toKobo(kobo);
  const negative = k < 0n;
  const abs = negative ? -k : k;
  const naira = abs / 100n;
  const rem = abs % 100n;
  const grouped = naira.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const body = rem === 0n ? grouped : `${grouped}.${rem.toString().padStart(2, "0")}`;
  return `${negative ? "-" : ""}₦${body}`;
}

export function sumKobo(values: Iterable<bigint>): bigint {
  let total = 0n;
  for (const v of values) total += v;
  return total;
}
