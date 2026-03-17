import type { Settings } from '../types';

const booleanKeys = new Set<keyof Settings>([
  'enableGuestCheckout',
  'requirePhoneVerification',
  'enableStripe',
  'enablePayPal',
  'enableCOD',
  'orderConfirmationEmail',
  'shippingUpdatesEmail',
  'smsNotifications',
  'require2FAForAdmins',
]);

const numberKeys = new Set<keyof Settings>([
  'taxRate',
  'pointsPerCurrency',
  'flatRateShipping',
  'freeShippingThreshold',
  'sessionTimeout',
  'stockAlertThreshold',
]);

const stringArrayKeys = new Set<keyof Settings>([
  'opoKeywords',
]);

const enumValidators: Partial<Record<keyof Settings, (value: unknown) => boolean>> = {
  theme: (value) => value === 'light' || value === 'dark',
};

const isString = (value: unknown): value is string => typeof value === 'string';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export const validateSettingsImport = (
  payload: unknown,
  allowedKeys: ReadonlySet<string>,
): Partial<Settings> => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Settings file must contain a JSON object.');
  }

  const result: Record<string, unknown> = {};

  for (const [rawKey, value] of Object.entries(payload)) {
    if (!allowedKeys.has(rawKey)) {
      continue;
    }

    const key = rawKey as keyof Settings;

    if (booleanKeys.has(key)) {
      if (typeof value !== 'boolean') {
        throw new Error(`${key} must be a boolean.`);
      }
      result[key] = value;
      continue;
    }

    if (numberKeys.has(key)) {
      if (typeof value !== 'number' || Number.isNaN(value)) {
        throw new Error(`${key} must be a number.`);
      }
      result[key] = value;
      continue;
    }

    if (stringArrayKeys.has(key)) {
      if (!isStringArray(value)) {
        throw new Error(`${key} must be an array of strings.`);
      }
      result[key] = value;
      continue;
    }

    const enumValidator = enumValidators[key];
    if (enumValidator) {
      if (!enumValidator(value)) {
        throw new Error(`${key} has an invalid value.`);
      }
      result[key] = value;
      continue;
    }

    if (!isString(value)) {
      throw new Error(`${key} must be a string.`);
    }

    result[key] = value;
  }

  if (Object.keys(result).length === 0) {
    throw new Error('No supported settings were found in this file.');
  }

  return result as Partial<Settings>;
};
