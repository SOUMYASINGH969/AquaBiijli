/**
 * Input validation helpers for SolarGeyser Lambda handlers.
 */

export const PROFILE_ALLOWED_FIELDS = [
  'city',
  'latitude',
  'longitude',
  'timezone',
  'tankCapacityLitres',
  'solarCollectorArea',
  'insulationLevel',
  'geyserPowerKW',
  'targetTempC',
  'inletWaterTempC',
  'occupants',
  'dailyHotWaterDemandLitres',
  'electricityTariffINR',
  'notificationPreferences',
];

const NUMERIC_RANGES = {
  latitude: { min: -90, max: 90 },
  longitude: { min: -180, max: 180 },
  tankCapacityLitres: { min: 10, max: 5000 },
  solarCollectorArea: { min: 0.1, max: 100 },
  geyserPowerKW: { min: 0.1, max: 50 },
  targetTempC: { min: 25, max: 95 },
  inletWaterTempC: { min: 0, max: 60 },
  occupants: { min: 1, max: 50 },
  dailyHotWaterDemandLitres: { min: 1, max: 10000 },
  electricityTariffINR: { min: 0, max: 100 },
};

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateHouseholdId(householdId) {
  if (!isNonEmptyString(householdId)) {
    return 'householdId is required and must be a non-empty string';
  }
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(householdId.trim())) {
    return 'householdId must be 1-64 characters of letters, numbers, underscores, or hyphens';
  }
  return null;
}

export function parseJsonBody(event) {
  if (!event || event.body === undefined || event.body === null || event.body === '') {
    return { error: 'Request body is required' };
  }
  if (typeof event.body === 'object') {
    return { data: event.body };
  }
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: 'Request body must be a JSON object' };
    }
    return { data: parsed };
  } catch {
    return { error: 'Invalid JSON in request body' };
  }
}

export function validateProfilePayload(payload) {
  const errors = [];
  const sanitized = {};

  for (const field of PROFILE_ALLOWED_FIELDS) {
    if (payload[field] === undefined) continue;
    const value = payload[field];

    if (field in NUMERIC_RANGES) {
      if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
        errors.push(`${field} must be a finite number`);
        continue;
      }
      const { min, max } = NUMERIC_RANGES[field];
      if (value < min || value > max) {
        errors.push(`${field} must be between ${min} and ${max}`);
        continue;
      }
      sanitized[field] = value;
    } else if (field === 'notificationPreferences') {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        errors.push('notificationPreferences must be an object');
        continue;
      }
      sanitized[field] = value;
    } else {
      if (!isNonEmptyString(value)) {
        errors.push(`${field} must be a non-empty string`);
        continue;
      }
      sanitized[field] = value.trim();
    }
  }

  if (
    sanitized.targetTempC !== undefined &&
    sanitized.inletWaterTempC !== undefined &&
    sanitized.targetTempC <= sanitized.inletWaterTempC
  ) {
    errors.push('targetTempC must be greater than inletWaterTempC');
  }

  if (Object.keys(sanitized).length === 0 && errors.length === 0) {
    errors.push('At least one valid profile attribute must be provided');
  }

  return { valid: errors.length === 0, errors, sanitized };
}

export function validateSimulatePayload(payload) {
  const errors = [];

  const idError = validateHouseholdId(payload.householdId);
  if (idError) errors.push(idError);

  const requiredNumbers = ['targetTempC', 'inletWaterTempC', 'waterVolumeLitres', 'geyserPowerKW'];
  for (const field of requiredNumbers) {
    const val = payload[field];
    if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) {
      errors.push(`${field} is required and must be a finite number`);
    }
  }

  if (
    typeof payload.targetTempC === 'number' &&
    typeof payload.inletWaterTempC === 'number' &&
    payload.targetTempC <= payload.inletWaterTempC
  ) {
    errors.push('targetTempC must be greater than inletWaterTempC');
  }

  if (typeof payload.waterVolumeLitres === 'number' && payload.waterVolumeLitres <= 0) {
    errors.push('waterVolumeLitres must be greater than 0');
  }

  if (typeof payload.geyserPowerKW === 'number' && payload.geyserPowerKW <= 0) {
    errors.push('geyserPowerKW must be greater than 0');
  }

  return { valid: errors.length === 0, errors };
}
