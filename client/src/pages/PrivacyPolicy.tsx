import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowUp, Check, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const SUPPORT_EMAIL = "mcqgyaanai@gmail.com";

const TOC_ITEMS = [
  { id: "about", label: "Who we are", labelHi: "हम कौन हैं" },
  { id: "laws", label: "Laws we follow", labelHi: "हम जिन कानूनों का पालन करते हैं" },
  { id: "terms", label: "Key terms", labelHi: "मुख्य शब्द" },
  { id: "collect", label: "Information we collect", labelHi: "हम कौन सी जानकारी एकत्र करते हैं" },
  { id: "children", label: "Children's data & parental consent", labelHi: "बच्चों का डेटा और अभिभावक सहमति" },
  { id: "schools", label: "Schools & teachers", labelHi: "स्कूल और शिक्षक" },
  { id: "use", label: "How we use information", labelHi: "जानकारी का उपयोग कैसे होता है" },
  { id: "ai", label: "AI features & uploaded answer sheets", labelHi: "AI सुविधाएँ और अपलोड उत्तर पुस्तिकाएँ" },
  { id: "share", label: "Who we share data with", labelHi: "डेटा किसके साथ साझा होता है" },
  { id: "transfer", label: "Where data is stored", labelHi: "डेटा कहाँ संग्रहीत होता है" },
  { id: "security", label: "Security & data breaches", labelHi: "सुरक्षा और डेटा उल्लंघन" },
  { id: "retention", label: "How long we keep data", labelHi: "डेटा कब तक रखा जाता है" },
  { id: "rights", label: "Your rights", labelHi: "आपके अधिकार" },
  { id: "cookies", label: "Cookies", labelHi: "कुकीज़ (Cookies)" },
  { id: "grievance", label: "Grievance Officer", labelHi: "शिकायत अधिकारी" },
  { id: "changes", label: "Changes to this policy", labelHi: "इस नीति में बदलाव" },
  { id: "contact", label: "Contact us", labelHi: "संपर्क करें" },
];

export default function PrivacyPolicy() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isHi = i18n.language?.toLowerCase().startsWith("hi");
  const [activeId, setActiveId] = useState<string>("about");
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
            <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
            {isHi ? "कानूनी" : "Legal"}
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            {isHi ? "गोपनीयता नीति (Privacy Policy)" : "Privacy Policy"}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-blue-100/90 sm:text-lg leading-relaxed">
            {isHi
              ? "MCQGyaan AI छात्रों, माता-पिता, शिक्षकों और स्कूलों के व्यक्तिगत डेटा को कैसे एकत्र, उपयोग, सुरक्षित और डिलीट करता है। हमारे कई उपयोगकर्ता बच्चे हैं, इसलिए हम उच्चतम सावधानी बरतते हैं।"
              : "How MCQGyaan AI collects, uses, protects and deletes the personal data of students, parents, teachers and schools. Many of our users are children, so we hold ourselves to a higher standard of care."}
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

          {/* Policy Article */}
          <article className="min-w-0 space-y-5">
            {/* Privacy at a glance */}
            <Card className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-md dark:border-slate-800 dark:bg-slate-900/95">
              <h2 className="text-xl sm:text-2xl font-bold">
                {isHi ? "संक्षेप में गोपनीयता (Privacy at a glance)" : "Privacy at a glance"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {isHi
                  ? "सरल भाषा में संक्षिप्त जानकारी, ताकि छात्र भी आसानी से समझ सकें। पूरी नीति नीचे दी गई है।"
                  : "The short version, written so students can understand it too. The full policy is below."}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        हम केवल वही डेटा लेते हैं जो{" "}
                        <strong>मॉक टेस्ट, AI फीडबैक और ऑनलाइन परीक्षा</strong>{" "}
                        चलाने के लिए जरूरी है।
                      </>
                    ) : (
                      <>
                        We collect only what we need to run{" "}
                        <strong>
                          mock tests, AI feedback and online exams
                        </strong>
                        .
                      </>
                    ),
                  },
                  {
                    ok: false,
                    text: isHi ? (
                      <>
                        हम आपका व्यक्तिगत डेटा <strong>कभी नहीं बेचते</strong>{" "}
                        और बच्चों को <strong>कोई विज्ञापन नहीं</strong> दिखाते।
                      </>
                    ) : (
                      <>
                        We <strong>never sell</strong> your personal data, and
                        we show <strong>no advertising</strong> to children.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        18 वर्ष से कम आयु के छात्र{" "}
                        <strong>माता-पिता या स्कूल की सत्यापित सहमति</strong>{" "}
                        से MCQGyaan AI का उपयोग करते हैं।
                      </>
                    ) : (
                      <>
                        Students under 18 use MCQGyaan AI with{" "}
                        <strong>a parent&apos;s or school&apos;s verifiable consent</strong>
                        .
                      </>
                    ),
                  },
                  {
                    ok: false,
                    text: isHi ? (
                      <>
                        हम विज्ञापन या किसी व्यावसायिक उद्देश्य के लिए{" "}
                        <strong>बच्चों की ट्रैकिंग या प्रोफाइलिंग नहीं</strong>{" "}
                        करते।
                      </>
                    ) : (
                      <>
                        We do <strong>not track or profile children</strong>{" "}
                        for advertising or any commercial purpose.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        आप (या आपके माता-पिता) कभी भी अपना डेटा{" "}
                        <strong>देख, सुधार या डिलीट</strong> कर सकते हैं और{" "}
                        <strong>सहमति वापस</strong> ले सकते हैं।
                      </>
                    ) : (
                      <>
                        You (or your parent) can{" "}
                        <strong>see, correct or delete</strong> your data and{" "}
                        <strong>withdraw consent</strong> at any time.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        अपलोड की गई उत्तर पुस्तिकाएँ{" "}
                        <strong>केवल आपको फीडबैक देने के लिए</strong> उपयोग
                        होती हैं और तय समय पर डिलीट कर दी जाती हैं।
                      </>
                    ) : (
                      <>
                        Uploaded answer sheets are used{" "}
                        <strong>only to give you feedback</strong> and are
                        deleted on a fixed schedule.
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
              id="about"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  1
                </Badge>
                <span>Who we are and what this policy covers</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                <strong className="text-foreground">MCQGyaan AI</strong> (the
                &quot;<strong className="text-foreground">Platform</strong>
                &quot;), available at{" "}
                <a
                  href="https://mcqgyaanai.maxbraintech.com/"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  mcqgyaanai.maxbraintech.com
                </a>
                , is operated by{" "}
                <strong className="text-foreground">MaxBrain Tech</strong>{" "}
                (&quot;<strong className="text-foreground">we</strong>&quot;,
                &quot;<strong className="text-foreground">us</strong>&quot;,
                &quot;<strong className="text-foreground">our</strong>&quot;).
              </p>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                MCQGyaan AI is an online mock test and practice platform for
                CBSE Class VI–X. It offers a free question bank and AI
                explanations for students, an AI MCQ paper generator and online
                exams for teachers, an AI Answer Sheet Evaluator, and assessment
                tools for schools.
              </p>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                This policy applies to everyone who uses the Platform:{" "}
                <strong className="text-foreground">students</strong> (most of
                whom are under 18),{" "}
                <strong className="text-foreground">
                  parents and legal guardians
                </strong>
                , <strong className="text-foreground">teachers</strong>, and{" "}
                <strong className="text-foreground">
                  schools and institutions
                </strong>
                . It should be read together with our Terms of Use and{" "}
                <button
                  type="button"
                  onClick={() => navigate("/faqs")}
                  className="font-medium text-primary underline underline-offset-2"
                >
                  FAQs
                </button>
                . By using the Platform, or allowing your child to use it, you
                confirm that you have read and understood this policy.
              </p>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">
                <strong className="text-amber-800 dark:text-amber-300">
                  In simple words:{" "}
                </strong>
                This page explains what information MCQGyaan AI keeps about you,
                why, and how you can control it.
              </div>
            </Card>

            {/* Section 2 */}
            <Card
              id="laws"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  2
                </Badge>
                <span>Indian laws we follow</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                We process personal data in accordance with the laws of India,
                including:
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    title: "Information Technology Act, 2000",
                    desc: "including Section 43A (reasonable security practices) and Section 72A.",
                  },
                  {
                    title:
                      "IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011",
                    desc: "which continue to apply during the transition to the new law.",
                  },
                  {
                    title: "Digital Personal Data Protection Act, 2023",
                    desc: "including Section 9 on children's personal data.",
                  },
                  {
                    title: "Digital Personal Data Protection Rules, 2025",
                    desc: "which come into force in phases. Most obligations apply from 13 May 2027.",
                  },
                  {
                    title:
                      "IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021",
                    desc: "including the appointment of a Grievance Officer.",
                  },
                  {
                    title: "CERT-In Directions (April 2022)",
                    desc: "on reporting cyber security incidents.",
                  },
                ].map((law) => (
                  <div
                    key={law.title}
                    className="rounded-xl border bg-muted/25 p-3.5 text-sm text-muted-foreground"
                  >
                    <p className="font-semibold text-foreground">{law.title}</p>
                    <p className="mt-0.5">{law.desc}</p>
                  </div>
                ))}
              </div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                We have chosen to follow the standards of the DPDP Act, 2023 and
                the DPDP Rules, 2025, including those on children&apos;s data,{" "}
                <strong className="text-foreground">before</strong> their
                mandatory dates. Where two laws apply, we follow the one that
                gives you greater protection.
              </p>
            </Card>

            {/* Section 3 */}
            <Card
              id="terms"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  3
                </Badge>
                <span>Key terms</span>
              </h2>
              <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">Personal data:</strong>{" "}
                  any data about an individual who can be identified by or in
                  relation to that data.
                </li>
                <li>
                  <strong className="text-foreground">Data Principal:</strong>{" "}
                  the person the personal data belongs to. For a child, this
                  includes the child&apos;s parent or lawful guardian.
                </li>
                <li>
                  <strong className="text-foreground">Child:</strong> a person
                  who has{" "}
                  <strong className="text-foreground">
                    not completed 18 years of age
                  </strong>
                  .
                </li>
                <li>
                  <strong className="text-foreground">Data Fiduciary:</strong>{" "}
                  the person or organisation that decides why and how personal
                  data is processed.
                </li>
                <li>
                  <strong className="text-foreground">Data Processor:</strong>{" "}
                  an organisation that processes personal data on behalf of a
                  Data Fiduciary.
                </li>
                <li>
                  <strong className="text-foreground">
                    Verifiable consent:
                  </strong>{" "}
                  consent from a parent or guardian, given after we have taken
                  reasonable steps to confirm that the person consenting is an
                  identifiable adult.
                </li>
              </ul>
            </Card>

            {/* Section 4 */}
            <Card
              id="collect"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  4
                </Badge>
                <span>Information we collect</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                We collect only the personal data that is necessary for the
                purposes described in this policy.
              </p>

              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/60">
                      <th className="p-3 font-semibold text-foreground">
                        Category
                      </th>
                      <th className="p-3 font-semibold text-foreground">
                        Examples
                      </th>
                      <th className="p-3 font-semibold text-foreground">
                        Why we need it
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-muted-foreground">
                    {[
                      [
                        "Account details",
                        "Name, email address and/or mobile number, password (stored in encrypted/hashed form), role (student, parent, teacher, school)",
                        "Create and secure your account; let you log in",
                      ],
                      [
                        "Academic details",
                        "Class, subject, school name, section (for school accounts)",
                        "Show the right syllabus content; link students to their school or teacher",
                      ],
                      [
                        "Learning and test data",
                        "Tests attempted, answers selected, scores, time taken, results history",
                        "Show results and explanations; let teachers see class results",
                      ],
                      [
                        "Uploaded content",
                        "Answer sheet images and question paper images uploaded to the Answer Sheet Evaluator; questions and papers created by teachers",
                        "Provide AI feedback; save and run teacher tests",
                      ],
                      [
                        "Parent / guardian details",
                        "Parent's name, contact details, relationship to the child, consent record and verification details",
                        "Obtain and record verifiable parental consent",
                      ],
                      [
                        "Technical data",
                        "IP address, device and browser type, log-in times, error logs, language and theme preference",
                        "Security, fraud prevention, fixing problems, legally required logs",
                      ],
                      [
                        "Communications",
                        "Messages and emails you send to our support team",
                        "Answer your questions and complaints",
                      ],
                      [
                        "Payment details (teachers/schools, if any)",
                        "Billing name, invoice details, transaction ID",
                        "Process payments and keep accounting records. Card and UPI details are handled by the payment gateway, not stored by us.",
                      ],
                    ].map(([cat, ex, why]) => (
                      <tr key={cat} className="align-top">
                        <td className="p-3 font-semibold text-foreground">
                          {cat}
                        </td>
                        <td className="p-3">{ex}</td>
                        <td className="p-3">{why}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-sm dark:border-rose-900/60 dark:bg-rose-950/25">
                <h3 className="font-bold text-rose-800 dark:text-rose-300 mb-1.5">
                  What we do not collect
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-rose-900/90 dark:text-rose-200/90">
                  <li>
                    Aadhaar number, biometric data, or financial account
                    passwords.
                  </li>
                  <li>
                    Precise location (GPS), phone contacts, photos from your
                    gallery that you have not chosen to upload, or
                    microphone/camera access in the background.
                  </li>
                  <li>
                    Health, caste, religion or other sensitive information.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">
                <strong className="text-amber-800 dark:text-amber-300">
                  Tip for students:{" "}
                </strong>
                When you photograph an answer sheet, avoid capturing anything
                other than your answers, such as your home address or phone
                number.
              </div>
            </Card>

            {/* Section 5 */}
            <Card
              id="children"
              className="scroll-mt-24 rounded-2xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-6 shadow-sm space-y-3 dark:border-indigo-900/60 dark:from-slate-900 dark:to-indigo-950/20"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  5
                </Badge>
                <span>Children&apos;s data and parental consent</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                MCQGyaan AI is designed for students of Class VI–X, who are
                generally{" "}
                <strong className="text-foreground">
                  between 10 and 16 years old
                </strong>
                . We treat every student account as belonging to a child unless
                the user is verified to be 18 or older.
              </p>

              <h3 className="text-base font-bold pt-2">
                5.1 Verifiable parental consent
              </h3>
              <p className="text-sm sm:text-base text-muted-foreground">
                In line with Section 9 of the DPDP Act, 2023 and Rule 10 of the
                DPDP Rules, 2025:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">
                    Students who sign up directly:
                  </strong>{" "}
                  before we process a child&apos;s personal data beyond what is
                  needed to request consent, we ask for the parent&apos;s or
                  lawful guardian&apos;s details. We then take reasonable steps
                  to verify that the parent is an identifiable adult. We may use
                  reliable identity details we already hold, or a virtual token
                  or verification service issued under Indian law, such as
                  DigiLocker, where available.
                </li>
                <li>
                  <strong className="text-foreground">
                    Students added by a school:
                  </strong>{" "}
                  the school is responsible for obtaining the required consent
                  of parents before creating student accounts (see Section 6).
                </li>
                <li>
                  Until consent is verified, the child&apos;s account may be
                  limited. If we cannot obtain verifiable consent within 7 days,
                  we will delete the data collected during sign-up.
                </li>
                <li>
                  If we learn that a child&apos;s data was collected without
                  valid consent, we will delete it promptly.
                </li>
              </ul>

              <h3 className="text-base font-bold pt-2">
                5.2 Our commitments to children
              </h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  We do <strong className="text-foreground">not</strong> carry
                  out tracking or behavioural monitoring of children, or direct{" "}
                  <strong className="text-foreground">
                    targeted advertising
                  </strong>{" "}
                  at children.
                </li>
                <li>
                  We do <strong className="text-foreground">not</strong> process
                  children&apos;s data in any way that is likely to harm their
                  well-being.
                </li>
                <li>
                  We do <strong className="text-foreground">not sell</strong>{" "}
                  children&apos;s data or share it for marketing.
                </li>
                <li>
                  We do <strong className="text-foreground">not</strong> make
                  student profiles, scores or uploads public, and there is no
                  chat with strangers on the Platform.
                </li>
                <li>
                  Test analytics are used only to show progress to the student,
                  their parent and their own teacher or school.
                </li>
              </ul>

              <h3 className="text-base font-bold pt-2">
                5.3 Parents&apos; rights
              </h3>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                A parent or lawful guardian may at any time ask to see the
                child&apos;s data, correct it, delete it, or{" "}
                <strong className="text-foreground">withdraw consent</strong>.
                Withdrawing consent stops further use of the child&apos;s data
                and closes the account. Data needed to comply with law may be
                kept as explained in Section 12. See Section 13 for how to make
                a request.
              </p>

              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">
                <strong className="text-amber-800 dark:text-amber-300">
                  In simple words:{" "}
                </strong>
                If you are under 18, a parent or your school must agree before
                you use MCQGyaan AI. We never show you ads, never sell your
                information, and your parent can ask us to delete your account
                at any time.
              </div>
            </Card>

            {/* Section 6 */}
            <Card
              id="schools"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  6
                </Badge>
                <span>Schools and teachers</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                When a school or teacher creates student accounts, assigns
                tests, or sees student results:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  The <strong className="text-foreground">school</strong>{" "}
                  decides why the student data is used, for example to run
                  internal tests. To that extent the school acts as the{" "}
                  <strong className="text-foreground">Data Fiduciary</strong>,
                  and we act as its{" "}
                  <strong className="text-foreground">Data Processor</strong>,
                  processing the data only on the school&apos;s instructions and
                  under a written agreement.
                </li>
                <li>
                  The school is responsible for{" "}
                  <strong className="text-foreground">
                    obtaining verifiable parental consent
                  </strong>{" "}
                  where required, informing parents about the use of MCQGyaan
                  AI, and keeping student information accurate.
                </li>
                <li>
                  Teachers may see the results of students in their own classes
                  and of tests they create. They may not download or use student
                  data for any purpose other than teaching and assessment.
                </li>
                <li>
                  Requests from students or parents about school-managed
                  accounts may be passed to the school. We will assist the
                  school in responding.
                </li>
              </ul>
              <p className="text-sm sm:text-base text-muted-foreground">
                For a{" "}
                <strong className="text-foreground">
                  teacher&apos;s own data
                </strong>{" "}
                (name, contact details, content created), we act as the Data
                Fiduciary under this policy.
              </p>
            </Card>

            {/* Section 7 */}
            <Card
              id="use"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  7
                </Badge>
                <span>How we use information</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                We use personal data{" "}
                <strong className="text-foreground">only</strong> for the
                following purposes, and only on the basis of consent or a
                legitimate use permitted under Section 7 of the DPDP Act, 2023:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  To create and manage accounts and verify parental consent.
                </li>
                <li>
                  To provide mock tests, results, AI explanations and Answer
                  Sheet Evaluator feedback.
                </li>
                <li>
                  To let teachers generate papers, conduct online tests and view
                  their students&apos; results.
                </li>
                <li>
                  To provide customer support and respond to grievances.
                </li>
                <li>
                  To maintain security, prevent misuse and fraud, and keep
                  legally required logs.
                </li>
                <li>
                  To improve the Platform, using{" "}
                  <strong className="text-foreground">
                    aggregated or de-identified
                  </strong>{" "}
                  data wherever possible (for example, to find questions that
                  many students get wrong).
                </li>
                <li>
                  To send service messages, such as password resets, test
                  notifications and important changes. We do not send
                  promotional messages to children.
                </li>
                <li>
                  To comply with law, court orders or lawful requests from
                  government authorities.
                </li>
              </ol>
              <p className="text-sm sm:text-base text-muted-foreground">
                If we want to use your data for a new purpose, we will tell you
                first and, where required, ask for fresh consent.
              </p>
            </Card>

            {/* Section 8 */}
            <Card
              id="ai"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  8
                </Badge>
                <span>AI features and uploaded answer sheets</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">
                    AI question generation and explanations
                  </strong>{" "}
                  use syllabus content and test data. They do not require more
                  personal data than your class, subject and answers.
                </li>
                <li>
                  <strong className="text-foreground">
                    Answer Sheet Evaluator:
                  </strong>{" "}
                  you may upload up to 20 images of answer sheets and,
                  optionally, question paper images, together with optional
                  details such as name, class and subject. These are processed{" "}
                  <strong className="text-foreground">
                    only to generate feedback for you
                  </strong>
                  .
                </li>
                <li>
                  AI processing may be carried out by carefully selected{" "}
                  <strong className="text-foreground">
                    third-party AI service providers
                  </strong>{" "}
                  acting on our instructions under contracts that require
                  confidentiality and security. We do not permit them to sell
                  your data or to use it for their own purposes.
                </li>
                <li>
                  AI feedback and scores are{" "}
                  <strong className="text-foreground">indicative only</strong>.
                  They are not used to make any decision that has legal or
                  similarly significant effects on a student. A teacher or
                  parent always remains responsible for academic decisions.
                </li>
                <li>
                  We do not use uploaded answer sheets or children&apos;s
                  personal data to train AI models without separate, explicit
                  consent of the parent.
                </li>
              </ul>
            </Card>

            {/* Section 9 */}
            <Card
              id="share"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  9
                </Badge>
                <span>Who we share data with</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                We{" "}
                <strong className="text-foreground">
                  do not sell, rent or trade
                </strong>{" "}
                personal data. We share it only in these cases:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">
                    Your school or teacher:
                  </strong>{" "}
                  results of tests they assign, and data of students in
                  school-managed accounts.
                </li>
                <li>
                  <strong className="text-foreground">Parents:</strong> a
                  child&apos;s own data and progress, with the parent who gave
                  consent.
                </li>
                <li>
                  <strong className="text-foreground">
                    Service providers (Data Processors):
                  </strong>{" "}
                  cloud hosting, AI processing, email/SMS delivery, analytics
                  and payment gateways. They may process data only on our
                  instructions, under written contracts with security and
                  confidentiality obligations.
                </li>
                <li>
                  <strong className="text-foreground">
                    Legal and safety reasons:
                  </strong>{" "}
                  where required by law, court order, or a lawful request from
                  an authorised government agency, or to protect the safety of a
                  child or others.
                </li>
                <li>
                  <strong className="text-foreground">
                    Business transfer:
                  </strong>{" "}
                  if MCQGyaan AI is merged or acquired, data may pass to the new
                  owner, who must continue to protect it under this policy. We
                  will notify you before this happens.
                </li>
              </ul>
            </Card>

            {/* Section 10 */}
            <Card
              id="transfer"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  10
                </Badge>
                <span>Where data is stored</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Your data is stored on secure cloud servers. Some service
                providers, such as AI processing providers, may process data
                outside India. We transfer personal data outside India only as
                permitted under Indian law. We will not transfer data to any
                country or territory restricted by the Central Government under
                Section 16 of the DPDP Act, 2023, and we require the same level
                of protection wherever the data is processed.
              </p>
            </Card>

            {/* Section 11 */}
            <Card
              id="security"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  11
                </Badge>
                <span>Security and data breaches</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                We use reasonable security practices and procedures, as required
                by Section 43A of the IT Act, 2000 and the DPDP Rules, 2025,
                including:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  Encryption of data in transit (HTTPS/TLS), and encryption or
                  hashing of passwords and sensitive fields.
                </li>
                <li>
                  Role-based access controls, so staff and teachers see only
                  what they need.
                </li>
                <li>
                  Access logs and monitoring to detect unauthorised access.
                </li>
                <li>Regular backups and secure deletion procedures.</li>
                <li>
                  Confidentiality obligations for our staff and contracts with
                  our service providers.
                </li>
              </ul>
              <p className="text-sm sm:text-base text-muted-foreground font-semibold text-foreground">
                If a personal data breach happens, we will:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  inform affected users (and, for children, their parents)
                  without delay, explaining what happened, the likely impact,
                  and the steps we are taking and that you can take;
                </li>
                <li>
                  report the breach to the Data Protection Board of India, with
                  a detailed report within 72 hours of becoming aware of it, as
                  required by the DPDP Rules, 2025;
                </li>
                <li>
                  report cyber security incidents to CERT-In within 6 hours, as
                  required by the CERT-In Directions.
                </li>
              </ul>
              <p className="text-xs sm:text-sm text-muted-foreground">
                No method of transmission or storage is completely secure.
                Please keep your password private and log out on shared devices.
              </p>
            </Card>

            {/* Section 12 */}
            <Card
              id="retention"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  12
                </Badge>
                <span>How long we keep data</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                We keep personal data only for as long as needed for the purpose
                it was collected, then delete it, unless a law requires us to
                keep it longer.
              </p>

              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b bg-muted/60">
                      <th className="p-3 font-semibold text-foreground">Data</th>
                      <th className="p-3 font-semibold text-foreground">
                        How long we keep it
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-muted-foreground">
                    {[
                      [
                        "Account, academic and test data",
                        "While the account is active. If an account is inactive for 2 years, we will notify you at least 48 hours before deletion and then delete it.",
                      ],
                      [
                        "Answer sheet and question paper images",
                        "Deleted within 30 days of upload. The feedback report stays in your account until you delete it.",
                      ],
                      [
                        "Parental consent records",
                        "For as long as the child's account exists, and afterwards as needed to show that consent was obtained.",
                      ],
                      [
                        "Security and processing logs",
                        "At least 1 year, as required by the DPDP Rules, 2025, then deleted.",
                      ],
                      [
                        "Payment and invoice records",
                        "As required by tax and accounting laws (generally 8 years).",
                      ],
                      [
                        "Support messages",
                        "2 years from the last message.",
                      ],
                    ].map(([dataType, duration]) => (
                      <tr key={dataType} className="align-top">
                        <td className="p-3 font-semibold text-foreground">
                          {dataType}
                        </td>
                        <td className="p-3">{duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-sm sm:text-base text-muted-foreground">
                When you delete your account or withdraw consent, we will delete
                or irreversibly anonymise your personal data, and instruct our
                service providers to do the same, except for data we must keep
                by law.
              </p>
            </Card>

            {/* Section 13 */}
            <Card
              id="rights"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  13
                </Badge>
                <span>Your rights</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Under the DPDP Act, 2023, you have the following rights. For a
                child, a parent or lawful guardian exercises them on the
                child&apos;s behalf.
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                <li>
                  <strong className="text-foreground">Right to access:</strong>{" "}
                  get a summary of your personal data we process, the processing
                  activities, and who we have shared it with.
                </li>
                <li>
                  <strong className="text-foreground">
                    Right to correction:
                  </strong>{" "}
                  correct, complete or update inaccurate or incomplete data.
                </li>
                <li>
                  <strong className="text-foreground">Right to erasure:</strong>{" "}
                  ask us to delete your data when it is no longer needed or when
                  you withdraw consent.
                </li>
                <li>
                  <strong className="text-foreground">
                    Right to withdraw consent:
                  </strong>{" "}
                  as easily as you gave it. Withdrawal does not affect
                  processing done before it.
                </li>
                <li>
                  <strong className="text-foreground">
                    Right to grievance redressal:
                  </strong>{" "}
                  complain to our Grievance Officer (Section 15).
                </li>
                <li>
                  <strong className="text-foreground">
                    Right to nominate:
                  </strong>{" "}
                  nominate another person to exercise your rights in case of
                  death or incapacity.
                </li>
                <li>
                  <strong className="text-foreground">
                    Right to complain to the Data Protection Board of India:
                  </strong>{" "}
                  after using our grievance process.
                </li>
              </ul>

              <h3 className="text-base font-bold pt-2">How to make a request</h3>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Email{" "}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  {SUPPORT_EMAIL}
                </a>{" "}
                from your registered email address, or use the account settings
                in the app where available. Tell us your name, registered email
                or mobile number, your role, and what you would like us to do.
                For a child&apos;s account, the parent should write from the
                email address used for consent. We may ask for reasonable
                information to verify your identity before acting.
              </p>
              <p className="text-sm sm:text-base text-muted-foreground">
                We will respond within the time required by law and in any case{" "}
                <strong className="text-foreground">within 90 days</strong>. We
                aim to respond much sooner.
              </p>
              <p className="text-sm sm:text-base text-muted-foreground">
                You may request this policy in Hindi or in any other language
                listed in the Eighth Schedule to the Constitution of India.
              </p>
            </Card>

            {/* Section 14 */}
            <Card
              id="cookies"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  14
                </Badge>
                <span>Cookies and similar technologies</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                We use only{" "}
                <strong className="text-foreground">
                  essential cookies and local storage
                </strong>{" "}
                needed to keep you logged in, remember your language
                (English/Hindi) and theme (light/dark), and protect the Platform
                from misuse. We do <strong className="text-foreground">not</strong>{" "}
                use advertising cookies or third-party tracking cookies for
                children. If we use analytics, it is limited to aggregated usage
                statistics. You can clear cookies in your browser settings, but
                some features may then stop working.
              </p>
            </Card>

            {/* Section 15 */}
            <Card
              id="grievance"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  15
                </Badge>
                <span>Grievance Officer</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                In accordance with the Information Technology Act, 2000, the
                rules made under it, and the DPDP Act, 2023, complaints about
                content or personal data can be addressed to our Grievance
                Officer:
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
              </div>
              <p className="text-sm sm:text-base text-muted-foreground">
                We will acknowledge your complaint within{" "}
                <strong className="text-foreground">24 hours</strong> and aim to
                resolve it within{" "}
                <strong className="text-foreground">15 days</strong>, and in
                every case within 90 days. If you are not satisfied with our
                response, you may approach the Data Protection Board of India.
              </p>
            </Card>

            {/* Section 16 */}
            <Card
              id="changes"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  16
                </Badge>
                <span>Changes to this policy</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                We may update this policy when our services or the law change,
                for example as the remaining provisions of the DPDP Rules, 2025
                come into force. The &quot;Last updated&quot; date at the top
                shows the latest version. For significant changes, we will
                notify users, and parents of child users, by email or an in-app
                message before the changes take effect. Where the law requires
                it, we will ask for fresh consent.
              </p>
            </Card>

            {/* Section 17 */}
            <Card
              id="contact"
              className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">
                  17
                </Badge>
                <span>Contact us</span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">
                    Privacy questions &amp; requests
                  </p>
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
                    MaxBrain Tech · Jaipur, India
                  </p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                This policy is governed by the laws of India. Courts at Jaipur,
                Rajasthan, India have jurisdiction, subject to the powers of the
                Data Protection Board of India.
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
