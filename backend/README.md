# SolarGeyser Backend (AWS SAM + Node.js 24.x)

Backend infrastructure for **SolarGeyser** (Winter Hacks 2026), providing DynamoDB persistence, Node.js 24.x Lambda handlers, API Gateway HTTP API, and scheduled SNS notifications.

## Architecture

- **AWS SAM (`template.yaml`)**: Defines DynamoDB tables, Lambda functions, least-privilege IAM policies, API Gateway HTTP API, SNS topic, and EventBridge Scheduler rules.
- **DynamoDB Tables**:
  - `HouseholdProfiles` (Partition Key: `householdId`, `PAY_PER_REQUEST`, PITR enabled)
  - `SavingsLogs` (Partition Key: `householdId`, Sort Key: `logTimestamp`, `PAY_PER_REQUEST`, PITR enabled)
- **API Routes**:
  - `GET /profile/{householdId}` — Retrieve household profile
  - `PUT /profile/{householdId}` — Create or update household profile
  - `GET /forecast/{householdId}` — Retrieve household solar/thermal forecast (connects to Member 3 Open-Meteo + thermal forecast engine)
  - `POST /simulate` — Run thermal simulation and persist genuine results to `SavingsLogs`
- **Automated Notifications (`NotificationFunction`)**:
  - **Evening Schedule**: Daily at **9:00 PM `Asia/Kolkata`** (`cron(0 21 * * ? *)`)
  - **Morning Schedule**: Daily at **6:00 AM `Asia/Kolkata`** (`cron(0 6 * * ? *)`)
  - **SNS Topic**: `solargeyser-alerts-${Environment}` (`SolarGeyserAlertsTopicArn`)

## Environment Variables

| Variable | Description |
| --- | --- |
| `ENVIRONMENT` | Deployment environment (`dev`, `staging`, `prod`) |
| `HOUSEHOLD_PROFILES_TABLE` | DynamoDB `HouseholdProfiles` table name |
| `SAVINGS_LOGS_TABLE` | DynamoDB `SavingsLogs` table name |
| `FRONTEND_ORIGIN` | Allowed CORS origin |
| `SES_SENDER_EMAIL` | Verified AWS SES sender email address for individual household emails |

## Household Notification Preferences

Configure `notificationPreferences` on a household profile via `PUT /profile/{householdId}`:

```json
{
  "notificationPreferences": {
    "enabled": true,
    "evening": true,
    "morning": true,
    "email": "user@example.com",
    "sms": false,
    "phoneNumber": "+919876543210"
  }
}
```

- Set `enabled: false` to disable all notifications for the household.
- Set `evening: false` or `morning: false` to disable individual schedules.
- **AWS SES Email Delivery**: Individual emails are sent directly to `notificationPreferences.email` via AWS SES (never broadcast through a shared SNS topic). `SES_SENDER_EMAIL` must be verified in AWS SES. If your AWS account is in the **SES Sandbox**, recipient email addresses must also be verified in SES until production access is granted.
- **AWS SNS SMS Delivery**: Direct SMS messages are sent to `notificationPreferences.phoneNumber` (E.164 format) and may incur AWS charges.

## Local Setup & Testing

```bash
cd backend
npm install
npm test
```

## AWS SAM Deployment & Updates

Requires AWS CLI and AWS SAM CLI configured with valid credentials (`ap-south-1`, stack `solargeyser-backend`):

```bash
cd backend
sam build
sam deploy
```

## Team Integration Points

1. **Forecast Engine (`functions/forecast/index.js` & `functions/notifications/index.js`)**: Pass `forecastProvider(profile, queryParams)` to `createForecastHandler({ forecastProvider })` and `createNotificationHandler({ forecastProvider })` once Member 3's Open-Meteo client and thermal forecast calculator are ready. Until connected, forecast endpoints return `501` and notifications skip sending fabricated recommendations.
2. **Thermal Simulation Engine (`functions/simulate/index.js`)**: Pass `thermalEngine(input, profile)` to `createSimulateHandler({ thermalEngine })` once the thermal calculation engine is ready.
