/**
 * Consistent HTTP JSON response helpers for API Gateway HTTP API (v2).
 */

const DEFAULT_ORIGIN = process.env.FRONTEND_ORIGIN || '*';

export function buildCorsHeaders(origin = DEFAULT_ORIGIN) {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  };
}

export function jsonResponse(statusCode, body, origin = DEFAULT_ORIGIN) {
  return {
    statusCode,
    headers: buildCorsHeaders(origin),
    body: JSON.stringify(body),
  };
}

export function ok(data, origin) {
  return jsonResponse(200, { success: true, data }, origin);
}

export function created(data, origin) {
  return jsonResponse(201, { success: true, data }, origin);
}

export function badRequest(message, details = undefined, origin) {
  const payload = { success: false, error: message };
  if (details !== undefined) {
    payload.details = details;
  }
  return jsonResponse(400, payload, origin);
}

export function notFound(message = 'Resource not found', origin) {
  return jsonResponse(404, { success: false, error: message }, origin);
}

export function methodNotAllowed(method, origin) {
  return jsonResponse(405, { success: false, error: `Method ${method} not allowed` }, origin);
}

export function notImplemented(message, details = undefined, origin) {
  const payload = { success: false, error: message };
  if (details !== undefined) {
    payload.details = details;
  }
  return jsonResponse(501, payload, origin);
}

export function serverError(message = 'Internal server error', origin) {
  return jsonResponse(500, { success: false, error: message }, origin);
}
