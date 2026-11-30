export type AuthRole = "student" | "teacher";

export const AUTH_ROLE_KEY = "authRole";
export const TEACHER_ID_KEY = "teacherId";
export const AUTH_TOKEN_KEY = "authToken";
export const STUDENT_USER_ID_KEY = "studentUserId";

export const getStoredAuthRole = (): AuthRole | null => {
  if (typeof window === "undefined") return null;

  const role = localStorage.getItem(AUTH_ROLE_KEY);
  if (role === "student" || role === "teacher") {
    return role;
  }

  return null;
};

export const setStoredAuthRole = (role: AuthRole) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUTH_ROLE_KEY, role);
};

export const getStoredAuthToken = (): string | null => {
  if (typeof window === "undefined") return null;
  // With HttpOnly cookies, token is stored securely in cookie instead of localStorage.
  // We keep this for optional backward compatibility fallback.
  return localStorage.getItem(AUTH_TOKEN_KEY);
};

export const setStoredAuthToken = (token: string | null) => {
  if (typeof window === "undefined") return;
  // We remove raw token from localStorage so it is never exposed in Application -> Local Storage.
  localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const getStoredStudentUserId = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(STUDENT_USER_ID_KEY);
};

export const getAuthHeaders = (): Record<string, string> => {
  // With HttpOnly cookies, browser sends cookie automatically via credentials: "include".
  // If an in-memory or legacy token is present, we still include Authorization header.
  const token = getStoredAuthToken();
  if (token) {
    return {
      Authorization: `Bearer ${token}`,
    };
  }
  return {};
};

export const setTeacherSession = (teacherId: string, _token?: string) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(TEACHER_ID_KEY, teacherId);
  setStoredAuthRole("teacher");
  // Clean up any token in localStorage so it remains hidden and secured in HttpOnly cookie
  localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const setStudentSession = (userId?: string, _token?: string) => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TEACHER_ID_KEY);
  setStoredAuthRole("student");
  if (userId) {
    localStorage.setItem(STUDENT_USER_ID_KEY, userId);
  }
  // Clean up any token in localStorage so it remains hidden and secured in HttpOnly cookie
  localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const clearAuthSession = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_ROLE_KEY);
  localStorage.removeItem(TEACHER_ID_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(STUDENT_USER_ID_KEY);
  localStorage.removeItem("langbuddy_scores");

  // Clear any user-specific custom test progress and Razorpay checkout keys
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (
      key &&
      (key.startsWith("mcqgyaan_custom_test") || key.startsWith("rzp_"))
    ) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((key) => localStorage.removeItem(key));

  try {
    sessionStorage.removeItem("postLoginRedirect");
  } catch {
    // ignore
  }

  // Call server to clear HttpOnly Cookie
  fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  }).catch(() => {});
};

export const getStoredTeacherId = () => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TEACHER_ID_KEY);
};

/**
 * Requests or ensures a valid student session on the server.
 * The server sets the HttpOnly Secure Cookie on response.
 */
export async function ensureStudentToken(
  userId: string,
  email?: string | null,
): Promise<string | null> {
  if (!userId) return null;

  // Clean up legacy exposed token from localStorage
  if (typeof window !== "undefined") {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  }

  try {
    const res = await fetch("/api/student/auth-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ userId, email: email ?? undefined }),
    });

    if (res.ok) {
      setStudentSession(userId);
      return "cookie-session-active";
    }
  } catch (err) {
    console.warn("Failed to request student token:", err);
  }

  return null;
}

/**
 * Global fetch wrapper that automatically attaches credentials (HttpOnly cookies)
 * and optional Bearer headers.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const authHeaders = getAuthHeaders();
  const headers = new Headers(init?.headers || {});

  for (const [key, val] of Object.entries(authHeaders)) {
    if (!headers.has(key)) {
      headers.set(key, val);
    }
  }

  return fetch(input, {
    credentials: "include", // Guarantees HttpOnly cookie is sent with every request
    ...init,
    headers,
  });
}
