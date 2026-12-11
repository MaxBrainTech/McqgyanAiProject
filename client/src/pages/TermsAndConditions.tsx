import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowUp, Check, Scale, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const SUPPORT_EMAIL = "mcqgyaanai@gmail.com";

const TOC_ITEMS = [
  { id: "accept", label: "Accepting these Terms", labelHi: "इन शर्तों को स्वीकार करना" },
  { id: "service", label: "About the service", labelHi: "सेवा के बारे में" },
  { id: "eligibility", label: "Eligibility & minors", labelHi: "पात्रता और नाबालिग" },
  { id: "accounts", label: "Your account", labelHi: "आपका खाता" },
  { id: "pricing", label: "Free access & paid plans", labelHi: "निःशुल्क और पेड प्लान" },
  { id: "refunds", label: "Cancellation & refunds", labelHi: "रद्दीकरण और रिफंड" },
  { id: "no-guarantee", label: "No guarantee of exam results", labelHi: "परीक्षा परिणाम की कोई गारंटी नहीं" },
  { id: "affiliation", label: "No affiliation with CBSE/NCERT", labelHi: "CBSE/NCERT से कोई संबद्धता नहीं" },
  { id: "ai", label: "AI features & accuracy", labelHi: "AI सुविधाएँ और सटीकता" },
  { id: "teachers", label: "Teachers & schools", labelHi: "शिक्षक और स्कूल" },
  { id: "conduct", label: "Acceptable use", labelHi: "स्वीकार्य उपयोग" },
  { id: "user-content", label: "Your content", labelHi: "आपकी सामग्री" },
  { id: "our-ip", label: "Our content & IP", labelHi: "हमारी सामग्री और बौद्धिक संपदा" },
  { id: "privacy", label: "Privacy", labelHi: "गोपनीयता" },
  { id: "availability", label: "Service availability", labelHi: "सेवा उपलब्धता" },
  { id: "third-party", label: "Third-party services", labelHi: "तृतीय-पक्ष सेवाएँ" },
  { id: "warranty", label: "Disclaimer of warranties", labelHi: "वारंटी अस्वीकरण" },
  { id: "liability", label: "Limitation of liability", labelHi: "दायित्व की सीमा" },
  { id: "indemnity", label: "Indemnity", labelHi: "क्षतिपूर्ति" },
  { id: "termination", label: "Suspension & termination", labelHi: "निलंबन और समाप्ति" },
  { id: "law", label: "Governing law & disputes", labelHi: "लागू कानून और विवाद" },
  { id: "grievance", label: "Grievance redressal", labelHi: "शिकायत निवारण" },
  { id: "changes", label: "Changes to these Terms", labelHi: "इन शर्तों में बदलाव" },
  { id: "general", label: "General terms", labelHi: "सामान्य शर्तें" },
  { id: "contact", label: "Contact us", labelHi: "संपर्क करें" },
];

export default function TermsAndConditions() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isHi = i18n.language?.toLowerCase().startsWith("hi");
  const [activeId, setActiveId] = useState<string>("accept");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const tocCardRef = useRef<HTMLDivElement | null>(null);
  const tocItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 600);

      const offset = 160;
      let currentId = TOC_ITEMS[0].id;
      for (const item of TOC_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= offset) {
          currentId = item.id;
        }
      }
      setActiveId(currentId);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const container = tocCardRef.current;
    const activeEl = tocItemRefs.current[activeId];
    if (!container || !activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    const padding = 16;

    if (itemRect.top < containerRect.top + padding) {
      container.scrollTo({
        top: container.scrollTop - (containerRect.top + padding - itemRect.top),
        behavior: "smooth",
      });
    } else if (itemRect.bottom > containerRect.bottom - padding) {
      container.scrollTo({
        top: container.scrollTop + (itemRect.bottom - containerRect.bottom + padding),
        behavior: "smooth",
      });
    }
  }, [activeId]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveId(id);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white py-14 sm:py-16">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />

        <div className="container relative mx-auto max-w-6xl px-4 sm:px-6">
          <Badge className="mb-4 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-blue-100 hover:bg-white/15">
            <Scale className="mr-1.5 h-3.5 w-3.5" />
            {isHi ? "कानूनी" : "Legal"}
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            {isHi ? "नियम एवं शर्तें (Terms & Conditions)" : "Terms & Conditions"}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-blue-100/90 sm:text-lg leading-relaxed">
            {isHi
              ? "MCQGyaan AI का उपयोग करने के नियम। ये छात्रों, माता-पिता, शिक्षकों और स्कूलों पर लागू होते हैं। कृपया इन्हें ध्यान से पढ़ें।"
              : "The rules for using MCQGyaan AI. They apply to students, parents, teachers and schools. Please read them carefully. Parents, please read them with your child."}
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-blue-100/80">
            <span>
              {isHi ? "अंतिम अपडेट: " : "Last updated: "}
              <strong className="text-white">
                {isHi ? "11 दिसंबर 2026" : "11 December 2026"}
              </strong>
            </span>
            <span>
              {isHi ? "प्रभावी तिथि: " : "Effective from: "}
              <strong className="text-white">
                {isHi ? "11 दिसंबर 2026" : "11 December 2026"}
              </strong>
            </span>
            <span>
              {isHi ? "संचालक: " : "Operated by: "}
              <strong className="text-white">MaxBrain Tech</strong>
            </span>
          </div>
        </div>
      </section>

      {/* Main Layout */}
      <div className="container mx-auto max-w-6xl px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr] lg:items-start">
          {/* Table of Contents */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <Card
              ref={tocCardRef}
              className="rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700"
            >
              <h2 className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {isHi ? "विषय-सूची" : "Contents"}
              </h2>
              <ol className="space-y-0.5 text-xs">
                {TOC_ITEMS.map((item, idx) => {
                  const isActive = activeId === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        ref={(el) => {
                          tocItemRefs.current[item.id] = el;
                        }}
                        type="button"
                        onClick={() => scrollToSection(item.id)}
                        className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                          isActive
                            ? "bg-primary/10 font-semibold text-primary"
                            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        }`}
                      >
                        <span className="w-4 shrink-0 tabular-nums text-muted-foreground/75">
                          {idx + 1}.
                        </span>
                        <span className="leading-snug">
                          {isHi ? item.labelHi : item.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </Card>
          </aside>

          {/* Terms Article */}
          <article className="min-w-0 space-y-5">
            {/* Terms at a glance */}
            <Card className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-md dark:border-slate-800 dark:bg-slate-900/95">
              <h2 className="text-xl sm:text-2xl font-bold">
                {isHi ? "संक्षेप में नियम (Terms at a glance)" : "Terms at a glance"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {isHi
                  ? "सरल भाषा में संक्षिप्त सारांश। कानूनी रूप से नीचे दिए गए पूर्ण नियम लागू होते हैं।"
                  : "A short summary in plain language. The full Terms below are what legally apply."}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        MCQGyaan AI एक{" "}
                        <strong>मॉक टेस्ट और अभ्यास उपकरण</strong> है। यह कोई
                        परीक्षा बोर्ड नहीं है।
                      </>
                    ) : (
                      <>
                        MCQGyaan AI is a{" "}
                        <strong>mock test and practice tool</strong>. It is not
                        an exam board.
                      </>
                    ),
                  },
                  {
                    ok: false,
                    text: isHi ? (
                      <>
                        हम <strong>गारंटी नहीं देते</strong> कि आप पास होंगे या
                        आपको कोई विशेष अंक, ग्रेड या रैंक मिलेगी।
                      </>
                    ) : (
                      <>
                        We <strong>do not guarantee</strong> that you will pass
                        or get any marks, grade or rank.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        18 वर्ष से कम आयु के छात्र इसे{" "}
                        <strong>केवल माता-पिता या स्कूल की अनुमति से</strong>{" "}
                        उपयोग कर सकते हैं।
                      </>
                    ) : (
                      <>
                        Students under 18 may use it{" "}
                        <strong>
                          only with a parent&apos;s or school&apos;s permission
                        </strong>
                        .
                      </>
                    ),
                  },
                  {
                    ok: false,
                    text: isHi ? (
                      <>
                        नकल करना, खाता साझा करना, प्रश्न बैंक कॉपी करना या
                        हानिकारक सामग्री अपलोड करना मना है।
                      </>
                    ) : (
                      <>
                        No cheating, account sharing, copying our question bank,
                        or uploading harmful content.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        प्रश्न बैंक <strong>छात्रों के लिए निःशुल्क</strong> है।
                        किसी भी पेड प्लान की पूरी कीमत भुगतान से पहले दिखाई
                        जाती है।
                      </>
                    ) : (
                      <>
                        The question bank is <strong>free for students</strong>.
                        Any paid plan shows its full price before you pay.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        AI सामग्री में त्रुटियाँ हो सकती हैं।{" "}
                        <strong>अपनी पाठ्यपुस्तक या शिक्षक से जाँच करें</strong>{" "}
                        और त्रुटि रिपोर्ट करें।
                      </>
                    ) : (
                      <>
                        AI content can have mistakes.{" "}
                        <strong>Check with your textbook or teacher</strong> and
                        report errors.
                      </>
                    ),
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border bg-muted/25 p-3.5 text-sm text-muted-foreground"
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        item.ok
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                      }`}
                    >
                      {item.ok ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <X className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span className="leading-snug [&>strong]:text-foreground">
                      {item.text}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Section 1 */}
            <Card
              id="accept"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  1
                </Badge>
                <span>Accepting these Terms</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                These Terms &amp; Conditions (&quot;
                <strong className="text-foreground">Terms</strong>&quot;) form a
                binding agreement between you and{" "}
                <strong className="text-foreground">MaxBrain Tech</strong>{" "}
                (&quot;<strong className="text-foreground">we</strong>&quot;,
                &quot;<strong className="text-foreground">us</strong>&quot;,
                &quot;<strong className="text-foreground">our</strong>&quot;),
                for the use of{" "}
                <strong className="text-foreground">MCQGyaan AI</strong> at{" "}
                <a
                  href="https://mcqgyaanai.maxbraintech.com/"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  mcqgyaanai.maxbraintech.com
                </a>{" "}
                and any related apps and services (the &quot;
                <strong className="text-foreground">Platform</strong>&quot;).
              </p>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                These Terms are an electronic record under the Information
                Technology Act, 2000 and the rules made under it, and do not
                require a physical or digital signature. By creating an account,
                clicking &quot;I agree&quot;, or using the Platform, you accept
                these Terms, our{" "}
                <button
                  type="button"
                  onClick={() => navigate("/privacy")}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Privacy Policy
                </button>{" "}
                and any additional terms shown for specific features or plans.{" "}
                <strong className="text-foreground">
                  If you do not agree, please do not use the Platform.
                </strong>
              </p>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">
                <strong className="text-amber-800 dark:text-amber-300">
                  In simple words:{" "}
                </strong>
                By using MCQGyaan AI, you (and your parent, if you are under 18)
                agree to follow these rules.
              </div>
            </Card>

            {/* Section 2 */}
            <Card
              id="service"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  2
                </Badge>
                <span>About the service</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                MCQGyaan AI is an online learning and assessment tool for CBSE
                Class VI–X. It includes:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  a free question bank of more than 2.5 lakh questions,
                  chapter-wise mock tests, instant results and AI explanations
                  for students;
                </li>
                <li>
                  the AI{" "}
                  <strong className="text-foreground">
                    Answer Sheet Evaluator
                  </strong>
                  , which gives feedback on uploaded images of written answer
                  sheets;
                </li>
                <li>
                  an AI MCQ paper generator, custom tests and online exam tools
                  for teachers; and
                </li>
                <li>assessment tools for schools and institutions.</li>
              </ul>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                The Platform is a{" "}
                <strong className="text-foreground">
                  practice, self-assessment and teaching-support tool only
                </strong>
                . It does not conduct board, school, competitive or entrance
                examinations. It does not issue official marks, results or
                certificates.
              </p>
            </Card>

            {/* Section 3 */}
            <Card
              id="eligibility"
              className="scroll-mt-24 rounded-2xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-6 shadow-sm space-y-3 dark:border-indigo-900/60 dark:from-slate-900 dark:to-indigo-950/20"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  3
                </Badge>
                <span>Eligibility and use by minors</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Under the Indian Contract Act, 1872, a person under 18 years of
                age cannot enter into a binding contract. Therefore:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">Students under 18</strong>{" "}
                  may use the Platform only (a) after their{" "}
                  <strong className="text-foreground">
                    parent or lawful guardian
                  </strong>{" "}
                  has read and accepted these Terms on the student&apos;s behalf
                  and given verifiable consent as described in our Privacy
                  Policy, or (b) through an account created by their{" "}
                  <strong className="text-foreground">school</strong>, which has
                  obtained the necessary parental consent.
                </li>
                <li>
                  A parent or guardian who accepts these Terms is responsible
                  for the child&apos;s use of the Platform. This includes
                  supervising use and ensuring the child follows these Terms.
                </li>
                <li>
                  <strong className="text-foreground">
                    Teachers, parents and school representatives
                  </strong>{" "}
                  must be at least 18 years old and legally able to enter into
                  a contract.
                </li>
                <li>
                  A person accepting these Terms on behalf of a school or
                  institution confirms that they are authorised to bind that
                  organisation.
                </li>
              </ul>
              <p className="text-sm sm:text-base text-muted-foreground">
                We may ask for information to confirm eligibility or consent. We
                may suspend accounts where eligibility or consent cannot be
                confirmed.
              </p>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">
                <strong className="text-amber-800 dark:text-amber-300">
                  In simple words:{" "}
                </strong>
                If you are under 18, your parent or school must agree to these
                rules for you before you use MCQGyaan AI.
              </div>
            </Card>

            {/* Section 4 */}
            <Card
              id="accounts"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  4
                </Badge>
                <span>Your account</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  Give true, accurate and complete information when you
                  register, and keep it up to date.
                </li>
                <li>
                  Each account is for{" "}
                  <strong className="text-foreground">one person only</strong>.
                  Do not share your login, and do not let anyone else take tests
                  on your account.
                </li>
                <li>
                  Keep your password confidential. You are responsible for
                  activity on your account, unless the activity results from our
                  own failure to keep the Platform secure.
                </li>
                <li>
                  Tell us immediately at{" "}
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    {SUPPORT_EMAIL}
                  </a>{" "}
                  if you suspect unauthorised use of your account.
                </li>
                <li>
                  Do not create accounts using false identities, or create
                  multiple accounts to misuse free features.
                </li>
              </ul>
            </Card>

            {/* Section 5 */}
            <Card
              id="pricing"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  5
                </Badge>
                <span>Free access and paid plans</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">
                    Free for students:
                  </strong>{" "}
                  practice with the question bank is currently provided free of
                  charge to students.
                </li>
                <li>
                  <strong className="text-foreground">Paid plans:</strong> some
                  features for teachers, schools or institutions may be offered
                  under paid plans. Before you pay, we will clearly show the
                  price, applicable taxes (including GST), validity period,
                  features included, and the cancellation and refund terms.
                  There are no hidden charges.
                </li>
                <li>
                  <strong className="text-foreground">Payments</strong> are
                  processed by authorised third-party payment gateways. We do
                  not store your card, UPI or net-banking credentials.
                </li>
                <li>
                  <strong className="text-foreground">Renewals:</strong> a plan
                  renews automatically only if you have clearly chosen
                  auto-renewal at the time of purchase. You can turn it off at
                  any time before the next billing date.
                </li>
                <li>
                  <strong className="text-foreground">Changes:</strong> we may
                  change features, introduce paid plans, or change prices in the
                  future. Price changes do not affect a plan you have already
                  paid for during its current term. We will give notice before
                  any change applies to you.
                </li>
                <li>
                  We do not charge students or parents for anything without
                  their clear, informed choice to pay.
                </li>
              </ul>
            </Card>

            {/* Section 6 */}
            <Card
              id="refunds"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  6
                </Badge>
                <span>Cancellation and refunds</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  You may cancel a paid plan at any time from your account or by
                  writing to{" "}
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                  . Unless you choose otherwise, cancellation stops future
                  renewals, and you keep access until the end of the period
                  already paid for.
                </li>
                <li>
                  Refund requests made within 7 days of the first purchase of a
                  plan will be considered under our Refund Policy. Approved
                  refunds are made to the original payment method within 7–10
                  working days.
                </li>
                <li>
                  If you were charged incorrectly, or a paid feature was not
                  delivered as described, contact us and we will correct it or
                  give a refund.
                </li>
                <li>
                  Free features involve no payment, so no refund applies to
                  them.
                </li>
                <li>
                  Nothing in these Terms limits your rights under the Consumer
                  Protection Act, 2019.
                </li>
              </ul>
            </Card>

            {/* Section 7 */}
            <Card
              id="no-guarantee"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  7
                </Badge>
                <span>No guarantee of exam results</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                <strong className="text-foreground">
                  We do not guarantee, promise or commit to any academic
                  outcome.
                </strong>{" "}
                This includes passing or failing any examination, marks, grades,
                percentages, ranks, admissions or scholarships.
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  Scores, analysis and AI feedback on the Platform are for
                  practice and self-assessment only. They are{" "}
                  <strong className="text-foreground">not a prediction</strong>{" "}
                  of results in any real examination.
                </li>
                <li>
                  Actual results depend on many factors outside our control,
                  including the student&apos;s preparation, the actual question
                  paper, marking schemes and exam conditions.
                </li>
                <li>
                  Decisions about a student&apos;s studies remain the
                  responsibility of the student, their parents or guardians, and
                  their teachers.
                </li>
              </ul>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">
                <strong className="text-amber-800 dark:text-amber-300">
                  In simple words:{" "}
                </strong>
                MCQGyaan AI helps you practise, but it cannot promise you will
                pass or score well. Your real exam result depends on you and the
                real exam.
              </div>
            </Card>

            {/* Section 8 */}
            <Card
              id="affiliation"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  8
                </Badge>
                <span>No affiliation with CBSE, NCERT or the Government</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                MCQGyaan AI and its operator are independent. They are{" "}
                <strong className="text-foreground">
                  not affiliated with, authorised, sponsored or endorsed by
                </strong>{" "}
                the Central Board of Secondary Education (CBSE), the National
                Council of Educational Research and Training (NCERT), any State
                Board, or any government authority. References to CBSE or NCERT
                describe only the syllabus our content refers to. All trademarks
                belong to their respective owners.
              </p>
            </Card>

            {/* Section 9 */}
            <Card
              id="ai"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  9
                </Badge>
                <span>AI features and accuracy of content</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  Questions, answer keys, explanations, generated papers and
                  Answer Sheet Evaluator feedback may be produced partly or
                  wholly by artificial intelligence.{" "}
                  <strong className="text-foreground">
                    AI can make mistakes
                  </strong>
                  , including wrong answers, unclear questions or inaccurate
                  explanations.
                </li>
                <li>
                  All content is provided for educational practice. Students
                  should cross-check important information with NCERT textbooks
                  or their teachers.
                </li>
                <li>
                  <strong className="text-foreground">
                    Teachers must review
                  </strong>{" "}
                  every AI-generated question and answer key before using it
                  with students. The teacher or school is responsible for the
                  final paper.
                </li>
                <li>
                  Answer Sheet Evaluator feedback and scores are{" "}
                  <strong className="text-foreground">indicative only</strong>.
                  They are not official marking, and board or school examiners
                  may assess differently.
                </li>
                <li>
                  Please report errors using the in-app option (where
                  available) or by email. We will review reports and correct
                  verified errors within a reasonable time.
                </li>
              </ul>
            </Card>

            {/* Section 10 */}
            <Card
              id="teachers"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  10
                </Badge>
                <span>Additional terms for teachers and schools</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  The teacher or school that creates or conducts a test is
                  responsible for its content, its fairness, supervision or
                  invigilation, the weight given to its results, and
                  communication with students and parents.
                </li>
                <li>
                  Schools that create student accounts must obtain the
                  verifiable consent of parents where required by law. They must
                  use student data only for educational purposes, as described in
                  our Privacy Policy and any agreement between us.
                </li>
                <li>
                  Teachers may view and use student results only for teaching
                  and assessment. They may not download, share or use student
                  data for any other purpose.
                </li>
                <li>
                  Online tests taken without supervision cannot be made fully
                  cheat-proof. We do not guarantee the integrity of tests taken
                  on students&apos; own devices.
                </li>
                <li>
                  School and institutional plans may be governed by a separate
                  written agreement. If that agreement conflicts with these
                  Terms, the agreement prevails for that school.
                </li>
              </ul>
            </Card>

            {/* Section 11 */}
            <Card
              id="conduct"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  11
                </Badge>
                <span>Acceptable use</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                In line with the Information Technology (Intermediary Guidelines
                and Digital Media Ethics Code) Rules, 2021, you must not host,
                upload, share or transmit any content that:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-sm sm:text-base text-muted-foreground">
                <li>
                  belongs to another person and to which you have no right;
                </li>
                <li>
                  is obscene, pornographic, paedophilic, invasive of
                  another&apos;s privacy, harassing, defamatory, or insulting or
                  harassing on the basis of gender, religion, caste or race;
                </li>
                <li>is harmful to children;</li>
                <li>
                  infringes any patent, trademark, copyright or other
                  proprietary right;
                </li>
                <li>
                  deceives or misleads, or knowingly spreads false or misleading
                  information;
                </li>
                <li>impersonates another person;</li>
                <li>
                  threatens the unity, integrity, defence, security or
                  sovereignty of India, friendly relations with foreign States,
                  or public order;
                </li>
                <li>
                  contains software viruses or any code designed to interrupt,
                  destroy or limit any computer resource; or
                </li>
                <li>violates any law in force in India.</li>
              </ul>
              <p className="text-sm sm:text-base text-muted-foreground">
                You also must not:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-sm sm:text-base text-muted-foreground">
                <li>
                  use the Platform to cheat in, or to help others cheat in, any
                  real or official examination;
                </li>
                <li>
                  share your account, or take a test on someone else&apos;s
                  behalf;
                </li>
                <li>
                  copy, scrape, crawl, bulk-download, or use bots to extract
                  questions, answers or other content;
                </li>
                <li>
                  reverse-engineer, decompile, hack, overload or disrupt the
                  Platform, or bypass its security or usage limits;
                </li>
                <li>
                  resell, sublicense or commercially exploit the Platform or its
                  content without our written permission; or
                </li>
                <li>
                  bully, threaten or harass any student, teacher or staff
                  member.
                </li>
              </ul>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">
                <strong className="text-amber-800 dark:text-amber-300">
                  In simple words:{" "}
                </strong>
                Be honest and kind. Don&apos;t cheat, don&apos;t share your
                login, don&apos;t copy our questions, and don&apos;t upload
                anything hurtful or illegal.
              </div>
            </Card>

            {/* Section 12 */}
            <Card
              id="user-content"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  12
                </Badge>
                <span>Your content</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  &quot;<strong className="text-foreground">Your content</strong>
                  &quot; means anything you upload or create on the Platform.
                  This includes answer sheet images, question paper images,
                  questions and tests written by teachers, and messages to
                  support.
                </li>
                <li>
                  <strong className="text-foreground">
                    You keep ownership
                  </strong>{" "}
                  of your original content. You give us a non-exclusive,
                  royalty-free licence to store, copy, display and process it,
                  including with AI service providers acting for us. This licence
                  is only to provide the Platform to you and to the people you
                  choose to share it with, such as your students. It ends when
                  your content is deleted, except for copies we must keep by
                  law.
                </li>
                <li>
                  You confirm that you have the right to upload your content,
                  and that it does not break these Terms or any law. Teachers
                  should not upload copyrighted material, such as pages from
                  paid guidebooks, unless they have permission.
                </li>
                <li>
                  We may remove or disable access to any content that breaks
                  these Terms or the law, including when we receive a valid
                  complaint or a lawful order.
                </li>
              </ul>
            </Card>

            {/* Section 13 */}
            <Card
              id="our-ip"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  13
                </Badge>
                <span>Our content and intellectual property</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  The Platform, its software, design, logos, the name
                  &quot;MCQGyaan AI&quot;, the question bank, explanations and
                  other content we provide are owned by or licensed to us. They
                  are protected under the Copyright Act, 1957, the Trade Marks
                  Act, 1999 and other laws.
                </li>
                <li>
                  We grant you a limited, personal, non-exclusive,
                  non-transferable and revocable licence to use the Platform for{" "}
                  <strong className="text-foreground">
                    non-commercial educational purposes
                  </strong>
                  . Teachers may use papers generated on the Platform with their
                  own students.
                </li>
                <li>
                  You may not copy, reproduce, republish, sell or distribute our
                  question bank or content, in whole or in substantial part, or
                  use it to build a competing product, without our written
                  permission.
                </li>
                <li>
                  If you believe content on the Platform infringes your
                  copyright or other rights, write to our Grievance Officer
                  (Section 22) with details of the work and where it appears. We
                  will act on valid complaints as required by law.
                </li>
              </ul>
            </Card>

            {/* Section 14 */}
            <Card
              id="privacy"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  14
                </Badge>
                <span>Privacy</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Our{" "}
                <button
                  type="button"
                  onClick={() => navigate("/privacy")}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Privacy Policy
                </button>{" "}
                explains how we collect, use, protect and delete personal data,
                especially children&apos;s data, under Indian law. It forms part
                of these Terms.
              </p>
            </Card>

            {/* Section 15 */}
            <Card
              id="availability"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  15
                </Badge>
                <span>Service availability and changes</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  We aim to keep the Platform available and working well, but we
                  do not guarantee uninterrupted or error-free service.
                  Maintenance, updates, internet outages or technical problems
                  may sometimes interrupt it.
                </li>
                <li>
                  We are not responsible for tests, answers or uploads lost
                  because of problems with the user&apos;s own device, browser
                  or internet connection.
                </li>
                <li>
                  We may add, change, suspend or remove features or content to
                  improve the Platform or to comply with law. If we discontinue
                  a paid feature during a paid term, we will offer a fair
                  alternative or a pro-rata refund.
                </li>
              </ul>
            </Card>

            {/* Section 16 */}
            <Card
              id="third-party"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  16
                </Badge>
                <span>Third-party services and links</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                The Platform may use or link to third-party services, such as
                payment gateways, sign-in providers or external websites. Their
                own terms and privacy policies apply to them, and we are not
                responsible for their content or practices.
              </p>
            </Card>

            {/* Section 17 */}
            <Card
              id="warranty"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  17
                </Badge>
                <span>Disclaimer of warranties</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                To the maximum extent permitted by law, the Platform and all
                content are provided on an{" "}
                <strong className="text-foreground">
                  &quot;as is&quot; and &quot;as available&quot;
                </strong>{" "}
                basis. We make no warranty, express or implied, that the content
                is complete, error-free or up to date with every syllabus
                change. We also make no warranty that the Platform will meet
                every requirement, or that using it will lead to any particular
                result. Nothing in this section affects any guarantee or right
                you have under the Consumer Protection Act, 2019 that cannot be
                excluded.
              </p>
            </Card>

            {/* Section 18 */}
            <Card
              id="liability"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  18
                </Badge>
                <span>Limitation of liability</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                To the maximum extent permitted by applicable law:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  We will not be liable for any indirect, incidental, special or
                  consequential loss. This includes loss arising from
                  examination results, academic or career decisions, reliance on
                  any question, answer, explanation or AI feedback, or how a
                  teacher or school designs, conducts or uses a test or its
                  results.
                </li>
                <li>
                  Our total liability to you for all claims relating to the
                  Platform will not exceed the{" "}
                  <strong className="text-foreground">higher of</strong> (a) the
                  amount you paid us in the 12 months before the claim arose, or
                  (b) ₹1,000.
                </li>
                <li>
                  Nothing in these Terms limits or excludes liability that
                  cannot be limited or excluded by law, including liability for
                  fraud, or for gross negligence or wilful misconduct.
                </li>
              </ul>
            </Card>

            {/* Section 19 */}
            <Card
              id="indemnity"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  19
                </Badge>
                <span>Indemnity</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                You agree to compensate us for reasonable losses, claims and
                costs (including reasonable legal fees) caused by your breach of
                these Terms, misuse of the Platform, or content you upload that
                infringes another person&apos;s rights or breaks the law. For a
                child user, this responsibility rests with the parent or
                guardian who accepted these Terms. For school accounts, it rests
                with the school, to the extent the breach was caused by the
                school or its staff. This does not apply where the loss was
                caused by our own fault.
              </p>
            </Card>

            {/* Section 20 */}
            <Card
              id="termination"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  20
                </Badge>
                <span>Suspension and termination</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  You may stop using the Platform and delete your account at any
                  time. A parent may close a child&apos;s account at any time.
                </li>
                <li>
                  We may suspend or terminate an account, or remove content, if
                  a user seriously or repeatedly breaks these Terms, if we are
                  required to by law, or to protect students, other users or the
                  Platform. Where reasonable, we will give notice and a chance
                  to respond, except in urgent cases or where the law does not
                  allow it.
                </li>
                <li>
                  If we terminate a paid account without your fault, we will
                  refund the unused part of the fee.
                </li>
                <li>
                  Sections that by their nature should survive termination
                  continue to apply. These include Sections 7, 8, 13, 17, 18, 19
                  and 21.
                </li>
              </ul>
            </Card>

            {/* Section 21 */}
            <Card
              id="law"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  21
                </Badge>
                <span>Governing law and disputes</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>These Terms are governed by the laws of India.</li>
                <li>
                  If a dispute arises, please contact us first. We will try in
                  good faith to resolve it within 30 days.
                </li>
                <li>
                  Subject to the rights below, the courts at Jaipur, Rajasthan,
                  India shall have exclusive jurisdiction.
                </li>
                <li>
                  If you are a consumer, nothing in these Terms affects your
                  right to approach the appropriate Consumer Disputes Redressal
                  Commission under the Consumer Protection Act, 2019. You may
                  also contact the National Consumer Helpline (1915). Rights
                  relating to personal data may also be raised with the Data
                  Protection Board of India.
                </li>
              </ul>
            </Card>

            {/* Section 22 */}
            <Card
              id="grievance"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  22
                </Badge>
                <span>Grievance redressal</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                In accordance with the Information Technology Act, 2000 and the
                rules made under it, and the Consumer Protection (E-Commerce)
                Rules, 2020, our Grievance Officer details are:
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">Organisation</p>
                  <p className="text-muted-foreground">MaxBrain Tech</p>
                </div>
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">Email</p>
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                </div>
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">Phone</p>
                  <a
                    href="tel:+919950143179"
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    +91 99501 43179
                  </a>
                </div>
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">Location</p>
                  <p className="text-muted-foreground">
                    Jaipur, Rajasthan, India
                  </p>
                </div>
              </div>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">
                    Complaints about content
                  </strong>{" "}
                  on the Platform will be acknowledged within 24 hours and
                  resolved within 15 days. Content complaints that need urgent
                  action, such as content harmful to children, will be acted on
                  faster as required by law.
                </li>
                <li>
                  <strong className="text-foreground">
                    Consumer complaints
                  </strong>
                  , such as complaints about payments, refunds or service
                  quality, will be acknowledged within 48 hours and resolved
                  within one month.
                </li>
                <li>
                  <strong className="text-foreground">
                    Privacy and personal data requests
                  </strong>{" "}
                  are handled as described in our{" "}
                  <button
                    type="button"
                    onClick={() => navigate("/privacy")}
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    Privacy Policy
                  </button>
                  .
                </li>
              </ul>
            </Card>

            {/* Section 23 */}
            <Card
              id="changes"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  23
                </Badge>
                <span>Changes to these Terms</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                We may update these Terms when our services or the law change.
                The &quot;Last updated&quot; date at the top shows the latest
                version. For significant changes, we will notify users, and the
                parents of child users, by email or an in-app message at least
                15 days before the changes take effect, unless a change is
                required sooner by law. If you continue to use the Platform
                after changes take effect, you accept the updated Terms. If you
                do not agree, you may close your account. If you close a paid
                plan for this reason, we will refund the unused portion of its
                fee.
              </p>
            </Card>

            {/* Section 24 */}
            <Card
              id="general"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  24
                </Badge>
                <span>General terms</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">Entire agreement:</strong>{" "}
                  these Terms, the Privacy Policy and any plan-specific terms
                  form the whole agreement between you and us about the
                  Platform.
                </li>
                <li>
                  <strong className="text-foreground">Severability:</strong> if
                  any part of these Terms is found invalid, the rest stays in
                  force.
                </li>
                <li>
                  <strong className="text-foreground">No waiver:</strong> if we
                  do not enforce a right immediately, we have not given it up.
                </li>
                <li>
                  <strong className="text-foreground">Assignment:</strong> you
                  may not transfer your rights under these Terms. We may
                  transfer them as part of a merger, acquisition or sale of
                  business, and we will give notice. Your rights under these
                  Terms and the Privacy Policy continue after any such transfer.
                </li>
                <li>
                  <strong className="text-foreground">Force majeure:</strong> we
                  are not responsible for delays or failures caused by events
                  beyond our reasonable control. Examples include natural
                  disasters, epidemics, government action, or widespread
                  internet or power failures.
                </li>
                <li>
                  <strong className="text-foreground">Notices:</strong> we may
                  send notices to your registered email or mobile number, or
                  through the Platform. You may send notices to the contact
                  details in Section 25.
                </li>
                <li>
                  <strong className="text-foreground">Language:</strong> these
                  Terms may be provided in Hindi and other languages for
                  convenience. If there is any conflict between versions, the
                  English version prevails.
                </li>
                <li>
                  <strong className="text-foreground">FAQs:</strong> our{" "}
                  <button
                    type="button"
                    onClick={() => navigate("/faqs")}
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    FAQs
                  </button>{" "}
                  are a simplified summary. If they conflict with these Terms,
                  these Terms prevail.
                </li>
              </ul>
            </Card>

            {/* Section 25 */}
            <Card
              id="contact"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  25
                </Badge>
                <span>Contact us</span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">Support</p>
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                </div>
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">Company</p>
                  <p className="text-muted-foreground">
                    MaxBrain Tech · Jaipur, Rajasthan, India
                  </p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Please also read our{" "}
                <button
                  type="button"
                  onClick={() => navigate("/privacy")}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  Privacy Policy
                </button>{" "}
                and{" "}
                <button
                  type="button"
                  onClick={() => navigate("/faqs")}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  FAQs
                </button>
                .
              </p>
            </Card>

            <p className="pt-2 text-center text-xs text-muted-foreground">
              © 2026 MaxBrain Tech · MCQGyaan AI is an independent practice
              platform and is not affiliated with CBSE, NCERT or any government
              body.
            </p>
          </article>
        </div>
      </div>

      {showBackToTop && (
        <button
          type="button"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-6 right-6 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
