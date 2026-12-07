export type AuthRole = "student" | "teacher" | "school";

export const AUTH_ROLE_KEY = "authRole";
export const TEACHER_ID_KEY = "teacherId";
export const SCHOOL_ID_KEY = "schoolId";
export const AUTH_TOKEN_KEY = "authToken";
export const STUDENT_USER_ID_KEY = "studentUserId";

export const getStoredAuthRole = (): AuthRole | null => {
  if (typeof window === "undefined") return null;

  const role = localStorage.getItem(AUTH_ROLE_KEY);
  if (role === "student" || role === "teacher" || role === "school") {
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
  return localStorage.getItem(AUTH_TOKEN_KEY);
};

export const setStoredAuthToken = (_token: string | null) => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const getStoredStudentUserId = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(STUDENT_USER_ID_KEY);
};

export const getStoredTeacherId = () => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TEACHER_ID_KEY);
};

export const getStoredSchoolId = () => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SCHOOL_ID_KEY);
};

export const getAuthHeaders = (): Record<string, string> => {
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
  localStorage.removeItem(SCHOOL_ID_KEY);
  localStorage.setItem(TEACHER_ID_KEY, teacherId);
  setStoredAuthRole("teacher");
  localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const setSchoolSession = (schoolId: string, _token?: string) => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TEACHER_ID_KEY);
  localStorage.removeItem(STUDENT_USER_ID_KEY);
  localStorage.setItem(SCHOOL_ID_KEY, schoolId);
  setStoredAuthRole("school");
  localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const setStudentSession = (userId?: string, _token?: string) => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TEACHER_ID_KEY);
  localStorage.removeItem(SCHOOL_ID_KEY);
  setStoredAuthRole("student");
  if (userId) {
    localStorage.setItem(STUDENT_USER_ID_KEY, userId);
  }
  localStorage.removeItem(AUTH_TOKEN_KEY);
};

export const clearAuthSession = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_ROLE_KEY);
  localStorage.removeItem(TEACHER_ID_KEY);
  localStorage.removeItem(SCHOOL_ID_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(STUDENT_USER_ID_KEY);
  localStorage.removeItem("langbuddy_scores");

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

  fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  }).catch(() => {});
};

export async function ensureStudentToken(
  userId: string,
  email: string | null | undefined,
  firebaseIdToken: string,
): Promise<string | null> {
  if (!userId) return null;

  if (typeof window !== "undefined") {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  }

  try {
    const res = await fetch("/api/student/auth-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${firebaseIdToken}`,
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
    credentials: "include",
    ...init,
    headers,
  });
}

/**
 * If this verified Firebase email already belongs to an active school student,
 * attach the Firebase UID so school-shared tests can recognize the account.
 */
export async function claimSchoolStudentByEmail(firebaseIdToken: string) {
  const response = await fetch("/api/school/students/claim-by-email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${firebaseIdToken}`,
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      result.error ||
        "Could not link your account to the school student record.",
    );
  }
  return result as {
    linked: boolean;
    alreadyLinked?: boolean;
    schoolName?: string;
    message?: string;
  };
}
