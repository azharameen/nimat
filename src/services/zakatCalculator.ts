import type {
  ZakatAssetsInput,
  ZakatCalculationResult,
  ZakatCharityEntry,
  ZakatLocalVault,
} from '../types/app';

export const ZAKAT_LOCAL_STORAGE_KEY = 'noor_al_huda_zakat_local_v1';
export const GOLD_NISAB_GRAMS = 87.48;
export const SILVER_NISAB_GRAMS = 612.36;
export const ZAKAT_RATE = 0.025;

export const DEFAULT_ZAKAT_ASSETS: ZakatAssetsInput = {
  cashAndBank: 0,
  goldGrams: 0,
  goldPricePerGram: 7500,
  silverGrams: 0,
  silverPricePerGram: 95,
  investmentsAndShares: 0,
  businessInventory: 0,
  shortTermDebts: 0,
  nisabStandard: 'silver',
};

function sanitizeNonNegative(val: unknown, max = 1_000_000_000_000): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(max, val));
}

export function sanitizeZakatAssets(raw?: Partial<ZakatAssetsInput> | null): ZakatAssetsInput {
  return {
    cashAndBank: sanitizeNonNegative(raw?.cashAndBank),
    goldGrams: sanitizeNonNegative(raw?.goldGrams, 1_000_000),
    goldPricePerGram: sanitizeNonNegative(
      raw?.goldPricePerGram ?? DEFAULT_ZAKAT_ASSETS.goldPricePerGram,
      10_000_000,
    ),
    silverGrams: sanitizeNonNegative(raw?.silverGrams, 10_000_000),
    silverPricePerGram: sanitizeNonNegative(
      raw?.silverPricePerGram ?? DEFAULT_ZAKAT_ASSETS.silverPricePerGram,
      10_000_000,
    ),
    investmentsAndShares: sanitizeNonNegative(raw?.investmentsAndShares),
    businessInventory: sanitizeNonNegative(raw?.businessInventory),
    shortTermDebts: sanitizeNonNegative(raw?.shortTermDebts),
    nisabStandard: raw?.nisabStandard === 'gold' ? 'gold' : 'silver',
  };
}

export function calculateZakat(rawInput: ZakatAssetsInput): ZakatCalculationResult {
  const input = sanitizeZakatAssets(rawInput);
  const goldValue = input.goldGrams * input.goldPricePerGram;
  const silverValue = input.silverGrams * input.silverPricePerGram;
  const grossZakatableAssets =
    input.cashAndBank +
    goldValue +
    silverValue +
    input.investmentsAndShares +
    input.businessInventory;

  const netZakatableWealth = Math.max(0, grossZakatableAssets - input.shortTermDebts);

  const nisabThreshold =
    input.nisabStandard === 'gold'
      ? GOLD_NISAB_GRAMS * input.goldPricePerGram
      : SILVER_NISAB_GRAMS * input.silverPricePerGram;

  const isNisabMet = nisabThreshold > 0 ? netZakatableWealth >= nisabThreshold : netZakatableWealth > 0;
  const zakatDue = isNisabMet ? Math.round(netZakatableWealth * ZAKAT_RATE * 100) / 100 : 0;

  return {
    cashAndBank: input.cashAndBank,
    goldValue,
    silverValue,
    investmentsAndShares: input.investmentsAndShares,
    businessInventory: input.businessInventory,
    grossZakatableAssets,
    shortTermDebts: input.shortTermDebts,
    netZakatableWealth,
    nisabStandard: input.nisabStandard,
    nisabThreshold,
    isNisabMet,
    zakatDue,
  };
}

export function loadZakatVault(): ZakatLocalVault {
  const fallback: ZakatLocalVault = {
    assets: { ...DEFAULT_ZAKAT_ASSETS },
    charityLog: [],
    updatedAt: 0,
  };

  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(ZAKAT_LOCAL_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ZakatLocalVault>;
    const charityLog: ZakatCharityEntry[] = Array.isArray(parsed.charityLog)
      ? parsed.charityLog
          .filter(
            (item): item is ZakatCharityEntry =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.dateKey === 'string' &&
              typeof item.amount === 'number' &&
              Number.isFinite(item.amount),
          )
          .slice(0, 120)
      : [];

    return {
      assets: sanitizeZakatAssets(parsed.assets),
      charityLog,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return fallback;
  }
}

export function saveZakatVault(vault: ZakatLocalVault): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      ZAKAT_LOCAL_STORAGE_KEY,
      JSON.stringify({
        assets: sanitizeZakatAssets(vault.assets),
        charityLog: vault.charityLog.slice(0, 120),
        updatedAt: Date.now(),
      }),
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearZakatVault(): ZakatLocalVault {
  const empty: ZakatLocalVault = {
    assets: { ...DEFAULT_ZAKAT_ASSETS },
    charityLog: [],
    updatedAt: Date.now(),
  };
  saveZakatVault(empty);
  return empty;
}

export function formatCurrencyAmount(
  amount: number,
  currencyCode = 'INR',
  currencySymbol = '₹',
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currencyCode || 'INR',
      maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
    }).format(safe);
  } catch {
    return `${currencySymbol}${safe.toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })}`;
  }
}
