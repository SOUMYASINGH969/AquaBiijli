import { getHouseholdProfile, saveSavingsLog } from '../../shared/dynamodb.js';
import {
  badRequest,
  methodNotAllowed,
  notImplemented,
  ok,
  serverError,
} from '../../shared/responses.js';
import { parseJsonBody, validateSimulatePayload } from '../../shared/validation.js';

/**
 * Create a Simulate Lambda handler.
 *
 * Integration contract for Thermal Calculation Engine:
 *   thermalEngine(input, profile) => Promise<{
 *     geyserRuntimeMinutes: number,
 *     energySavedKWh: number,
 *     moneySavedINR: number,
 *     solarContributionPercent: number,
 *     forecastConfidence: number,
 *     estimatedEnergyKWh: number,
 *     metadata?: object
 *   }>
 */
export function createSimulateHandler(deps = {}) {
  const getProfile = deps.getHouseholdProfile || getHouseholdProfile;
  const persistLog = deps.saveSavingsLog || saveSavingsLog;
  const thermalEngine = deps.thermalEngine || null;

  return async function handler(event) {
    try {
      const method = event?.requestContext?.http?.method || event?.httpMethod || 'POST';

      if (method === 'OPTIONS') {
        return ok({ message: 'CORS preflight OK' });
      }

      if (method !== 'POST') {
        return methodNotAllowed(method);
      }

      const parsed = parseJsonBody(event);
      if (parsed.error) {
        return badRequest(parsed.error);
      }

      const validation = validateSimulatePayload(parsed.data);
      if (!validation.valid) {
        return badRequest('Invalid simulation payload', validation.errors);
      }

      if (typeof thermalEngine !== 'function') {
        return notImplemented(
          'Thermal calculation engine is not yet connected',
          {
            householdId: parsed.data.householdId.trim(),
            integrationPoint: 'thermalEngine(simulationInput, householdProfile)',
            note: 'No savings log was written because genuine calculation results are not available yet.',
          },
        );
      }

      const householdId = parsed.data.householdId.trim();
      const profile = await getProfile(householdId);
      const simulationResult = await thermalEngine(parsed.data, profile);

      const savedLog = await persistLog({
        householdId,
        logTimestamp: new Date().toISOString(),
        geyserRuntimeMinutes: simulationResult.geyserRuntimeMinutes,
        energySavedKWh: simulationResult.energySavedKWh,
        moneySavedINR: simulationResult.moneySavedINR,
        solarContributionPercent: simulationResult.solarContributionPercent,
        forecastConfidence: simulationResult.forecastConfidence,
        estimatedEnergyKWh: simulationResult.estimatedEnergyKWh,
        metadata: simulationResult.metadata || {},
      });

      return ok(savedLog);
    } catch (err) {
      console.error('Simulate handler error:', err);
      return serverError('Failed to process simulation request');
    }
  };
}

export const handler = createSimulateHandler();
