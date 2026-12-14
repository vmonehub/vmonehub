/**
 * csv-security.util.ts
 * Provides security utilities to prevent CSV Formula Injection.
 */

/**
 * Escapes potentially dangerous characters in CSV output that could be interpreted
 * as executable formulas by spreadsheet applications (Excel, LibreOffice, etc.).
 *
 * Prepends a single quote (') to cells starting with =, +, -, or @.
 *
 * @param value The raw cell value
 * @returns The sanitized cell value
 */
export function sanitizeForCsv(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  const strValue = String(value);

  if (
    strValue.startsWith('=') ||
    strValue.startsWith('+') ||
    strValue.startsWith('-') ||
    strValue.startsWith('@') ||
    strValue.startsWith('\t') ||
    strValue.startsWith('\r')
  ) {
    return `'${strValue}`;
  }

  return strValue;
}

/**
 * Deeply sanitizes an array of objects (e.g. rows for Excel/CSV export)
 * applying sanitizeForCsv to string values to prevent formula injection.
 */
export function sanitizeSheetData(data: any[]): any[] {
  if (!Array.isArray(data)) return data;
  return data.map((row) => {
    const safeRow: any = {};
    for (const key in row) {
      if (typeof row[key] === 'string') {
        safeRow[key] = sanitizeForCsv(row[key]);
      } else {
        safeRow[key] = row[key]; // Leave numbers, booleans, dates intact for Excel formatting
      }
    }
    return safeRow;
  });
}
