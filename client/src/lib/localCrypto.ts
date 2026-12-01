/**
 * Client-side AES-256-GCM encryption helper using the browser's native Web Crypto API.
 * Prevents sensitive test questions, correct answers, and explanations from being
 * readable as plain text inside DevTools -> Application -> Local Storage.
 */

const ENCRYPTED_PREFIX = "enc1";
const IV_LENGTH_BYTES = 12; // 96-bit random IV for AES-GCM

let cachedKeyPromise: Promise<CryptoKey> | null = null;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const normalized = str.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getAesGcmKey(): Promise<CryptoKey> {
  if (cachedKeyPromise) return cachedKeyPromise;

  cachedKeyPromise = (async () => {
    const originSeed =
      typeof window !== "undefined" ? window.location.origin : "mcqgyaan-local";
    const keyMaterialRaw = new TextEncoder().encode(
      `mcqgyaan-aes-256-gcm-v1::${originSeed}::session-shield`,
    );
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", keyMaterialRaw);

    return window.crypto.subtle.importKey(
      "raw",
      hashBuffer,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  })();

  return cachedKeyPromise;
}

export async function encryptLocalData(data: unknown): Promise<string> {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    return JSON.stringify(data);
  }

  const key = await getAesGcmKey();
  const iv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH_BYTES));
  const encodedPlaintext = new TextEncoder().encode(JSON.stringify(data));

  const ciphertextBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encodedPlaintext,
  );

  const ciphertextBytes = new Uint8Array(ciphertextBuffer);
  return `${ENCRYPTED_PREFIX}.${toBase64Url(iv)}.${toBase64Url(ciphertextBytes)}`;
}

export async function decryptLocalData<T>(raw: string | null): Promise<T | null> {
  if (!raw || typeof raw !== "string") return null;

  const trimmed = raw.trim();
  if (!trimmed.startsWith(`${ENCRYPTED_PREFIX}.`)) {
    // Reject or fallback safely if not encrypted
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return null;
    }
  }

  if (typeof window === "undefined" || !window.crypto?.subtle) {
    return null;
  }

  const parts = trimmed.split(".");
  if (parts.length !== 3) {
    return null;
  }

  try {
    const [, ivB64, cipherB64] = parts;
    const iv = fromBase64Url(ivB64);
    const ciphertext = fromBase64Url(cipherB64);

    if (iv.length !== IV_LENGTH_BYTES) {
      return null;
    }

    const key = await getAesGcmKey();
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext,
    );

    const plaintext = new TextDecoder().decode(decryptedBuffer);
    return JSON.parse(plaintext) as T;
  } catch {
    // Tampered or invalid encrypted payload
    return null;
  }
}

export async function setEncryptedStorageItem(
  key: string,
  value: unknown,
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const encrypted = await encryptLocalData(value);
    localStorage.setItem(key, encrypted);
  } catch {
    // Ignore storage quota or crypto errors
  }
}

export async function getEncryptedStorageItem<T>(key: string): Promise<T | null> {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = await decryptLocalData<T>(raw);
    if (!parsed) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}
