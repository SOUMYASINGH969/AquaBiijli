/**
 * DynamoDB AWS SDK v3 DocumentClient wrapper and data-access helpers.
 * Supports dependency injection of a custom DocumentClient for unit testing.
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';

const PROFILES_TABLE = process.env.HOUSEHOLD_PROFILES_TABLE || 'HouseholdProfiles';
const SAVINGS_TABLE = process.env.SAVINGS_LOGS_TABLE || 'SavingsLogs';

let defaultDocClient = null;

export function getDocClient() {
  if (!defaultDocClient) {
    const client = new DynamoDBClient({});
    defaultDocClient = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }
  return defaultDocClient;
}

export async function getHouseholdProfile(householdId, docClient = getDocClient()) {
  const result = await docClient.send(
    new GetCommand({
      TableName: PROFILES_TABLE,
      Key: { householdId },
    }),
  );
  return result.Item || null;
}

export async function listHouseholdProfiles(docClient = getDocClient()) {
  const items = [];
  let ExclusiveStartKey = undefined;

  do {
    const result = await docClient.send(
      new ScanCommand({
        TableName: PROFILES_TABLE,
        ExclusiveStartKey,
      }),
    );
    if (Array.isArray(result.Items)) {
      items.push(...result.Items);
    }
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  return items;
}

export async function upsertHouseholdProfile(householdId, attributes, docClient = getDocClient()) {
  const existing = await getHouseholdProfile(householdId, docClient);
  const now = new Date().toISOString();

  const item = {
    ...(existing || {}),
    ...attributes,
    householdId,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await docClient.send(
    new PutCommand({
      TableName: PROFILES_TABLE,
      Item: item,
    }),
  );

  return { item, isNew: !existing };
}

export async function saveSavingsLog(logEntry, docClient = getDocClient()) {
  const item = {
    ...logEntry,
    logTimestamp: logEntry.logTimestamp || new Date().toISOString(),
  };

  await docClient.send(
    new PutCommand({
      TableName: SAVINGS_TABLE,
      Item: item,
    }),
  );

  return item;
}

export async function getSavingsHistory(householdId, { limit = 50, ascending = true } = {}, docClient = getDocClient()) {
  const result = await docClient.send(
    new QueryCommand({
      TableName: SAVINGS_TABLE,
      KeyConditionExpression: 'householdId = :hid',
      ExpressionAttributeValues: {
        ':hid': householdId,
      },
      ScanIndexForward: ascending,
      Limit: limit,
    }),
  );
  return result.Items || [];
}

/**
 * Atomically claim a notification slot in DynamoDB (SavingsLogs table)
 * to prevent duplicate notifications across Lambda executions and retries.
 * Returns true if claimed (not sent before), false if already sent.
 */
export async function claimNotificationSlot(
  householdId,
  scheduleType,
  dateKey,
  docClient = getDocClient(),
) {
  const lockKey = `NOTIFICATION#${scheduleType}#${dateKey}`;
  try {
    await docClient.send(
      new PutCommand({
        TableName: SAVINGS_TABLE,
        Item: {
          householdId,
          logTimestamp: lockKey,
          type: 'notification_lock',
          scheduleType,
          dateKey,
          createdAt: new Date().toISOString(),
        },
        ConditionExpression: 'attribute_not_exists(logTimestamp)',
      }),
    );
    return true;
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      return false;
    }
    throw err;
  }
}

/**
 * Release a claimed notification slot when delivery fails so legitimate retries can proceed.
 */
export async function releaseNotificationSlot(
  householdId,
  scheduleType,
  dateKey,
  docClient = getDocClient(),
) {
  const lockKey = `NOTIFICATION#${scheduleType}#${dateKey}`;
  await docClient.send(
    new DeleteCommand({
      TableName: SAVINGS_TABLE,
      Key: {
        householdId,
        logTimestamp: lockKey,
      },
    }),
  );
}
