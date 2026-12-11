import { Suspense, lazy, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScrollToTop from "@/components/ScrollToTop";

import Home from "@/pages/Home";
import {
  TeacherRouteGuard,
  StudentProfileRouteGuard,
  StudentRouteGuard,
  SchoolRouteGuard,
} from "@/components/RoleRouteGuards";
import { AdminRouteGuard } from "@/components/AdminRouteGuard";

const NotFound = lazy(() => import("@/pages/NotFound"));
const ForgotPassword = lazy(() => import("@/pages/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const Features = lazy(() => import("@/pages/Features"));
const PricingPage = lazy(() => import("@/pages/PricingPage"));
const Contact = lazy(() => import("@/pages/Contact"));
const Faqs = lazy(() => import("@/pages/Faqs"));
const Login = lazy(() => import("@/pages/Login"));
const LoginChoice = lazy(() => import("./pages/LoginChoice"));
const AboutUs = lazy(() => import("@/pages/AboutUs"));
const TermsAndConditions = lazy(() => import("@/pages/TermsAndConditions"));
const PrivacyPolicy = lazy(() => import("@/pages/PrivacyPolicy"));
const RefundPolicy = lazy(() => import("@/pages/RefundPolicy"));
const Disclaimer = lazy(() => import("@/pages/Disclaimer"));
const TestPage = lazy(() => import("@/pages/TestPage"));
const TeacherAuth = lazy(() => import("@/pages/TeacherAuth"));
const TeacherDashboard = lazy(() => import("@/pages/TeacherDashboard"));
const CustomTestPage = lazy(() => import("@/pages/CustomTestPage"));
const AnswerSheetEvaluator = lazy(() => import("@/pages/AnswerSheetEvaluator"));
const Signup = lazy(() => import("@/pages/Signup"));
const StudentProfile = lazy(() => import("@/pages/StudentProfile"));
const TeacherVerificationPending = lazy(
  () => import("@/pages/TeacherVerificationPending"),
);
const TeacherApprovalPending = lazy(
  () => import("@/pages/TeacherApprovalPending"),
);
const AdminLogin = lazy(() => import("@/pages/AdminLogin"));
const AdminDashboard = lazy(() => import("@/pages/AdminDashboard"));
const AdminTeacherDetails = lazy(() => import("@/pages/AdminTeacherDetails"));
const AdminStudentDetails = lazy(() => import("@/pages/AdminStudentDetails"));
const SchoolAuth = lazy(() => import("@/pages/SchoolAuth"));
const SchoolDashboard = lazy(() => import("@/pages/SchoolDashboard"));

// <Route path="/signup" element={<Signup />} />

function isCustomTestActiveInStorage() {
  if (typeof window === "undefined") return false;
  const activeCode = localStorage.getItem("mcqgyaan_custom_test_active_code");
  if (!activeCode) return false;
  try {
    const raw = localStorage.getItem(`mcqgyaan_custom_test:${activeCode}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed?.testStarted && !parsed?.testCompleted);
  } catch {
    return false;
  }
}

function AppShell() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");
  const isSchoolDashboardRoute =
    location.pathname.startsWith("/school-dashboard");
  const [isCustomTestActive, setIsCustomTestActive] = useState(() =>
    isCustomTestActiveInStorage(),
  );

  useEffect(() => {
    const syncTestState = () => {
      setIsCustomTestActive(isCustomTestActiveInStorage());
    };
    syncTestState();
    window.addEventListener("mcqgyaan:test-state-change", syncTestState);
    window.addEventListener("storage", syncTestState);
    return () => {
      window.removeEventListener("mcqgyaan:test-state-change", syncTestState);
      window.removeEventListener("storage", syncTestState);
    };
  }, [location.pathname]);

  const hideFooter =
    isAdminRoute ||
    location.pathname === "/test" ||
    (location.pathname === "/custom-test" && isCustomTestActive);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-background">
      {!isAdminRoute && !isSchoolDashboardRoute && <Header />}

      <main className="flex-1 w-full overflow-x-hidden">
        <Suspense
          fallback={
            <div className="flex min-h-[50vh] items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
            </div>
          }
        >
        <Routes>
          {/* Navbar Pages */}
          <Route path="/" element={<Home />} />
          <Route path="/features" element={<Features />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faqs" element={<Faqs />} />
          <Route path="/login" element={<LoginChoice />} />
          <Route path="/student-login" element={<Login />} />
          <Route path="/student/forgot-password" element={<ForgotPassword />} />
          <Route path="/student/reset-password" element={<ResetPassword />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/about-us" element={<AboutUs />} />

          {/* Admin Pages */}
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route
            path="/admin-dashboard"
            element={
              <AdminRouteGuard>
                <AdminDashboard />
              </AdminRouteGuard>
            }
          />
          <Route
            path="/admin/teachers/:teacherId"
            element={
              <AdminRouteGuard>
                <AdminTeacherDetails />
              </AdminRouteGuard>
            }
          />
          <Route
            path="/admin/students/:studentId"
            element={
              <AdminRouteGuard>
                <AdminStudentDetails />
              </AdminRouteGuard>
            }
          />

          {/* School page */}
          <Route path="/school-login" element={<SchoolAuth />} />
          <Route
            path="/school-dashboard"
            element={
              <SchoolRouteGuard>
                <SchoolDashboard />
              </SchoolRouteGuard>
            }
          />

          {/* Legal Pages */}
          <Route path="/terms" element={<TermsAndConditions />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />
          <Route path="/disclaimer" element={<Disclaimer />} />

          {/* MCQ System Pages */}
          <Route path="/test" element={<TestPage />} />
          <Route path="/teacher-auth" element={<TeacherAuth />} />
          <Route path="/teacher/forgot-password" element={<ForgotPassword />} />
          <Route path="/teacher/reset-password" element={<ResetPassword />} />
          <Route
            path="/teacher-dashboard"
            element={
              <TeacherRouteGuard>
                <TeacherDashboard />
              </TeacherRouteGuard>
            }
          />
          <Route
            path="/teacher-verification-pending"
            element={<TeacherVerificationPending />}
          />
          <Route
            path="/teacher-approval-pending"
            element={<TeacherApprovalPending />}
          />
          <Route
            path="/custom-test"
            element={
              <StudentRouteGuard>
                <CustomTestPage />
              </StudentRouteGuard>
            }
          />
          <Route path="/answer-evaluator" element={<AnswerSheetEvaluator />} />
          <Route
            path="/profile"
            element={
              <StudentProfileRouteGuard>
                <StudentProfile />
              </StudentProfileRouteGuard>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </main>

      {!hideFooter && <Footer />}
    </div>
  );
}

export default function App() {
  useEffect(() => {
    const handleContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = (event.key || "").toUpperCase();
      const isInspectShortcut =
        event.key === "F12" ||
        ((event.ctrlKey || event.metaKey) &&
          event.shiftKey &&
          (key === "I" || key === "J" || key === "C")) ||
        ((event.ctrlKey || event.metaKey) && key === "U");

      if (isInspectShortcut) {
        event.preventDefault();
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter>
          <ScrollToTop />
          <AppShell />

          <Toaster />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
