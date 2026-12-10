import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Clock3,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { setSchoolSession } from "@/lib/authSession";

// --------------------------------------------------
// VALIDATION TYPES AND HELPERS
// --------------------------------------------------

type FormErrors = Record<string, string>;

type RegistrationValues = {
  schoolName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  board: string;
  phone: string;
  city: string;
  state: string;
  address: string;
  defaultLanguage: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,30}$/;

const STRONG_PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const VALID_BOARDS = ["CBSE", "ICSE", "State Board", "IB"];

function validateIdentifier(value: string): string {
  const identifier = value.trim();

  if (!identifier) {
    return "School username or email is required.";
  }

  if (identifier.length > 254) {
    return "Username or email is too long.";
  }

  if (identifier.includes("@") && !EMAIL_PATTERN.test(identifier)) {
    return "Please enter a valid email address.";
  }

  return "";
}

function validateLogin(values: {
  identifier: string;
  password: string;
}): FormErrors {
  const errors: FormErrors = {};

  const identifierError = validateIdentifier(values.identifier);

  if (identifierError) {
    errors.identifier = identifierError;
  }

  if (!values.password) {
    errors.password = "Password is required.";
  } else if (values.password.length > 128) {
    errors.password = "Password cannot exceed 128 characters.";
  }

  return errors;
}

function validateRegistration(values: RegistrationValues): FormErrors {
  const errors: FormErrors = {};

  const schoolName = values.schoolName.trim();
  const username = values.username.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();

  if (schoolName.length < 2 || schoolName.length > 120) {
    errors.schoolName =
      "School name must contain between 2 and 120 characters.";
  }

  if (!USERNAME_PATTERN.test(username)) {
    errors.username =
      "Username must contain 3–30 letters, numbers or underscores.";
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.email = "Please enter a valid email address.";
  }

  if (!STRONG_PASSWORD_PATTERN.test(values.password)) {
    errors.password =
      "Use at least 8 characters with uppercase, lowercase, a number and a special character.";
  } else if (values.password.length > 128) {
    errors.password = "Password cannot exceed 128 characters.";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (values.password !== values.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  if (!VALID_BOARDS.includes(values.board)) {
    errors.board = "Please select a valid education board.";
  }

  if (phone) {
    const normalizedPhone = phone.replace(/[\s()-]/g, "");

    if (!/^(?:\+91)?[6-9]\d{9}$/.test(normalizedPhone)) {
      errors.phone = "Enter a valid 10-digit Indian mobile number.";
    }
  }

  if (values.city.trim().length > 80) {
    errors.city = "City cannot exceed 80 characters.";
  }

  if (values.state.trim().length > 80) {
    errors.state = "State cannot exceed 80 characters.";
  }

  if (values.address.trim().length > 250) {
    errors.address = "Address cannot exceed 250 characters.";
  }

  if (!["english", "hindi"].includes(values.defaultLanguage)) {
    errors.defaultLanguage = "Please select a valid language.";
  }

  return errors;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;

  return (
    <p
      role="alert"
      className="text-xs font-medium text-red-600 dark:text-red-400 mt-1"
    >
      {message}
    </p>
  );
}

// --------------------------------------------------
// SCHOOL AUTH COMPONENT
// --------------------------------------------------

export default function SchoolAuth() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);

  const [pendingApprovalMsg, setPendingApprovalMsg] = useState<string | null>(
    null,
  );

  const navigate = useNavigate();
  const { toast } = useToast();

  // Login fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Registration fields
  const [schoolName, setSchoolName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [board, setBoard] = useState("CBSE");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [address, setAddress] = useState("");

  const [defaultLanguage, setDefaultLanguage] = useState<"english" | "hindi">(
    "english",
  );

  // Validation states
  const [loginErrors, setLoginErrors] = useState<FormErrors>({});
  const [registrationErrors, setRegistrationErrors] = useState<FormErrors>({});

  const [loginSubmitted, setLoginSubmitted] = useState(false);
  const [registrationSubmitted, setRegistrationSubmitted] = useState(false);

  function getRegistrationValues(): RegistrationValues {
    return {
      schoolName,
      username,
      email,
      password: regPassword,
      confirmPassword,
      board,
      phone,
      city,
      state: stateName,
      address,
      defaultLanguage,
    };
  }

  function updateLoginValidation(values: {
    identifier: string;
    password: string;
  }) {
    if (loginSubmitted) {
      setLoginErrors(validateLogin(values));
    }
  }

  function updateRegistrationValidation(
    field: string,
    values: RegistrationValues,
    dependencies: string[] = [],
  ) {
    if (
      !registrationSubmitted &&
      ![field, ...dependencies].some((key) => registrationErrors[key])
    ) {
      return;
    }

    const allErrors = validateRegistration(values);
    const fields = [field, ...dependencies];

    if (registrationSubmitted) {
      setRegistrationErrors(allErrors);
      return;
    }

    setRegistrationErrors((previous) => {
      const next = { ...previous };

      fields.forEach((key) => {
        if (allErrors[key]) {
          next[key] = allErrors[key];
        } else {
          delete next[key];
        }
      });

      return next;
    });
  }

  function validateRegistrationField(field: string) {
    const errors = validateRegistration(getRegistrationValues());

    setRegistrationErrors((previous) => {
      const next = { ...previous };

      if (errors[field]) {
        next[field] = errors[field];
      } else {
        delete next[field];
      }

      return next;
    });
  }

  function switchMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setPendingApprovalMsg(null);
    setLoginErrors({});
    setRegistrationErrors({});
    setLoginSubmitted(false);
    setRegistrationSubmitted(false);
  }

  // --------------------------------------------------
  // SCHOOL LOGIN
  // --------------------------------------------------

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoginSubmitted(true);

    const errors = validateLogin({
      identifier,
      password,
    });

    setLoginErrors(errors);

    if (Object.keys(errors).length > 0) return;

    setPendingApprovalMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/school/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          username: identifier.trim(),
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data?.pendingApproval) {
          setPendingApprovalMsg(
            data.error ||
              "Your school credentials are awaiting admin approval.",
          );
          return;
        }

        throw new Error(data?.error || "School login failed.");
      }

      setSchoolSession(String(data.id));

      toast({
        title: "Welcome back!",
        description: `Signed in to ${data.schoolName}`,
      });

      navigate("/school-dashboard", { replace: true });
    } catch (err: unknown) {
      toast({
        variant: "destructive",
        title: "Login Failed",
        description:
          err instanceof Error ? err.message : "Invalid school credentials.",
      });
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // SCHOOL REGISTRATION
  // --------------------------------------------------

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setRegistrationSubmitted(true);

    const values = getRegistrationValues();
    const errors = validateRegistration(values);

    setRegistrationErrors(errors);

    if (Object.keys(errors).length > 0) return;

    setPendingApprovalMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/school/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          schoolName: schoolName.trim(),
          username: username.trim(),
          email: email.trim().toLowerCase(),
          password: regPassword,
          confirmPassword,
          board,
          phone: phone.trim(),
          city: city.trim(),
          state: stateName.trim(),
          address: address.trim(),
          defaultLanguage,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Failed to submit school credentials.");
      }

      setPendingApprovalMsg(
        data?.message ||
          "School credentials submitted. Access will be enabled once approved by an admin.",
      );

      setSchoolName("");
      setUsername("");
      setEmail("");
      setRegPassword("");
      setConfirmPassword("");
      setPhone("");
      setCity("");
      setStateName("");
      setAddress("");

      setRegistrationErrors({});
      setRegistrationSubmitted(false);

      setMode("login");

      toast({
        title: "Credentials Submitted",
        description: "Awaiting admin approval before login is enabled.",
      });
    } catch (err: unknown) {
      toast({
        variant: "destructive",
        title: "Submission Failed",
        description:
          err instanceof Error
            ? err.message
            : "Could not submit school credentials.",
      });
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="min-h-[85vh] bg-slate-50 dark:bg-slate-950 flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl">
        <CardHeader className="space-y-3 text-center pb-4">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-blue-500/25">
            <Building2 className="h-7 w-7" />
          </div>

          <div>
            <CardTitle className="text-2xl font-extrabold text-slate-900 dark:text-slate-50">
              {mode === "login"
                ? "School Portal Sign In"
                : "Submit School Credentials"}
            </CardTitle>

            <CardDescription className="text-xs mt-1">
              {mode === "login"
                ? "Sign in with your admin-approved school credentials"
                : "Submit your school details and login credentials for admin approval"}
            </CardDescription>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                mode === "login"
                  ? "bg-white dark:bg-slate-800 text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Approved School Login
            </button>

            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                mode === "register"
                  ? "bg-white dark:bg-slate-800 text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Request School Account
            </button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {pendingApprovalMsg && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
              <Clock3 className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />

              <div className="space-y-1">
                <p className="font-bold">Admin Approval Required</p>
                <p>{pendingApprovalMsg}</p>
              </div>
            </div>
          )}

          {mode === "login" ? (
            <form noValidate onSubmit={handleLogin} className="space-y-4">
              {/* Username / Email */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">
                  School Username or Email *
                </Label>

                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                  <Input
                    value={identifier}
                    autoComplete="username"
                    onChange={(e) => {
                      const value = e.target.value;
                      setIdentifier(value);

                      updateLoginValidation({
                        identifier: value,
                        password,
                      });
                    }}
                    onBlur={() => {
                      setLoginErrors((previous) => ({
                        ...previous,
                        identifier: validateIdentifier(identifier),
                      }));
                    }}
                    placeholder="Enter school username or email"
                    aria-invalid={!!loginErrors.identifier}
                    className={`pl-9 rounded-xl ${
                      loginErrors.identifier ? "border-red-500" : ""
                    }`}
                  />
                </div>

                <FieldError message={loginErrors.identifier} />
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Password *</Label>

                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                  <Input
                    type="password"
                    value={password}
                    autoComplete="current-password"
                    onChange={(e) => {
                      const value = e.target.value;
                      setPassword(value);

                      updateLoginValidation({
                        identifier,
                        password: value,
                      });
                    }}
                    onBlur={() => {
                      setLoginErrors((previous) => ({
                        ...previous,
                        password: !password
                          ? "Password is required."
                          : password.length > 128
                            ? "Password cannot exceed 128 characters."
                            : "",
                      }));
                    }}
                    placeholder="Enter password"
                    aria-invalid={!!loginErrors.password}
                    className={`pl-9 rounded-xl ${
                      loginErrors.password ? "border-red-500" : ""
                    }`}
                  />
                </div>

                <FieldError message={loginErrors.password} />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In to School Panel"
                )}
              </Button>
            </form>
          ) : (
            <form noValidate onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* School Name */}
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-bold">School Name *</Label>

                  <Input
                    value={schoolName}
                    onChange={(e) => {
                      const value = e.target.value;
                      setSchoolName(value);

                      updateRegistrationValidation("schoolName", {
                        ...getRegistrationValues(),
                        schoolName: value,
                      });
                    }}
                    onBlur={() => validateRegistrationField("schoolName")}
                    placeholder="e.g., Delhi Public School"
                    aria-invalid={!!registrationErrors.schoolName}
                    className={`rounded-xl ${
                      registrationErrors.schoolName ? "border-red-500" : ""
                    }`}
                  />

                  <FieldError message={registrationErrors.schoolName} />
                </div>

                {/* Username */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">
                    Desired Username *
                  </Label>

                  <Input
                    value={username}
                    onChange={(e) => {
                      const value = e.target.value;
                      setUsername(value);

                      updateRegistrationValidation("username", {
                        ...getRegistrationValues(),
                        username: value,
                      });
                    }}
                    onBlur={() => validateRegistrationField("username")}
                    placeholder="e.g., dps_jaipur"
                    autoComplete="username"
                    aria-invalid={!!registrationErrors.username}
                    className={`rounded-xl ${
                      registrationErrors.username ? "border-red-500" : ""
                    }`}
                  />

                  <FieldError message={registrationErrors.username} />
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">
                    Official School Email *
                  </Label>

                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        const value = e.target.value;
                        setEmail(value);

                        updateRegistrationValidation("email", {
                          ...getRegistrationValues(),
                          email: value,
                        });
                      }}
                      onBlur={() => validateRegistrationField("email")}
                      placeholder="admin@school.edu.in"
                      autoComplete="email"
                      aria-invalid={!!registrationErrors.email}
                      className={`pl-9 rounded-xl ${
                        registrationErrors.email ? "border-red-500" : ""
                      }`}
                    />
                  </div>

                  <FieldError message={registrationErrors.email} />
                </div>

                {/* Registration Password */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">
                    Desired Password *
                  </Label>

                  <Input
                    type="password"
                    value={regPassword}
                    onChange={(e) => {
                      const value = e.target.value;
                      setRegPassword(value);

                      updateRegistrationValidation(
                        "password",
                        {
                          ...getRegistrationValues(),
                          password: value,
                        },
                        ["confirmPassword"],
                      );
                    }}
                    onBlur={() => validateRegistrationField("password")}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    aria-invalid={!!registrationErrors.password}
                    className={`rounded-xl ${
                      registrationErrors.password ? "border-red-500" : ""
                    }`}
                  />

                  <FieldError message={registrationErrors.password} />
                </div>

                {/* Confirm Password */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">
                    Confirm Password *
                  </Label>

                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => {
                      const value = e.target.value;
                      setConfirmPassword(value);

                      updateRegistrationValidation("confirmPassword", {
                        ...getRegistrationValues(),
                        confirmPassword: value,
                      });
                    }}
                    onBlur={() => validateRegistrationField("confirmPassword")}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    aria-invalid={!!registrationErrors.confirmPassword}
                    className={`rounded-xl ${
                      registrationErrors.confirmPassword ? "border-red-500" : ""
                    }`}
                  />

                  <FieldError message={registrationErrors.confirmPassword} />
                </div>

                {/* Education Board */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Education Board *</Label>

                  <Select
                    value={board}
                    onValueChange={(value) => {
                      setBoard(value);

                      updateRegistrationValidation("board", {
                        ...getRegistrationValues(),
                        board: value,
                      });
                    }}
                  >
                    <SelectTrigger
                      aria-invalid={!!registrationErrors.board}
                      className={`rounded-xl ${
                        registrationErrors.board ? "border-red-500" : ""
                      }`}
                    >
                      <SelectValue placeholder="Select board" />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="CBSE">CBSE</SelectItem>
                      <SelectItem value="RBSE">RBSE</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>

                  <FieldError message={registrationErrors.board} />
                </div>

                {/* Phone */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Phone</Label>

                  <Input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      const value = e.target.value;
                      setPhone(value);

                      updateRegistrationValidation("phone", {
                        ...getRegistrationValues(),
                        phone: value,
                      });
                    }}
                    onBlur={() => validateRegistrationField("phone")}
                    placeholder="10-digit mobile number"
                    autoComplete="tel"
                    aria-invalid={!!registrationErrors.phone}
                    className={`rounded-xl ${
                      registrationErrors.phone ? "border-red-500" : ""
                    }`}
                  />

                  <FieldError message={registrationErrors.phone} />
                </div>

                {/* Default Language */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">
                    Default Test Language *
                  </Label>

                  <Select
                    value={defaultLanguage}
                    onValueChange={(value: "english" | "hindi") => {
                      setDefaultLanguage(value);

                      updateRegistrationValidation("defaultLanguage", {
                        ...getRegistrationValues(),
                        defaultLanguage: value,
                      });
                    }}
                  >
                    <SelectTrigger
                      aria-invalid={!!registrationErrors.defaultLanguage}
                      className={`rounded-xl ${
                        registrationErrors.defaultLanguage
                          ? "border-red-500"
                          : ""
                      }`}
                    >
                      <SelectValue placeholder="Select language" />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="english">English</SelectItem>
                      <SelectItem value="hindi">Hindi</SelectItem>
                    </SelectContent>
                  </Select>

                  <FieldError message={registrationErrors.defaultLanguage} />
                </div>

                {/* City */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">City</Label>

                  <Input
                    value={city}
                    onChange={(e) => {
                      const value = e.target.value;
                      setCity(value);

                      updateRegistrationValidation("city", {
                        ...getRegistrationValues(),
                        city: value,
                      });
                    }}
                    onBlur={() => validateRegistrationField("city")}
                    placeholder="City"
                    aria-invalid={!!registrationErrors.city}
                    className={`rounded-xl ${
                      registrationErrors.city ? "border-red-500" : ""
                    }`}
                  />

                  <FieldError message={registrationErrors.city} />
                </div>

                {/* State */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">State</Label>

                  <Input
                    value={stateName}
                    onChange={(e) => {
                      const value = e.target.value;
                      setStateName(value);

                      updateRegistrationValidation("state", {
                        ...getRegistrationValues(),
                        state: value,
                      });
                    }}
                    onBlur={() => validateRegistrationField("state")}
                    placeholder="State"
                    aria-invalid={!!registrationErrors.state}
                    className={`rounded-xl ${
                      registrationErrors.state ? "border-red-500" : ""
                    }`}
                  />

                  <FieldError message={registrationErrors.state} />
                </div>

                {/* Address */}
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-bold">Address</Label>

                  <Input
                    value={address}
                    onChange={(e) => {
                      const value = e.target.value;
                      setAddress(value);

                      updateRegistrationValidation("address", {
                        ...getRegistrationValues(),
                        address: value,
                      });
                    }}
                    onBlur={() => validateRegistrationField("address")}
                    placeholder="Full school address"
                    aria-invalid={!!registrationErrors.address}
                    className={`rounded-xl ${
                      registrationErrors.address ? "border-red-500" : ""
                    }`}
                  />

                  <FieldError message={registrationErrors.address} />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Submitting Credentials...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Submit Credentials for Admin Approval
                  </>
                )}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
