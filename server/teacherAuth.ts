import crypto from 'crypto';

interface ClaimedPasscodeRecord {
  salt: Buffer;
  hash: Buffer;
}

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const SERVER_HMAC_KEY = crypto.randomBytes(32);

let claimedPasscode: ClaimedPasscodeRecord | null = null;

function getEnvPasscode(): string | null {
  const raw = process.env.TEACHER_PASSCODE?.trim();
  return raw && raw.length >= 4 ? raw : null;
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function signTeacherToken(): { token: string; expiresAt: number } {
  const now = Date.now();
  const expiresAt = now + TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ role: 'teacher', iat: now, exp: expiresAt }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SERVER_HMAC_KEY)
    .update(payload, 'utf8')
    .digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAt,
  };
}

export function getTeacherGateStatus(): { configured: boolean; envManaged: boolean } {
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    return { configured: true, envManaged: true };
  }
  return {
    configured: claimedPasscode !== null,
    envManaged: false,
  };
}

export function setupTeacherPasscode(
  rawPasscode: unknown
): { ok: true; token: string; expiresAt: number } | { ok: false; error: string; status: number } {
  const status = getTeacherGateStatus();
  if (status.envManaged) {
    return {
      ok: false,
      status: 409,
      error: 'Teacher passcode is already managed by server configuration.',
    };
  }
  if (status.configured) {
    return {
      ok: false,
      status: 409,
      error: 'A teacher passcode has already been set. Please enter it to unlock.',
    };
  }
  if (typeof rawPasscode !== 'string') {
    return {
      ok: false,
      status: 400,
      error: 'Please enter a teacher passcode.',
    };
  }
  const trimmed = rawPasscode.trim();
  if (trimmed.length < 4 || trimmed.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'Teacher passcode must be between 4 and 128 characters.',
    };
  }

  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(trimmed, salt, 64);
  claimedPasscode = { salt, hash };

  const signed = signTeacherToken();
  return {
    ok: true,
    token: signed.token,
    expiresAt: signed.expiresAt,
  };
}

export function unlockTeacherWithPasscode(
  rawPasscode: unknown
): { ok: true; token: string; expiresAt: number } | { ok: false; error: string; status: number } {
  if (typeof rawPasscode !== 'string' || !rawPasscode.trim()) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter the teacher passcode.',
    };
  }
  const trimmed = rawPasscode.trim();
  const envPasscode = getEnvPasscode();

  if (envPasscode) {
    const expectedDigest = sha256Buffer(envPasscode);
    const actualDigest = sha256Buffer(trimmed);
    if (!crypto.timingSafeEqual(expectedDigest, actualDigest)) {
      return {
        ok: false,
        status: 401,
        error: 'Incorrect teacher passcode.',
      };
    }
    const signed = signTeacherToken();
    return {
      ok: true,
      token: signed.token,
      expiresAt: signed.expiresAt,
    };
  }

  if (!claimedPasscode) {
    return {
      ok: false,
      status: 409,
      error: 'No teacher passcode has been configured yet. Create one first.',
    };
  }

  const candidateHash = crypto.scryptSync(trimmed, claimedPasscode.salt, 64);
  if (!crypto.timingSafeEqual(candidateHash, claimedPasscode.hash)) {
    return {
      ok: false,
      status: 401,
      error: 'Incorrect teacher passcode.',
    };
  }

  const signed = signTeacherToken();
  return {
    ok: true,
    token: signed.token,
    expiresAt: signed.expiresAt,
  };
}

export function verifyTeacherToken(token: unknown): boolean {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', SERVER_HMAC_KEY)
    .update(payloadB64, 'utf8')
    .digest();

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return false;
  }

  if (providedSig.length !== expectedSig.length) return false;
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: unknown;
      exp?: unknown;
    };
    return (
      decoded.role === 'teacher' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}
