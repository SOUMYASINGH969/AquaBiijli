import { getHouseholdProfile, upsertHouseholdProfile } from '../../shared/dynamodb.js';
import {
  badRequest,
  created,
  methodNotAllowed,
  notFound,
  ok,
  serverError,
} from '../../shared/responses.js';
import {
  parseJsonBody,
  validateHouseholdId,
  validateProfilePayload,
} from '../../shared/validation.js';

/**
 * Create a Profile Lambda handler with optional dependency injection for testing.
 */
export function createProfileHandler(deps = {}) {
  const getProfile = deps.getHouseholdProfile || getHouseholdProfile;
  const upsertProfile = deps.upsertHouseholdProfile || upsertHouseholdProfile;

  return async function handler(event) {
    try {
      const method = event?.requestContext?.http?.method || event?.httpMethod || 'GET';
      const householdId = event?.pathParameters?.householdId;

      if (method === 'OPTIONS') {
        return ok({ message: 'CORS preflight OK' });
      }

      const idError = validateHouseholdId(householdId);
      if (idError) {
        return badRequest(idError);
      }

      if (method === 'GET') {
        const profile = await getProfile(householdId.trim());
        if (!profile) {
          return notFound(`Household profile '${householdId}' not found`);
        }
        return ok(profile);
      }

      if (method === 'PUT') {
        const parsed = parseJsonBody(event);
        if (parsed.error) {
          return badRequest(parsed.error);
        }

        const validation = validateProfilePayload(parsed.data);
        if (!validation.valid) {
          return badRequest('Invalid profile payload', validation.errors);
        }

        const { item, isNew } = await upsertProfile(householdId.trim(), validation.sanitized);
        return isNew ? created(item) : ok(item);
      }

      return methodNotAllowed(method);
    } catch (err) {
      console.error('Profile handler error:', err);
      return serverError('Failed to process household profile request');
    }
  };
}

export const handler = createProfileHandler();
