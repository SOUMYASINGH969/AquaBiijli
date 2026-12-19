import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfileHandler } from '../backend/functions/profile/index.js';
import { validateHouseholdId, validateProfilePayload } from '../backend/shared/validation.js';

test('validateHouseholdId accepts valid IDs and rejects invalid ones', () => {
  assert.equal(validateHouseholdId('hh-101_a'), null);
  assert.ok(validateHouseholdId(''));
  assert.ok(validateHouseholdId('invalid id with spaces'));
});

test('validateProfilePayload validates numeric ranges and temperature order', () => {
  const valid = validateProfilePayload({
    city: 'Pune',
    latitude: 18.5204,
    longitude: 73.8567,
    timezone: 'Asia/Kolkata',
    tankCapacityLitres: 200,
    solarCollectorArea: 3.2,
    insulationLevel: 'high',
    geyserPowerKW: 2.0,
    targetTempC: 55,
    inletWaterTempC: 22,
    occupants: 4,
    dailyHotWaterDemandLitres: 160,
    electricityTariffINR: 8.5,
    notificationPreferences: { email: true },
  });

  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized.city, 'Pune');

  const invalidTemp = validateProfilePayload({
    targetTempC: 25,
    inletWaterTempC: 30,
  });
  assert.equal(invalidTemp.valid, false);
  assert.match(invalidTemp.errors[0], /targetTempC must be greater than inletWaterTempC/);
});

test('Profile handler GET returns 404 when profile does not exist', async () => {
  const handler = createProfileHandler({
    getHouseholdProfile: async () => null,
  });

  const res = await handler({
    requestContext: { http: { method: 'GET' } },
    pathParameters: { householdId: 'hh-missing' },
  });

  assert.equal(res.statusCode, 404);
  const body = JSON.parse(res.body);
  assert.equal(body.success, false);
});

test('Profile handler PUT creates and returns 201 for new profile', async () => {
  const handler = createProfileHandler({
    upsertHouseholdProfile: async (householdId, attrs) => ({
      isNew: true,
      item: { householdId, ...attrs, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
    }),
  });

  const res = await handler({
    requestContext: { http: { method: 'PUT' } },
    pathParameters: { householdId: 'hh-101' },
    body: JSON.stringify({ city: 'Bengaluru', tankCapacityLitres: 150 }),
  });

  assert.equal(res.statusCode, 201);
  const body = JSON.parse(res.body);
  assert.equal(body.success, true);
  assert.equal(body.data.householdId, 'hh-101');
  assert.equal(body.data.city, 'Bengaluru');
});

test('Profile handler GET returns 200 for existing profile', async () => {
  const handler = createProfileHandler({
    getHouseholdProfile: async (id) => ({
      householdId: id,
      city: 'Mumbai',
      tankCapacityLitres: 200,
    }),
  });

  const res = await handler({
    requestContext: { http: { method: 'GET' } },
    pathParameters: { householdId: 'solargeyser-test-01' },
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.success, true);
  assert.equal(body.data.householdId, 'solargeyser-test-01');
  assert.equal(body.data.city, 'Mumbai');
});

test('Profile handler PUT updates existing profile and returns 200', async () => {
  const handler = createProfileHandler({
    upsertHouseholdProfile: async (householdId, attrs) => ({
      isNew: false,
      item: { householdId, ...attrs, updatedAt: '2026-01-02T00:00:00.000Z' },
    }),
  });

  const res = await handler({
    requestContext: { http: { method: 'PUT' } },
    pathParameters: { householdId: 'solargeyser-test-01' },
    body: JSON.stringify({ targetTempC: 60 }),
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.success, true);
  assert.equal(body.data.targetTempC, 60);
});

test('Profile handler PUT returns 400 on invalid JSON or invalid input', async () => {
  const handler = createProfileHandler();

  const badJsonRes = await handler({
    requestContext: { http: { method: 'PUT' } },
    pathParameters: { householdId: 'solargeyser-test-01' },
    body: '{bad-json',
  });
  assert.equal(badJsonRes.statusCode, 400);

  const badFieldRes = await handler({
    requestContext: { http: { method: 'PUT' } },
    pathParameters: { householdId: 'solargeyser-test-01' },
    body: JSON.stringify({ tankCapacityLitres: -10 }),
  });
  assert.equal(badFieldRes.statusCode, 400);
});
