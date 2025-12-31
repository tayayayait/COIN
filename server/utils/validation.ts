export const asString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`INVALID_${field.toUpperCase()}`);
  }
  return value.trim();
};

export const asNumber = (value: unknown, field: string): number => {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`INVALID_${field.toUpperCase()}`);
  }
  return value;
};

export const asPositiveNumber = (value: unknown, field: string): number => {
  const num = asNumber(value, field);
  if (num <= 0) {
    throw new Error(`INVALID_${field.toUpperCase()}`);
  }
  return num;
};

export const asEnum = <T extends string>(value: unknown, allowed: readonly T[], field: string): T => {
  if (typeof value !== 'string') {
    throw new Error(`INVALID_${field.toUpperCase()}`);
  }
  const upper = value.toUpperCase();
  const match = allowed.find((entry) => entry === upper);
  if (!match) {
    throw new Error(`INVALID_${field.toUpperCase()}`);
  }
  return match;
};

export const optionalString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
};
