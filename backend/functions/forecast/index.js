import { getHouseholdProfile } from '../../shared/dynamodb.js';
import {
  badRequest,
  methodNotAllowed,
  notFound,
  notImplemented,
  ok,
  serverError,
} from '../../shared/responses.js';
import { validateHouseholdId } from '../../shared/validation.js';

/**
 * Create a Forecast Lambda handler.
 *
 * Integration contract for Member 3 / Open-Meteo + Thermal Forecast module:
 *   forecastProvider(profile, queryParams) => Promise<{
 *     householdId: string,
 *     generatedAt: string,
 *     forecastDays: Array<object>,
 *     summary: object
 *   }>
 */
export function createForecastHandler(deps = {}) {
  const getProfile = deps.getHouseholdProfile || getHouseholdProfile;
  const forecastProvider = deps.forecastProvider || null;

  return async function handler(event) {
    try {
      const method = event?.requestContext?.http?.method || event?.httpMethod || 'GET';
      const householdId = event?.pathParameters?.householdId;

      if (method === 'OPTIONS') {
        return ok({ message: 'CORS preflight OK' });
      }

      if (method !== 'GET') {
        return methodNotAllowed(method);
      }

      const idError = validateHouseholdId(householdId);
      if (idError) {
        return badRequest(idError);
      }

      const profile = await getProfile(householdId.trim());
      if (!profile) {
        return notFound(`Household profile '${householdId}' not found`);
      }

      if (typeof forecastProvider !== 'function') {
        return notImplemented(
          'Forecast calculation engine is not yet connected',
          {
            householdId: profile.householdId,
            integrationPoint: 'forecastProvider(profile, queryParams)',
            requiredModules: ['Open-Meteo weather client', 'Thermal solar forecast calculator'],
          },
        );
      }

      const forecast = await forecastProvider(profile, event?.queryStringParameters || {});
      return ok(forecast);
    } catch (err) {
      console.error('Forecast handler error:', err);
      return serverError('Failed to process forecast request');
    }
  };
}

export const handler = createForecastHandler();
