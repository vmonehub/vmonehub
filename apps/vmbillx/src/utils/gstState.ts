import { INDIAN_STATES, getStateFromCode } from '@/data/states';

type ShopStateSource = {
  gstin?: string | null;
  stateCode?: string | null;
};

export const normalizeStateCode = (value?: string | null) => {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 2);
  if (!digits) return '';
  return digits.padStart(2, '0');
};

const normalizeStateLabel = (value?: string | null) =>
  String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

export const resolveStateCodeFromStateName = (stateName?: string | null) => {
  const normalizedInput = normalizeStateLabel(stateName);
  if (!normalizedInput) return '';

  const aliases: Record<string, string> = {
    ANDHRAPRADESH: '37',
    CHHATISGARH: '22',
    CHHATTISGARH: '22',
    ORISSA: '21',
    ODISHA: '21',
    TAMILNADU: '33',
  };
  if (aliases[normalizedInput]) {
    return aliases[normalizedInput];
  }

  for (const state of INDIAN_STATES) {
    const [codeRaw, ...nameParts] = String(state).split(' - ');
    const code = normalizeStateCode(codeRaw);
    const name = nameParts.join(' - ');
    if (!code || !name) continue;

    const normalizedName = normalizeStateLabel(name);
    if (
      normalizedName === normalizedInput ||
      normalizedName.includes(normalizedInput) ||
      normalizedInput.includes(normalizedName)
    ) {
      return code;
    }
  }

  return '';
};

export const extractStateCodeFromGstin = (gstin?: string | null) => {
  const normalized = String(gstin || '').trim().toUpperCase();
  if (normalized.length < 2) return '';
  return normalizeStateCode(normalized.slice(0, 2));
};

export const extractStateCodeFromPlaceOfSupply = (
  placeOfSupply?: string | null,
) => {
  const value = String(placeOfSupply || '').trim();
  if (!value) return '';
  const startMatch = value.match(/^(\d{2})\b/);
  if (startMatch?.[1]) return normalizeStateCode(startMatch[1]);
  const anyMatch = value.match(/\b(\d{2})\b/);
  if (anyMatch?.[1]) return normalizeStateCode(anyMatch[1]);
  return '';
};

export const getStateLabelFromCode = (stateCode?: string | null) => {
  const normalized = normalizeStateCode(stateCode);
  if (!normalized) return '';
  return getStateFromCode(normalized) || `${normalized} - Unknown`;
};

export const resolveSupplierStateCode = (shop: ShopStateSource) => {
  const fromGstin = extractStateCodeFromGstin(shop.gstin);
  if (fromGstin) return fromGstin;
  return normalizeStateCode(shop.stateCode);
};

export const resolveDefaultPlaceOfSupply = (shop: ShopStateSource) => {
  const supplierCode = resolveSupplierStateCode(shop);
  if (supplierCode) {
    return getStateLabelFromCode(supplierCode);
  }
  return INDIAN_STATES.find((state) => state.startsWith('33')) || '33 - Tamil Nadu';
};

export const resolveBuyerPlaceOfSupply = (
  customerGstin: string | null | undefined,
  fallbackPlaceOfSupply: string | null | undefined,
  shop: ShopStateSource,
) => {
  const buyerCode = extractStateCodeFromGstin(customerGstin);
  if (buyerCode) {
    return getStateLabelFromCode(buyerCode);
  }

  const fallbackCode = extractStateCodeFromPlaceOfSupply(fallbackPlaceOfSupply);
  if (fallbackCode) {
    return getStateLabelFromCode(fallbackCode);
  }

  return resolveDefaultPlaceOfSupply(shop);
};

export const isInterStateTransaction = (
  customerGstin: string | null | undefined,
  placeOfSupply: string | null | undefined,
  shop: ShopStateSource,
) => {
  const supplierCode = resolveSupplierStateCode(shop);
  const buyerCode =
    extractStateCodeFromPlaceOfSupply(placeOfSupply) ||
    extractStateCodeFromGstin(customerGstin) ||
    supplierCode;

  return Boolean(supplierCode && buyerCode && supplierCode !== buyerCode);
};
