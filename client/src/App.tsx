import { useEffect, useState } from "react";
import NotFound from "@/pages/NotFound";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScrollToTop from "@/components/ScrollToTop";

// Navigation Pages
import Home from "@/pages/Home";
import Features from "@/pages/Features";
import PricingPage from "@/pages/PricingPage";
import Contact from "@/pages/Contact";
import Login from "@/pages/Login";
import LoginChoice from "./pages/LoginChoice";
import AboutUs from "@/pages/AboutUs";
import TermsAndConditions from "@/pages/TermsAndConditions";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import RefundPolicy from "@/pages/RefundPolicy";
import Disclaimer from "@/pages/Disclaimer";

// MCQ System Pages
import TestPage from "@/pages/TestPage";
import TeacherAuth from "@/pages/TeacherAuth";
import TeacherDashboard from "@/pages/TeacherDashboard";
import CustomTestPage from "@/pages/CustomTestPage";
import AnswerSheetEvaluator from "@/pages/AnswerSheetEvaluator";
import Signup from "@/pages/Signup";
import StudentProfile from "@/pages/StudentProfile";
import {
  TeacherRouteGuard,
  StudentProfileRouteGuard,
  StudentRouteGuard,
  SchoolRouteGuard,
} from "@/components/RoleRouteGuards";
import TeacherVerificationPending from "@/pages/TeacherVerificationPending";
import TeacherApprovalPending from "@/pages/TeacherApprovalPending";
import AdminLogin from "@/pages/AdminLogin";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminTeacherDetails from "@/pages/AdminTeacherDetails";
import AdminStudentDetails from "@/pages/AdminStudentDetails";
import { AdminRouteGuard } from "@/components/AdminRouteGuard";
import SchoolAuth from "@/pages/SchoolAuth";
import SchoolDashboard from "@/pages/SchoolDashboard";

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
        <Routes>
          {/* Navbar Pages */}
          <Route path="/" element={<Home />} />
          <Route path="/features" element={<Features />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/contact" element={<Contact />} />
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
