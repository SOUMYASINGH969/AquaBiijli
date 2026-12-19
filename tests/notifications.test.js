import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotificationHandler } from '../backend/functions/notifications/index.js';

const baseProfile = {
  householdId: 'solargeyser-test-01',
  city: 'Pune',
  timezone: 'Asia/Kolkata',
  notificationPreferences: {
    enabled: true,
    evening: true,
    morning: true,
    email: 'user@example.com',
    sms: true,
    phoneNumber: '+919876543210',
  },
};

const SENDER_EMAIL = 'noreply@solargeyser.example.com';

test('1 & 2. Household A email never receives Household B notification; SES sends to individual address', async () => {
  const sesCalls = [];
  const snsCalls = [];

  const householdA = {
    householdId: 'hh-A',
    city: 'Pune',
    timezone: 'Asia/Kolkata',
    notificationPreferences: { enabled: true, evening: true, email: 'alice@example.com', sms: false },
  };
  const householdB = {
    householdId: 'hh-B',
    city: 'Mumbai',
    timezone: 'Asia/Kolkata',
    notificationPreferences: { enabled: true, evening: true, email: 'bob@example.com', sms: false },
  };

  const handler = createNotificationHandler({
    listHouseholdProfiles: async () => [householdA, householdB],
    claimNotificationSlot: async () => true,
    forecastProvider: async (profile) => ({
      summary: { solarContributionPercent: profile.householdId === 'hh-A' ? 85 : 30, backupRecommended: profile.householdId === 'hh-B' },
    }),
    sesClient: { send: async (cmd) => { sesCalls.push(cmd.input); return { MessageId: 'ses-1' }; } },
    snsClient: { send: async (cmd) => { snsCalls.push(cmd.input); return { MessageId: 'sns-1' }; } },
    senderEmail: SENDER_EMAIL,
  });

  const result = await handler({ scheduleType: 'evening' });
  assert.equal(result.sent, 2);
  assert.equal(sesCalls.length, 2);
  assert.equal(snsCalls.length, 0);

  assert.deepEqual(sesCalls[0].Destination.ToAddresses, ['alice@example.com']);
  assert.match(sesCalls[0].Message.Body.Text.Data, /85%/);
  assert.doesNotMatch(sesCalls[0].Message.Body.Text.Data, /Mumbai/);

  assert.deepEqual(sesCalls[1].Destination.ToAddresses, ['bob@example.com']);
  assert.match(sesCalls[1].Message.Body.Text.Data, /30%/);
  assert.doesNotMatch(sesCalls[1].Message.Body.Text.Data, /Pune/);
});

test('3. SMS is sent to the correct phone number via SNS', async () => {
  const snsCalls = [];
  const handler = createNotificationHandler({
    listHouseholdProfiles: async () => [{
      householdId: 'hh-sms',
      city: 'Delhi',
      notificationPreferences: { enabled: true, morning: true, sms: true, phoneNumber: '+919876543210' },
    }],
    claimNotificationSlot: async () => true,
    forecastProvider: async () => ({ summary: { solarContributionPercent: 40, backupRecommended: true } }),
    snsClient: { send: async (cmd) => { snsCalls.push(cmd.input); return { MessageId: 'sns-1' }; } },
    senderEmail: SENDER_EMAIL,
  });

  const result = await handler({ scheduleType: 'morning' });
  assert.equal(result.sent, 1);
  assert.equal(snsCalls.length, 1);
  assert.equal(snsCalls[0].PhoneNumber, '+919876543210');
  assert.match(snsCalls[0].Message, /Electric backup may be needed/);
});

test('4. Disabled preferences prevent delivery', async () => {
  const sesCalls = [];
  const snsCalls = [];
  const handler = createNotificationHandler({
    listHouseholdProfiles: async () => [
      { ...baseProfile, householdId: 'hh-disabled', notificationPreferences: { enabled: false, email: 'a@b.com', sms: true, phoneNumber: '+919876543210' } },
      { ...baseProfile, householdId: 'hh-no-evening', notificationPreferences: { enabled: true, evening: false, morning: true, email: 'a@b.com' } },
    ],
    forecastProvider: async () => ({ summary: { solarContributionPercent: 70, backupRecommended: false } }),
    sesClient: { send: async (cmd) => sesCalls.push(cmd.input) },
    snsClient: { send: async (cmd) => snsCalls.push(cmd.input) },
    senderEmail: SENDER_EMAIL,
  });

  const result = await handler({ scheduleType: 'evening' });
  assert.equal(result.processed, 2);
  assert.equal(result.skipped, 2);
  assert.equal(result.sent, 0);
  assert.equal(sesCalls.length, 0);
  assert.equal(snsCalls.length, 0);
});

test('5. Failed delivery releases lock and can be retried safely; successful delivery prevents duplicates', async () => {
  const locks = new Set();
  let shouldFail = true;
  const sesCalls = [];

  const handler = createNotificationHandler({
    listHouseholdProfiles: async () => [{
      householdId: 'hh-retry',
      city: 'Pune',
      timezone: 'Asia/Kolkata',
      notificationPreferences: { enabled: true, evening: true, email: 'retry@example.com', sms: false },
    }],
    claimNotificationSlot: async (id, sched, dateKey) => {
      const k = `${id}:${sched}:${dateKey}`;
      if (locks.has(k)) return false;
      locks.add(k);
      return true;
    },
    releaseNotificationSlot: async (id, sched, dateKey) => {
      locks.delete(`${id}:${sched}:${dateKey}`);
    },
    forecastProvider: async () => ({ summary: { solarContributionPercent: 75, backupRecommended: false } }),
    sesClient: {
      send: async (cmd) => {
        if (shouldFail) throw new Error('SES transient error');
        sesCalls.push(cmd.input);
        return { MessageId: 'ses-ok' };
      },
    },
    senderEmail: SENDER_EMAIL,
    now: () => new Date('2026-12-19T15:30:00.000Z'),
  });

  const firstAttempt = await handler({ scheduleType: 'evening' });
  assert.equal(firstAttempt.sent, 0);
  assert.equal(firstAttempt.failed, 1);
  assert.equal(locks.size, 0);

  shouldFail = false;
  const retryAttempt = await handler({ scheduleType: 'evening' });
  assert.equal(retryAttempt.sent, 1);
  assert.equal(sesCalls.length, 1);
  assert.equal(locks.size, 1);

  const duplicateAttempt = await handler({ scheduleType: 'evening' });
  assert.equal(duplicateAttempt.sent, 0);
  assert.equal(duplicateAttempt.skipped, 1);
  assert.equal(sesCalls.length, 1);
});

test('6. Missing forecast data (501/null) never produces fabricated recommendations', async () => {
  const sesCalls = [];
  const snsCalls = [];
  const handler = createNotificationHandler({
    listHouseholdProfiles: async () => [baseProfile],
    forecastProvider: null,
    sesClient: { send: async (cmd) => sesCalls.push(cmd.input) },
    snsClient: { send: async (cmd) => snsCalls.push(cmd.input) },
    senderEmail: SENDER_EMAIL,
  });

  const result = await handler({ scheduleType: 'evening' });
  assert.equal(result.sent, 0);
  assert.equal(result.failed, 1);
  assert.equal(sesCalls.length, 0);
  assert.equal(snsCalls.length, 0);
});
