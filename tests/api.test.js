import test from 'node:test';
import assert from 'node:assert/strict';
import { createForecastHandler } from '../backend/functions/forecast/index.js';
import { createSimulateHandler } from '../backend/functions/simulate/index.js';

test('Forecast handler returns 404 when household profile is missing', async () => {
  const handler = createForecastHandler({
    getHouseholdProfile: async () => null,
  });

  const res = await handler({
    requestContext: { http: { method: 'GET' } },
    pathParameters: { householdId: 'hh-unknown' },
  });

  assert.equal(res.statusCode, 404);
});

test('Forecast handler returns 501 when forecastProvider is not connected', async () => {
  const handler = createForecastHandler({
    getHouseholdProfile: async (id) => ({ householdId: id, city: 'Delhi' }),
  });

  const res = await handler({
    requestContext: { http: { method: 'GET' } },
    pathParameters: { householdId: 'hh-202' },
  });

  assert.equal(res.statusCode, 501);
  const body = JSON.parse(res.body);
  assert.equal(body.success, false);
  assert.match(body.error, /not yet connected/i);
});

test('Forecast handler returns 200 when forecastProvider is connected', async () => {
  const handler = createForecastHandler({
    getHouseholdProfile: async (id) => ({ householdId: id, city: 'Delhi' }),
    forecastProvider: async (profile) => ({
      householdId: profile.householdId,
      generatedAt: '2026-01-01T06:00:00.000Z',
      forecastDays: [{ date: '2026-01-01', solarContributionPercent: 72 }],
    }),
  });

  const res = await handler({
    requestContext: { http: { method: 'GET' } },
    pathParameters: { householdId: 'hh-202' },
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.success, true);
  assert.equal(body.data.forecastDays[0].solarContributionPercent, 72);
});

test('Simulate handler validates payload and returns 400 on invalid input', async () => {
  const handler = createSimulateHandler();

  const res = await handler({
    requestContext: { http: { method: 'POST' } },
    body: JSON.stringify({ householdId: 'hh-1', targetTempC: 20, inletWaterTempC: 25 }),
  });

  assert.equal(res.statusCode, 400);
  const body = JSON.parse(res.body);
  assert.equal(body.success, false);
  assert.ok(Array.isArray(body.details));
});

test('Simulate handler returns 501 when thermalEngine is not connected', async () => {
  const handler = createSimulateHandler();

  const res = await handler({
    requestContext: { http: { method: 'POST' } },
    body: JSON.stringify({
      householdId: 'hh-1',
      targetTempC: 55,
      inletWaterTempC: 22,
      waterVolumeLitres: 100,
      geyserPowerKW: 2.0,
    }),
  });

  assert.equal(res.statusCode, 501);
});

test('Simulate handler persists SavingsLog and returns 200 when thermalEngine is connected', async () => {
  let persisted = null;
  const handler = createSimulateHandler({
    getHouseholdProfile: async (id) => ({ householdId: id }),
    thermalEngine: async () => ({
      geyserRuntimeMinutes: 18,
      energySavedKWh: 1.85,
      moneySavedINR: 15.72,
      solarContributionPercent: 65,
      forecastConfidence: 0.9,
      estimatedEnergyKWh: 2.85,
      metadata: { source: 'test-engine' },
    }),
    saveSavingsLog: async (entry) => {
      persisted = entry;
      return entry;
    },
  });

  const res = await handler({
    requestContext: { http: { method: 'POST' } },
    body: JSON.stringify({
      householdId: 'hh-1',
      targetTempC: 55,
      inletWaterTempC: 22,
      waterVolumeLitres: 100,
      geyserPowerKW: 2.0,
    }),
  });

  assert.equal(res.statusCode, 200);
  assert.ok(persisted);
  assert.equal(persisted.householdId, 'hh-1');
  assert.equal(persisted.energySavedKWh, 1.85);
});
