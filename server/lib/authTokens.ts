import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";

const JWT_SECRET =
  process.env.JWT_SECRET ||
  process.env.SESSION_SECRET ||
  "mcqgyan-production-token-secret-2026-secure-key";

export interface TeacherTokenPayload {
  role: "teacher";
  id: string;
  email: string;
  username: string;
  fullName?: string;
  iat: number;
  exp: number;
}

export interface StudentTokenPayload {
  role: "student";
  userId: string;
  email?: string;
  iat: number;
  exp: number;
}

export interface AdminTokenPayload {
  role: "admin";
  email: string;
  iat: number;
  exp: number;
}

export type AuthTokenPayload =
  | TeacherTokenPayload
  | StudentTokenPayload
  | AdminTokenPayload;

/**
 * Encodes a JSON payload into a secure HMAC-SHA256 JWT string.
 */
export function signToken<T extends Record<string, any>>(
  payload: T,
  expiresInSeconds: number = 7 * 24 * 3600, // default 7 days
): string {
  const header = {
    alg: "HS256",
    typ: "JWT",
  };

  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString(
    "base64url",
  );
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString(
    "base64url",
  );

  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest("base64url");

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

/**
 * Verifies and decodes a signed JWT string. Returns null if invalid or expired.
 */
export function verifyToken<T = AuthTokenPayload>(
  token: string | null | undefined,
): T | null {
  if (!token || typeof token !== "string") {
    return null;
  }

  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    return null;
  }

  const [encodedHeader, encodedPayload, signature] = parts;

  try {
    const expectedSignature = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${encodedHeader}.${encodedPayload}`)
      .digest("base64url");

    const sigBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (sigBuffer.length !== expectedBuffer.length) {
      return null;
    }

    if (!crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      return null;
    }

    const payloadJson = Buffer.from(encodedPayload, "base64url").toString(
      "utf-8",
    );
    const payload = JSON.parse(payloadJson);

    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp === "number" && payload.exp < now) {
      return null; // Expired
    }

    return payload as T;
  } catch (err) {
    return null;
  }
}

/**
 * Generates a signed Teacher JWT token.
 */
export function generateTeacherToken(teacher: {
  id: string | number;
  email: string;
  username: string;
  fullName?: string;
}): string {
  return signToken({
    role: "teacher",
    id: String(teacher.id),
    email: teacher.email,
    username: teacher.username,
    fullName: teacher.fullName,
  });
}

/**
 * Generates a signed Student JWT token.
 */
export function generateStudentToken(student: {
  userId: string;
  email?: string | null;
}): string {
  return signToken({
    role: "student",
    userId: student.userId,
    email: student.email ?? undefined,
  });
}

/**
 * Generates a signed Admin JWT token (24-hour expiration).
 */
export function generateAdminToken(email: string): string {
  return signToken(
    {
      role: "admin",
      email,
    },
    24 * 3600, // 24 hours
  );
}

export const AUTH_COOKIE_NAME = "mcqgyan_auth_token";
export const ADMIN_COOKIE_NAME = "mcqgyan_admin_token";

const AES_ALGORITHM = "aes-256-gcm";
const AES_IV_LENGTH = 12; // 96-bit standard IV for GCM
const AES_AUTH_TAG_LENGTH = 16; // 128-bit GCM auth tag
const ENCRYPTED_PREFIX = "enc1";

/**
 * Resolves a 32-byte (256-bit) encryption key from process.env.TOKEN_ENCRYPTION_KEY.
 * Never exposed to the frontend.
 */
function getTokenEncryptionKey(): Buffer {
  const raw = String(
    process.env.TOKEN_ENCRYPTION_KEY ||
      process.env.SESSION_SECRET ||
      JWT_SECRET,
  ).trim();

  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }

  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

/**
 * Encrypts a signed JWT string using AES-256-GCM with a fresh random 12-byte IV.
 * Format: enc1.<iv_base64url>.<authTag_base64url>.<ciphertext_base64url>
 */
export function encryptToken(jwtToken: string): string {
  const key = getTokenEncryptionKey();
  const iv = crypto.randomBytes(AES_IV_LENGTH);
  const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv, {
    authTagLength: AES_AUTH_TAG_LENGTH,
  });

  const encrypted = Buffer.concat([
    cipher.update(jwtToken, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    ENCRYPTED_PREFIX,
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

/**
 * Safely decrypts an AES-256-GCM encrypted token string.
 * Returns null if tampered, malformed, or decryption fails.
 */
export function decryptToken(
  encryptedValue: string | null | undefined,
): string | null {
  if (!encryptedValue || typeof encryptedValue !== "string") {
    return null;
  }

  const trimmed = encryptedValue.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 4 || parts[0] !== ENCRYPTED_PREFIX) {
    return null;
  }

  try {
    const [, ivB64, tagB64, cipherB64] = parts;
    const iv = Buffer.from(ivB64, "base64url");
    const authTag = Buffer.from(tagB64, "base64url");
    const ciphertext = Buffer.from(cipherB64, "base64url");

    if (iv.length !== AES_IV_LENGTH || authTag.length !== AES_AUTH_TAG_LENGTH) {
      return null;
    }

    const key = getTokenEncryptionKey();
    const decipher = crypto.createDecipheriv(AES_ALGORITHM, key, iv, {
      authTagLength: AES_AUTH_TAG_LENGTH,
    });
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return decrypted.toString("utf8");
  } catch {
    // Decryption or authentication tag verification failed
    return null;
  }
}

/**
 * Extracts a specific cookie value from the request's raw Cookie header.
 */
export function parseCookie(req: Request, name: string): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader || typeof cookieHeader !== "string") {
    return null;
  }
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1].trim()) : null;
}

/**
 * Reads an HttpOnly cookie and decrypts it via AES-256-GCM if encrypted.
 */
export function parseEncryptedCookie(
  req: Request,
  name: string,
): string | null {
  const rawCookie = parseCookie(req, name);
  if (!rawCookie) {
    return null;
  }
  if (rawCookie.startsWith(`${ENCRYPTED_PREFIX}.`)) {
    return decryptToken(rawCookie);
  }
  return rawCookie;
}

/**
 * Sets an AES-256-GCM encrypted HttpOnly, secure authentication cookie on the response.
 * Cannot be read by client JavaScript, providing full protection against XSS.
 */
export function setAuthCookie(
  res: Response,
  token: string,
  maxAgeSeconds: number = 7 * 24 * 3600, // 7 days default
) {
  const isProduction = process.env.NODE_ENV === "production";
  const encryptedToken = encryptToken(token);
  res.cookie(AUTH_COOKIE_NAME, encryptedToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: maxAgeSeconds * 1000,
    path: "/",
  });
}

/**
 * Clears the HttpOnly authentication cookie.
 */
export function clearAuthCookie(res: Response) {
  const isProduction = process.env.NODE_ENV === "production";
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });
}

/**
 * Sets an AES-256-GCM encrypted HttpOnly, secure admin authentication cookie on the response.
 */
export function setAdminCookie(
  res: Response,
  token: string,
  maxAgeSeconds: number = 24 * 3600, // 24 hours
) {
  const isProduction = process.env.NODE_ENV === "production";
  const encryptedToken = encryptToken(token);
  res.cookie(ADMIN_COOKIE_NAME, encryptedToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: maxAgeSeconds * 1000,
    path: "/",
  });
}

/**
 * Clears the HttpOnly admin authentication cookie.
 */
export function clearAdminCookie(res: Response) {
  const isProduction = process.env.NODE_ENV === "production";
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });
}

/**
 * Extracts and decrypts the authentication token from HttpOnly Cookie first,
 * falling back to Bearer Authorization header, custom headers, or query param.
 */
export function extractAuthToken(req: Request): string | null {
  // 1. Check Encrypted HttpOnly Cookie first (Most Secure)
  const cookieToken = parseEncryptedCookie(req, AUTH_COOKIE_NAME);
  if (cookieToken) {
    return cookieToken;
  }

  // 2. Check Authorization: Bearer <token> (Backward compatibility)
  const authHeader = req.headers.authorization;
  if (authHeader && typeof authHeader === "string") {
    const parts = authHeader.trim().split(/\s+/);
    if (parts.length === 2 && /^bearer$/i.test(parts[0])) {
      return parts[1];
    }
    if (parts.length === 1 && parts[0].length > 20) {
      return parts[0];
    }
  }

  // 3. Check custom header
  const customHeader = req.headers["x-auth-token"];
  if (customHeader && typeof customHeader === "string") {
    return customHeader.trim();
  }

  // 4. Check query param
  const queryToken = req.query.token;
  if (queryToken && typeof queryToken === "string") {
    return queryToken.trim();
  }

  return null;
}

export const extractBearerToken = extractAuthToken;

/**
 * Express middleware to protect Teacher endpoints.
 */
export function requireTeacherAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const token = extractBearerToken(req);

  if (!token) {
    return res.status(401).json({
      error: "Authentication token required. Please login again.",
    });
  }

  const decoded = verifyToken<TeacherTokenPayload>(token);

  if (!decoded || decoded.role !== "teacher") {
    return res.status(401).json({
      error: "Invalid or expired teacher token. Please login again.",
    });
  }

  // If endpoint has :teacherId in route params, verify that caller owns this ID
  if (req.params.teacherId) {
    const targetTeacherId = String(req.params.teacherId);
    if (decoded.id !== targetTeacherId) {
      return res.status(403).json({
        error: "Access denied. You can only access your own teacher account.",
      });
    }
  }

  (req as any).teacher = decoded;
  next();
}

/**
 * Express middleware to protect Student endpoints.
 */
export function requireStudentAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const token = extractBearerToken(req);

  if (!token) {
    return res.status(401).json({
      error: "Authentication token required. Please login again.",
    });
  }

  const decoded = verifyToken<StudentTokenPayload>(token);

  if (!decoded || decoded.role !== "student") {
    return res.status(401).json({
      error: "Invalid or expired student token. Please login again.",
    });
  }

  // If request contains userId in params, query, body, or headers, ensure it matches the token
  const targetUserId =
    req.params.userId ||
    (typeof req.query.userId === "string" ? req.query.userId.trim() : null) ||
    (req.body && typeof req.body.userId === "string"
      ? req.body.userId.trim()
      : null) ||
    (req.body && typeof req.body.studentId === "string"
      ? req.body.studentId.trim()
      : null) ||
    (typeof req.headers["x-user-id"] === "string"
      ? (req.headers["x-user-id"] as string).trim()
      : null);

  if (targetUserId && decoded.userId !== targetUserId) {
    return res.status(403).json({
      error: "Access denied. You can only access your own student data.",
    });
  }

  // Ensure userId is populated from token if not provided
  if (req.body && typeof req.body === "object" && !req.body.userId) {
    req.body.userId = decoded.userId;
  }

  (req as any).student = decoded;
  next();
}

/**
 * Express middleware to protect Admin endpoints via JWT Token OR Session.
 */
export function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // 1. Check Encrypted HttpOnly Admin Cookie first
  const adminCookie = parseEncryptedCookie(req, ADMIN_COOKIE_NAME);
  if (adminCookie) {
    const decoded = verifyToken<AdminTokenPayload>(adminCookie);
    if (decoded && decoded.role === "admin") {
      (req as any).admin = decoded;
      return next();
    }
  }

  // 2. Check Bearer Token or general auth cookie
  const token = extractAuthToken(req);
  if (token) {
    const decoded = verifyToken<AdminTokenPayload>(token);
    if (decoded && decoded.role === "admin") {
      (req as any).admin = decoded;
      return next();
    }
  }

  // 3. Fallback to Express Session for backward compatibility with existing session cookies
  if ((req as any).session?.admin) {
    return next();
  }

  return res.status(401).json({
    error: "Admin authentication required. Please login as admin.",
  });
}

export interface SchoolTokenPayload {
  role: "school";
  id: string;
  email: string;
  username: string;
  schoolName: string;
  tablePrefix: string;
  iat: number;
  exp: number;
}

// Add SchoolTokenPayload to AuthTokenPayload union:
// export type AuthTokenPayload = TeacherTokenPayload | StudentTokenPayload | AdminTokenPayload | SchoolTokenPayload;

export function generateSchoolToken(school: {
  id: string | number;
  email: string;
  username: string;
  schoolName: string;
  tablePrefix: string;
}): string {
  return signToken({
    role: "school",
    id: String(school.id),
    email: school.email,
    username: school.username,
    schoolName: school.schoolName,
    tablePrefix: school.tablePrefix,
  });
}

export function requireSchoolAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const token = extractBearerToken(req);

  if (!token) {
    return res.status(401).json({
      error: "School authentication token required. Please login again.",
    });
  }

  const decoded = verifyToken<SchoolTokenPayload>(token);

  if (!decoded || decoded.role !== "school" || !decoded.tablePrefix) {
    return res.status(401).json({
      error: "Invalid or expired school token. Please login again.",
    });
  }

  (req as any).school = decoded;
  next();
}
