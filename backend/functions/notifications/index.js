import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import {
  claimNotificationSlot,
  listHouseholdProfiles,
  releaseNotificationSlot,
} from '../../shared/dynamodb.js';
import { validateHouseholdId } from '../../shared/validation.js';

let defaultSesClient = null;
let defaultSnsClient = null;

function getSesClient() {
  if (!defaultSesClient) {
    defaultSesClient = new SESClient({});
  }
  return defaultSesClient;
}

function getSnsClient() {
  if (!defaultSnsClient) {
    defaultSnsClient = new SNSClient({});
  }
  return defaultSnsClient;
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhoneNumber(phone) {
  return typeof phone === 'string' && /^\+[1-9]\d{6,14}$/.test(phone.trim());
}

/**
 * Compute YYYY-MM-DD in the household's timezone (defaults to Asia/Kolkata)
 * for duplicate notification protection.
 */
export function getDateKeyInTimezone(timezone = 'Asia/Kolkata', now = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  }
}

export function isScheduleEnabledForHousehold(preferences, scheduleType) {
  if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
    return false;
  }
  if (preferences.enabled === false) {
    return false;
  }
  if (scheduleType === 'evening' && preferences.evening === false) {
    return false;
  }
  if (scheduleType === 'morning' && preferences.morning === false) {
    return false;
  }
  const hasEmail = isValidEmail(preferences.email);
  const hasSms = Boolean(preferences.sms && isValidPhoneNumber(preferences.phoneNumber));
  return hasEmail || hasSms;
}

export function formatNotificationMessage(profile, forecast, scheduleType) {
  const city = profile.city || 'your area';
  const summary = forecast?.summary || {};
  const solarPercent = summary.solarContributionPercent ?? forecast?.solarContributionPercent;
  const backupNeeded = summary.backupRecommended ?? forecast?.backupRecommended;

  if (scheduleType === 'evening') {
    const subject = `SolarGeyser Evening Forecast (${profile.householdId})`;
    const solarText = solarPercent !== undefined ? `${solarPercent}% expected solar contribution` : 'solar forecast available';
    const backupText = backupNeeded === true
      ? 'Electric backup heating is recommended.'
      : backupNeeded === false
        ? 'No electric backup heating expected.'
        : 'Check app for backup heating guidance.';
    return {
      subject,
      message: `SolarGeyser Evening Update for ${city}: Tomorrow's outlook shows ${solarText}. ${backupText}`,
    };
  }

  const subject = `SolarGeyser Morning Status (${profile.householdId})`;
  const solarText = solarPercent !== undefined ? `${solarPercent}% solar heating contribution` : 'morning solar status available';
  const backupText = backupNeeded === true
    ? 'Electric backup may be needed.'
    : backupNeeded === false
      ? 'Solar heating should meet demand without electric backup.'
      : 'Check app for backup status.';
  return {
    subject,
    message: `SolarGeyser Morning Update for ${city}: Today's status shows ${solarText}. ${backupText}`,
  };
}

/**
 * Create the scheduled Notification Lambda handler with dependency injection for testing.
 */
export function createNotificationHandler(deps = {}) {
  const fetchProfiles = deps.listHouseholdProfiles || listHouseholdProfiles;
  const claimSlot = deps.claimNotificationSlot || claimNotificationSlot;
  const releaseSlot = deps.releaseNotificationSlot || releaseNotificationSlot;
  const forecastProvider = deps.forecastProvider || null;
  const sesClient = deps.sesClient || getSesClient();
  const snsClient = deps.snsClient || getSnsClient();
  const senderEmail = deps.senderEmail ?? process.env.SES_SENDER_EMAIL;
  const nowFn = deps.now || (() => new Date());

  return async function handler(event = {}) {
    const scheduleType = event.scheduleType || event.detail?.scheduleType || 'evening';
    const summary = {
      scheduleType,
      processed: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
      errors: [],
    };

    if (scheduleType !== 'evening' && scheduleType !== 'morning') {
      console.error(`Invalid scheduleType: ${scheduleType}`);
      return { ...summary, failed: 1, errors: [`Invalid scheduleType: ${scheduleType}`] };
    }

    let profiles;
    try {
      profiles = await fetchProfiles();
    } catch (err) {
      console.error('Failed to load household profiles:', err);
      return { ...summary, failed: 1, errors: ['Failed to load household profiles'] };
    }

    if (!Array.isArray(profiles) || profiles.length === 0) {
      console.info('No household profiles found.');
      return summary;
    }

    for (const profile of profiles) {
      summary.processed += 1;

      const idError = validateHouseholdId(profile?.householdId);
      if (idError) {
        summary.skipped += 1;
        console.warn('Skipping invalid household profile:', idError);
        continue;
      }

      if (!isScheduleEnabledForHousehold(profile.notificationPreferences, scheduleType)) {
        summary.skipped += 1;
        continue;
      }

      const dateKey = getDateKeyInTimezone(profile.timezone, nowFn());

      if (typeof forecastProvider !== 'function') {
        summary.failed += 1;
        const msg = `Forecast engine not connected (501) for ${profile.householdId}; skipping notification to avoid fabricated data.`;
        console.warn(msg);
        summary.errors.push(msg);
        continue;
      }

      let forecast;
      try {
        forecast = await forecastProvider(profile, { scheduleType });
        if (!forecast || forecast.statusCode === 501) {
          summary.failed += 1;
          const msg = `Forecast unavailable (501) for ${profile.householdId}; skipping notification.`;
          console.warn(msg);
          summary.errors.push(msg);
          continue;
        }
      } catch (err) {
        summary.failed += 1;
        const msg = `Forecast error for ${profile.householdId}: ${err.message}`;
        console.error(msg);
        summary.errors.push(msg);
        continue;
      }

      let claimed = false;
      try {
        claimed = await claimSlot(profile.householdId, scheduleType, dateKey);
      } catch (err) {
        summary.failed += 1;
        const msg = `Failed to check notification lock for ${profile.householdId}: ${err.message}`;
        console.error(msg);
        summary.errors.push(msg);
        continue;
      }

      if (!claimed) {
        summary.skipped += 1;
        console.info(`Duplicate notification prevented for ${profile.householdId}:${scheduleType}:${dateKey}`);
        continue;
      }

      const { subject, message } = formatNotificationMessage(profile, forecast, scheduleType);
      const prefs = profile.notificationPreferences;
      let deliveredAny = false;

      if (isValidEmail(prefs.email) && isValidEmail(senderEmail)) {
        try {
          await sesClient.send(
            new SendEmailCommand({
              Source: senderEmail.trim(),
              Destination: {
                ToAddresses: [prefs.email.trim()],
              },
              Message: {
                Subject: { Data: subject, Charset: 'UTF-8' },
                Body: {
                  Text: { Data: message, Charset: 'UTF-8' },
                },
              },
            }),
          );
          deliveredAny = true;
        } catch (err) {
          summary.failed += 1;
          const msg = `SES email failed for ${profile.householdId}: ${err.message}`;
          console.error(msg);
          summary.errors.push(msg);
        }
      }

      if (prefs.sms && isValidPhoneNumber(prefs.phoneNumber)) {
        try {
          await snsClient.send(
            new PublishCommand({
              PhoneNumber: prefs.phoneNumber.trim(),
              Message: message,
            }),
          );
          deliveredAny = true;
        } catch (err) {
          summary.failed += 1;
          const msg = `SNS SMS publish failed for ${profile.householdId}: ${err.message}`;
          console.error(msg);
          summary.errors.push(msg);
        }
      }

      if (deliveredAny) {
        summary.sent += 1;
      } else {
        try {
          await releaseSlot(profile.householdId, scheduleType, dateKey);
        } catch (releaseErr) {
          console.error(`Failed to release notification lock for ${profile.householdId}:`, releaseErr);
        }
      }
    }

    console.info('Notification run summary:', JSON.stringify(summary));
    return summary;
  };
}

export const handler = createNotificationHandler();
