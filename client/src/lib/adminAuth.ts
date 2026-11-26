export type AdminSession = {
  email: string;
  authenticatedAt: string;
};

type AdminLoginResponse = {
  admin: AdminSession;
  token?: string;
  message?: string;
};

export const ADMIN_AUTH_TOKEN_KEY = "adminAuthToken";

export const getStoredAdminToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ADMIN_AUTH_TOKEN_KEY);
};

export const setStoredAdminToken = (_token: string | null) => {
  if (typeof window === "undefined") return;
  // Clear from localStorage so admin token is stored strictly in HttpOnly cookie
  localStorage.removeItem(ADMIN_AUTH_TOKEN_KEY);
};

export const getAdminAuthHeaders = (): Record<string, string> => {
  const token = getStoredAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export async function fetchAdminSession(): Promise<AdminSession | null> {
  const res = await fetch("/api/admin/session", {
    credentials: "include",
    headers: {
      ...getAdminAuthHeaders(),
    },
  });

  if (res.status === 401) {
    return null;
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText || "Failed to load admin session");
  }

  const data = (await res.json()) as AdminLoginResponse;
  return data.admin ?? null;
}

export async function loginAdmin(email: string, password: string) {
  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText || "Failed to authenticate admin");
  }

  const data = (await res.json()) as AdminLoginResponse;
  if (data.token) {
    setStoredAdminToken(data.token);
  }
  return data.admin;
}

export async function logoutAdmin() {
  setStoredAdminToken(null);
  const res = await fetch("/api/admin/logout", {
    method: "POST",
    credentials: "include",
    headers: {
      ...getAdminAuthHeaders(),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText || "Failed to end admin session");
  }
}
