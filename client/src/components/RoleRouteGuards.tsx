import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/pages/firebase";

import {
  clearAuthSession,
  getStoredAuthRole,
  getStoredTeacherId,
  getStoredSchoolId,
  authFetch,
  ensureStudentToken,
  type AuthRole,
} from "@/lib/authSession";

function getSessionRole(): AuthRole | null {
  const storedRole = getStoredAuthRole();
  if (storedRole) return storedRole;
  if (getStoredSchoolId()) return "school";
  return getStoredTeacherId() ? "teacher" : null;
}

export function TeacherRouteGuard({ children }: { children: React.ReactNode }) {
  const role = getSessionRole();
  const location = useLocation();
  const { t } = useTranslation();
  const [status, setStatus] = useState<
    "checking" | "allowed" | "auth" | "verification" | "approval"
  >("checking");
  const [teacher, setTeacher] = useState<any>(null);

  useEffect(() => {
    const teacherId = getStoredTeacherId();

    if (role !== "teacher" || !teacherId) {
      setStatus("auth");
      return;
    }

    let cancelled = false;
    setStatus("checking");

    (async () => {
      try {
        const res = await authFetch(`/api/teacher/${teacherId}`);

        if (!res.ok) {
          throw new Error("Failed to load teacher profile");
        }

        const data = await res.json();

        if (cancelled) return;

        setTeacher(data);

        if (!data.verified) {
          setStatus("verification");
          return;
        }

        if (!data.approved) {
          setStatus("approval");
          return;
        }

        setStatus("allowed");
      } catch {
        if (!cancelled) {
          clearAuthSession();
          setTeacher(null);
          setStatus("auth");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [location.pathname, role]);

  if (status === "checking") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 text-center text-sm text-muted-foreground">
        {t("loading_teacher_access")}
      </div>
    );
  }

  if (status === "auth" || role !== "teacher") {
    return <Navigate to="/teacher-auth" replace />;
  }

  if (status === "verification") {
    return (
      <Navigate
        to="/teacher-verification-pending"
        replace
        state={{ teacher }}
      />
    );
  }

  if (status === "approval") {
    return (
      <Navigate to="/teacher-approval-pending" replace state={{ teacher }} />
    );
  }

  return <>{children}</>;
}

export function StudentProfileRouteGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const role = getSessionRole();

  if (role === "teacher") {
    return <Navigate to="/teacher-dashboard" replace />;
  }
  if (role === "school") {
    return <Navigate to="/school-dashboard" replace />;
  }

  return <>{children}</>;
}

export function StudentRouteGuard({ children }: { children: React.ReactNode }) {
  const role = getSessionRole();
  const location = useLocation();
  const [status, setStatus] = useState<"checking" | "allowed" | "auth">(
    "checking",
  );

  useEffect(() => {
    if (role === "teacher") {
      return;
    }

    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (cancelled) return;

      if (!user) {
        try {
          sessionStorage.setItem(
            "postLoginRedirect",
            location.pathname + location.search,
          );
        } catch {
          // ignore
        }
        setStatus("auth");
        return;
      }

      await ensureStudentToken(user.uid, user.email, await user.getIdToken());
      if (!cancelled) {
        setStatus("allowed");
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [location.pathname, location.search, role]);

  if (role === "teacher") {
    return <Navigate to="/teacher-dashboard" replace />;
  }
  if (role === "school") {
    return <Navigate to="/school-dashboard" replace />;
  }

  if (status === "checking") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 text-center text-sm text-muted-foreground">
        Checking student authentication...
      </div>
    );
  }

  if (status === "auth") {
    return <Navigate to="/student-login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

export function SchoolRouteGuard({ children }: { children: React.ReactNode }) {
  const role = getSessionRole();
  const location = useLocation();
  const [status, setStatus] = useState<"checking" | "allowed" | "auth">(
    "checking",
  );

  useEffect(() => {
    const schoolId = getStoredSchoolId();

    if (role !== "school" || !schoolId) {
      setStatus("auth");
      return;
    }

    let cancelled = false;
    setStatus("checking");

    (async () => {
      try {
        const res = await authFetch("/api/school/profile");
        if (!res.ok) {
          throw new Error("School authentication invalid");
        }
        if (!cancelled) {
          setStatus("allowed");
        }
      } catch {
        if (!cancelled) {
          clearAuthSession();
          setStatus("auth");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [location.pathname, role]);

  if (status === "checking") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 text-center text-sm text-muted-foreground">
        Loading school workspace...
      </div>
    );
  }

  if (status === "auth" || role !== "school") {
    return <Navigate to="/school-login" replace />;
  }

  return <>{children}</>;
}
