import { INDIAN_STATES } from '../constants/indian-states.constant';

type PostalApiPostOffice = {
  Name?: string;
  District?: string;
  State?: string;
  Pincode?: string;
};

type PostalApiResponseItem = {
  Status?: string;
  PostOffice?: PostalApiPostOffice[] | null;
};

export interface PostalPincodeDetails {
  pincode: string;
  district: string;
  stateName: string;
  gstStateCode: string;
  officeName: string;
}

const STATE_NAME_ALIASES: Record<string, string> = {
  ANDHRAPRADESH: '37',
  CHHATISGARH: '22',
  CHHATTISGARH: '22',
  ORISSA: '21',
  ODISHA: '21',
  TAMILNADU: '33',
};

const normalizeStateLabel = (value: string | null | undefined) =>
  String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

export function resolveGstStateCodeFromName(stateName: string): string {
  const normalizedInput = normalizeStateLabel(stateName);
  if (!normalizedInput) return '';

  if (STATE_NAME_ALIASES[normalizedInput]) {
    return STATE_NAME_ALIASES[normalizedInput];
  }

  const state = INDIAN_STATES.find((entry) => {
    const normalizedName = normalizeStateLabel(entry.name);
    return (
      normalizedName === normalizedInput ||
      normalizedName.includes(normalizedInput) ||
      normalizedInput.includes(normalizedName)
    );
  });

  return state?.gstCode || '';
}

export async function getPincodeDetailsFromPostalApi(
  pincode: string,
): Promise<PostalPincodeDetails | null> {
  const normalizedPincode = String(pincode || '')
    .replace(/\D/g, '')
    .slice(0, 6);
  if (normalizedPincode.length !== 6) return null;

  try {
    const response = await fetch(
      `https://api.postalpincode.in/pincode/${normalizedPincode}`,
      { cache: 'no-store' },
    );
    if (!response.ok) return null;

    const data = (await response.json()) as PostalApiResponseItem[];
    const result = Array.isArray(data) && data.length > 0 ? data[0] : null;
    const status = String(result?.Status || '').toUpperCase();
    if (status !== 'SUCCESS') return null;

    const postOffices = Array.isArray(result?.PostOffice)
      ? result.PostOffice
      : [];
    const firstOffice = postOffices[0];
    if (!firstOffice) return null;

    const stateName = String(firstOffice.State || '').trim();
    const district = String(firstOffice.District || '').trim();
    const officeName = String(firstOffice.Name || '').trim();
    const resolvedPincode = String(firstOffice.Pincode || normalizedPincode)
      .replace(/\D/g, '')
      .slice(0, 6);

    return {
      pincode: resolvedPincode || normalizedPincode,
      district,
      stateName,
      gstStateCode: resolveGstStateCodeFromName(stateName),
      officeName,
    };
  } catch {
    return null;
  }
}
