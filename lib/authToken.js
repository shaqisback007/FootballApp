const crypto = require("node:crypto");

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;

function getTokenSecret() {
  const secret = process.env.AUTH_TOKEN_SECRET;
  if (!secret) {
    throw new Error("AUTH_TOKEN_SECRET is required");
  }
  return secret;
}

function toBase64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input) {
  const normalized = String(input).replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, "base64");
}

function signSegment(payloadSegment) {
  return crypto
    .createHmac("sha256", getTokenSecret())
    .update(payloadSegment)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function createAuthToken(payload, { ttlSeconds = TOKEN_TTL_SECONDS } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const payloadSegment = toBase64Url(JSON.stringify(fullPayload));
  const signatureSegment = signSegment(payloadSegment);
  return `${payloadSegment}.${signatureSegment}`;
}

function decodeAuthToken(token) {
  if (!token || typeof token !== "string") return null;

  const [payloadSegment, signatureSegment, extra] = token.split(".");
  if (!payloadSegment || !signatureSegment || extra) return null;

  const expectedSignature = signSegment(payloadSegment);
  const provided = Buffer.from(signatureSegment);
  const expected = Buffer.from(expectedSignature);
  if (
    provided.length != expected.length ||
    !crypto.timingSafeEqual(provided, expected)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(fromBase64Url(payloadSegment).toString("utf8"));
    if (
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

module.exports = {
  createAuthToken,
  decodeAuthToken,
};
