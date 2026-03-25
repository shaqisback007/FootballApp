const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

let signingKeyPromise: Promise<CryptoKey> | null = null;

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function getTokenSecret() {
  const secret = Deno.env.get("AUTH_TOKEN_SECRET");
  if (!secret) {
    throw new Error("AUTH_TOKEN_SECRET is required");
  }
  return secret;
}

async function getSigningKey() {
  if (!signingKeyPromise) {
    signingKeyPromise = crypto.subtle.importKey(
      "raw",
      encoder.encode(getTokenSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
  }
  return signingKeyPromise;
}

async function signSegment(payloadSegment: string) {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await getSigningKey(),
    encoder.encode(payloadSegment),
  );
  return toBase64Url(new Uint8Array(signature));
}

export async function createAuthToken(
  payload: Record<string, unknown>,
  { ttlSeconds = TOKEN_TTL_SECONDS } = {},
) {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const payloadSegment = toBase64Url(encoder.encode(JSON.stringify(fullPayload)));
  const signatureSegment = await signSegment(payloadSegment);
  return `${payloadSegment}.${signatureSegment}`;
}

export async function decodeAuthToken(token: string | null) {
  if (!token) return null;

  const [payloadSegment, signatureSegment, extra] = token.split(".");
  if (!payloadSegment || !signatureSegment || extra) return null;

  const verified = await crypto.subtle.verify(
    "HMAC",
    await getSigningKey(),
    fromBase64Url(signatureSegment),
    encoder.encode(payloadSegment),
  );

  if (!verified) return null;

  try {
    const payload = JSON.parse(decoder.decode(fromBase64Url(payloadSegment)));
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
