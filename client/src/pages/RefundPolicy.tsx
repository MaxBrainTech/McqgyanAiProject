import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowUp, Check, RotateCcw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const SUPPORT_EMAIL = "mcqgyaanai@gmail.com";

const TOC_ITEMS = [
  { id: "scope", label: "Who this policy applies to", labelHi: "यह नीति किस पर लागू होती है" },
  { id: "pricing", label: "Clear pricing before you pay", labelHi: "भुगतान से पहले स्पष्ट मूल्य" },
  { id: "cancel", label: "How to cancel", labelHi: "रद्द कैसे करें" },
  { id: "renewal", label: "Auto-renewal & auto-debit", labelHi: "ऑटो-रिन्यूअल और ऑटो-डेबिट" },
  { id: "eligible", label: "When you get a refund", labelHi: "रिफंड कब मिलता है" },
  { id: "minors", label: "Payments made by a child", labelHi: "बच्चे द्वारा किए गए भुगतान" },
  { id: "not-eligible", label: "When a refund may not apply", labelHi: "रिफंड कब लागू नहीं होता" },
  { id: "how", label: "How to request a refund", labelHi: "रिफंड का अनुरोध कैसे करें" },
  { id: "timelines", label: "Refund timelines", labelHi: "रिफंड की समय-सीमा" },
  { id: "failed", label: "Failed & duplicate payments", labelHi: "विफल और दोहरे भुगतान" },
  { id: "chargeback", label: "Bank disputes & chargebacks", labelHi: "बैंक विवाद और चार्जबैक" },
  { id: "grievance", label: "Complaints & escalation", labelHi: "शिकायत और एस्केलेशन" },
  { id: "changes", label: "Changes to this policy", labelHi: "इस नीति में बदलाव" },
  { id: "contact", label: "Contact us", labelHi: "संपर्क करें" },
];

export default function RefundPolicy() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isHi = i18n.language?.toLowerCase().startsWith("hi");
  const [activeId, setActiveId] = useState<string>("scope");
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
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            {isHi ? "कानूनी" : "Legal"}
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            {isHi
              ? "रिफंड एवं रद्दीकरण नीति (Refund & Cancellation Policy)"
              : "Refund & Cancellation Policy"}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-blue-100/90 sm:text-lg leading-relaxed">
            {isHi
              ? "MCQGyaan AI पर पेड प्लान कब और कैसे रद्द किया जा सकता है, पैसे कब वापस मिलते हैं और कितनी जल्दी। प्रश्न बैंक से छात्र अभ्यास निःशुल्क है, इसलिए यह नीति केवल पेड प्लान पर लागू होती है।"
              : "When and how you can cancel a paid plan on MCQGyaan AI, when you get your money back, and how quickly. Student practice with the question bank is free, so this policy applies only to paid plans."}
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-blue-100/80">
            <span>
              {isHi ? "अंतिम अपडेट: " : "Last updated: "}
              <strong className="text-white">
                {isHi ? "12 दिसंबर 2026" : "12 December 2026"}
              </strong>
            </span>
            <span>
              {isHi ? "प्रभावी तिथि: " : "Effective from: "}
              <strong className="text-white">
                {isHi ? "12 दिसंबर 2026" : "12 December 2026"}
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

          {/* Refund Policy Article */}
          <article className="min-w-0 space-y-5">
            {/* Refunds at a glance */}
            <Card className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-md dark:border-slate-800 dark:bg-slate-900/95">
              <h2 className="text-xl sm:text-2xl font-bold">
                {isHi ? "संक्षेप में रिफंड (Refunds at a glance)" : "Refunds at a glance"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {isHi
                  ? "संक्षिप्त सारांश। नीचे दी गई पूरी नीति कानूनी रूप से लागू होती है।"
                  : "A short summary. The full policy below is what applies."}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        <strong>छात्र निःशुल्क अभ्यास करते हैं।</strong> प्रश्न बैंक के लिए कोई भुगतान आवश्यक नहीं है।
                      </>
                    ) : (
                      <>
                        <strong>Students practise free.</strong> No payment is needed for the question bank.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        <strong>पहली खरीद के 7 दिनों के भीतर पूरा रिफंड</strong>, बिना किसी सवाल के।
                      </>
                    ) : (
                      <>
                        <strong>Full refund within 7 days</strong> of your first purchase of a plan, no questions asked.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        <strong>कभी भी रद्द करें</strong> बस कुछ क्लिक में। रद्द करना साइन-अप जितना ही आसान है।
                      </>
                    ) : (
                      <>
                        <strong>Cancel any time</strong> in a few clicks. Cancelling is as easy as signing up.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        <strong>दो बार शुल्क कटा या भुगतान विफल हुआ?</strong> अतिरिक्त या विफल राशि हमेशा वापस मिलती है।
                      </>
                    ) : (
                      <>
                        <strong>Charged twice, or payment failed?</strong> You always get the extra or failed amount back.
                      </>
                    ),
                  },
                  {
                    ok: false,
                    text: isHi ? (
                      <>
                        <strong>कोई छिपा शुल्क नहीं</strong>, कोई प्री-टिक्ड ऐड-ऑन नहीं, और आपकी सहमति के बिना ऑटो-रिन्यूअल नहीं।
                      </>
                    ) : (
                      <>
                        <strong>No hidden charges</strong>, no pre-ticked add-ons, and no auto-renewal unless you choose it.
                      </>
                    ),
                  },
                  {
                    ok: true,
                    text: isHi ? (
                      <>
                        <strong>मूल भुगतान माध्यम में पैसा वापस</strong> — स्वीकृति के 7–10 कार्यदिवसों के भीतर।
                      </>
                    ) : (
                      <>
                        <strong>Money back to your original payment method</strong> within 7–10 working days of approval.
                      </>
                    ),
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        item.ok
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                      }`}
                    >
                      {item.ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    </span>
                    <span className="text-muted-foreground leading-relaxed">{item.text}</span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Section 1 */}
            <Card id="scope" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">1</Badge>
                <span>{isHi ? "यह नीति किस पर लागू होती है" : "Who this policy applies to"}</span>
              </h2>
              {isHi ? (
                <>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    यह रिफंड एवं रद्दीकरण नीति (&ldquo;<strong>नीति</strong>&rdquo;) MCQGyaan AI (&ldquo;<strong>प्लेटफ़ॉर्म</strong>&rdquo;) के लिए किए गए सभी भुगतानों पर लागू होती है, जिसका संचालन <strong>MaxBrain Tech</strong> (&ldquo;<strong>हम</strong>&rdquo;) द्वारा किया जाता है। इसमें शामिल हैं:
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li><strong>शिक्षकों</strong> के लिए पेड प्लान, जैसे AI पेपर जनरेटर या ऑनलाइन परीक्षा सुविधाएँ;</li>
                    <li><strong>स्कूलों, कोचिंग सेंटरों और संस्थानों</strong> के लिए पेड प्लान; और</li>
                    <li><strong>छात्रों या अभिभावकों</strong> के लिए कोई भी वैकल्पिक पेड सुविधा।</li>
                  </ul>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    <strong>निःशुल्क सुविधाओं</strong> में कोई भुगतान शामिल नहीं है, इसलिए उन पर कोई रिफंड लागू नहीं होता। जिन स्कूलों और संस्थानों के साथ <strong>अलग लिखित समझौता</strong> है, उनके रिफंड उसी समझौते के अनुसार होंगे; जहाँ समझौता मौन है, वहाँ यह नीति लागू होगी। यह नीति हमारी{" "}
                    <button type="button" onClick={() => navigate("/terms")} className="font-medium text-primary underline underline-offset-2">
                      नियम एवं शर्तों
                    </button>{" "}
                    का हिस्सा है।
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    This Refund &amp; Cancellation Policy (&ldquo;<strong>Policy</strong>&rdquo;) applies to all payments made for MCQGyaan AI (the &ldquo;<strong>Platform</strong>&rdquo;), operated by <strong>MaxBrain Tech</strong> (&ldquo;<strong>we</strong>&rdquo;, &ldquo;<strong>us</strong>&rdquo;, &ldquo;<strong>our</strong>&rdquo;). This includes:
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li>paid plans for <strong>teachers</strong>, such as the AI paper generator or online exam features;</li>
                    <li>paid plans for <strong>schools, coaching centres and institutions</strong>; and</li>
                    <li>any optional paid feature for <strong>students or parents</strong>, if offered in future.</li>
                  </ul>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    <strong>Free features</strong>, including student practice with the question bank, involve no payment, so no refund applies to them.
                  </p>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    Schools and institutions with a <strong>separate written agreement</strong> will have refunds governed by that agreement. Where the agreement says nothing, this Policy applies. This Policy forms part of our{" "}
                    <button type="button" onClick={() => navigate("/terms")} className="font-medium text-primary underline underline-offset-2">
                      Terms &amp; Conditions
                    </button>
                    .
                  </p>
                </>
              )}
            </Card>

            {/* Section 2 */}
            <Card id="pricing" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">2</Badge>
                <span>{isHi ? "भुगतान से पहले स्पष्ट मूल्य" : "Clear pricing before you pay"}</span>
              </h2>
              {isHi ? (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                  <li>भुगतान से पहले हम GST सहित <strong>कुल मूल्य</strong> दिखाते हैं। हम यह भी दिखाते हैं कि प्लान में क्या शामिल है, अवधि क्या है, क्या यह रिन्यू होगा, और इस नीति का लिंक देते हैं।</li>
                  <li>चेकआउट पर कोई अतिरिक्त शुल्क नहीं जोड़ा जाता जो पहले न दिखाया गया हो। हम पेड ऐड-ऑन जोड़ने के लिए <strong>प्री-टिक्ड बॉक्स</strong> का उपयोग नहीं करते।</li>
                  <li>हम निःशुल्क सुविधा शुरू करने के लिए भुगतान विवरण नहीं मांगते, और आपकी स्पष्ट सहमति के बिना किसी फ्री ट्रायल को पेड प्लान में नहीं बदलते।</li>
                  <li>हर भुगतान के लिए आपको ईमेल पर GST-अनुपालक चालान (इनवॉइस) प्राप्त होगा।</li>
                </ul>
              ) : (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                  <li>Before you pay, we show the <strong>total price</strong>, including GST. We also show what the plan includes, how long it lasts, whether it renews, and a link to this Policy.</li>
                  <li>No extra charge is added at checkout that was not shown earlier. We do not use <strong>pre-ticked boxes</strong> to add paid extras.</li>
                  <li>We do not ask for payment details to start a free feature, and we do not turn a free trial into a paid plan without your clear consent.</li>
                  <li>You will receive a GST-compliant invoice by email for every payment.</li>
                </ul>
              )}
            </Card>

            {/* Section 3 */}
            <Card id="cancel" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">3</Badge>
                <span>{isHi ? "रद्द कैसे करें" : "How to cancel"}</span>
              </h2>
              {isHi ? (
                <>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li>आप अपने पंजीकृत ईमेल से <strong>Account → Plan &amp; Billing → Cancel plan</strong> में जाकर या{" "}
                      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary underline underline-offset-2">{SUPPORT_EMAIL}</a>{" "}
                      पर ईमेल करके <strong>कभी भी</strong> पेड प्लान रद्द कर सकते हैं।
                    </li>
                    <li>रद्द करना खरीदना जितना ही सरल है। हम रद्द करने का विकल्प नहीं छिपाते और न ही फ़ोन कॉल की बाध्यता रखते हैं।</li>
                    <li>रद्द करने के बाद <strong>कोई आगे का रिन्यूअल शुल्क</strong> नहीं लगेगा। जब तक आप सेक्शन 5 के तहत रिफंड न मांगें, तब तक भुगतान की गई अवधि समाप्त होने तक पेड सुविधाएँ उपलब्ध रहेंगी।</li>
                    <li>रद्दीकरण की पुष्टि का ईमेल आपको भेजा जाएगा।</li>
                  </ul>
                  <div className="rounded-xl border border-amber-300/70 bg-amber-50/90 p-3.5 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100">
                    <strong>सरल शब्दों में:</strong> आप जब चाहें आसानी से अपना प्लान बंद कर सकते हैं, और आपसे दोबारा शुल्क नहीं लिया जाएगा।
                  </div>
                </>
              ) : (
                <>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li>You can cancel a paid plan <strong>at any time</strong> from <strong>Account → Plan &amp; Billing → Cancel plan</strong>, or by emailing{" "}
                      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary underline underline-offset-2">{SUPPORT_EMAIL}</a>{" "}
                      from your registered email address.
                    </li>
                    <li>Cancelling is as simple as buying. We do not hide the cancel option, make you go through many screens, or require a phone call.</li>
                    <li>After you cancel, <strong>no further renewal charges</strong> will be made. You keep access to paid features until the end of the period you have already paid for, unless you also ask for a refund under Section 5.</li>
                    <li>You will receive an email confirming the cancellation.</li>
                  </ul>
                  <div className="rounded-xl border border-amber-300/70 bg-amber-50/90 p-3.5 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100">
                    <strong>In simple words:</strong> You can stop your plan whenever you want, quickly and easily, and you won&apos;t be charged again.
                  </div>
                </>
              )}
            </Card>

            {/* Section 4 */}
            <Card id="renewal" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">4</Badge>
                <span>{isHi ? "ऑटो-रिन्यूअल और ऑटो-डेबिट" : "Auto-renewal and auto-debit"}</span>
              </h2>
              {isHi ? (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                  <li>कोई प्लान अपने आप रिन्यू <strong>तभी होता है जब आपने खरीदते समय ऑटो-रिन्यूअल चुना हो</strong>। ऑटो-रिन्यूअल कभी भी डिफ़ॉल्ट रूप से चालू नहीं होता।</li>
                  <li>हम प्रत्येक रिन्यूअल से कम से कम <strong>3 दिन पहले</strong> राशि, तारीख और रद्द करने के लिंक के साथ आपको ईमेल करेंगे।</li>
                  <li>RBI ई-मैंडेट फ्रेमवर्क के तहत आपके बैंक या पेमेंट ऐप को ऑटो-डेबिट से <strong>कम से कम 24 घंटे पहले प्री-डेबिट सूचना</strong> भेजनी होती है। आप अपने UPI ऐप, कार्ड/बैंक सेटिंग्स या हमारे साथ प्लान रद्द करके कभी भी मैंडेट रोक या रद्द कर सकते हैं।</li>
                  <li>RBI द्वारा तय सीमा (वर्तमान में अधिकांश भुगतानों के लिए ₹15,000 प्रति लेन-देन) से अधिक आवर्ती भुगतानों के लिए OTP जैसे अतिरिक्त प्रमाणीकरण की आवश्यकता होती है।</li>
                  <li>आप <strong>Account → Plan &amp; Billing</strong> से कभी भी ऑटो-रिन्यूअल बंद कर सकते हैं।</li>
                </ul>
              ) : (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                  <li>A plan renews automatically <strong>only if you chose auto-renewal</strong> when you bought it. Auto-renewal is never switched on by default.</li>
                  <li>We will email you at least <strong>3 days</strong> before each renewal with the amount and date, and a link to cancel.</li>
                  <li>Under the RBI E-mandate Framework, your bank or payment app must also send you a <strong>pre-debit notification at least 24 hours</strong> before an auto-debit. You can pause, change or cancel the mandate at any time, in your UPI app, your card or bank settings, or by cancelling the plan with us.</li>
                  <li>Recurring payments above the limit set by RBI (currently ₹15,000 per transaction for most payments) need your extra authentication, such as an OTP.</li>
                  <li>You can switch auto-renewal off at any time from <strong>Account → Plan &amp; Billing</strong>.</li>
                </ul>
              )}
            </Card>

            {/* Section 5 */}
            <Card id="eligible" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">5</Badge>
                <span>{isHi ? "रिफंड कब मिलता है" : "When you get a refund"}</span>
              </h2>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="p-3 font-semibold">{isHi ? "स्थिति" : "Situation"}</th>
                      <th className="p-3 font-semibold">{isHi ? "आपको क्या मिलता है" : "What you get"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-muted-foreground">
                    {(isHi
                      ? [
                          ["मन बदलना: किसी प्लान की पहली खरीद", "पहले भुगतान के 7 दिनों के भीतर अनुरोध करने पर पूरा रिफंड, बिना किसी कारण के"],
                          ["अनचाहा ऑटो-रिन्यूअल", "रिन्यूअल शुल्क के 48 घंटों के भीतर पूछने और उसके बाद पेड सुविधा उपयोग न करने पर पूरा रिफंड (या यदि हमने रिमाइंडर नहीं भेजा)"],
                          ["दो बार शुल्क कटा / डुप्लिकेट भुगतान", "अतिरिक्त राशि का पूरा रिफंड"],
                          ["पैसे कटे लेकिन प्लान सक्रिय नहीं हुआ", "प्लान सक्रिय, या पूरा रिफंड (सेक्शन 10 देखें)"],
                          ["गलत राशि कटी", "अंतर राशि का रिफंड"],
                          ["कोई पेड सुविधा बताए अनुसार काम नहीं करती और हम 7 दिनों में ठीक नहीं कर पाते", "प्लान के उपयोग के अनुसार पूरा या प्रो-राटा रिफंड"],
                          ["हम किसी पेड सुविधा को बंद कर दें या आपकी गलती के बिना खाता बंद करें", "अप्रयुक्त अवधि का प्रो-राटा रिफंड"],
                          ["हमारी शर्तों में बड़े बदलाव स्वीकार न करने पर प्लान बंद करना", "अप्रयुक्त अवधि का प्रो-राटा रिफंड"],
                          ["माता-पिता की जानकारी के बिना बच्चे द्वारा किया गया भुगतान", "सेक्शन 6 देखें"],
                          ["स्कूल / संस्थान प्लान", "लिखित समझौते के अनुसार, या जहाँ अनुमति हो वहाँ अप्रयुक्त लाइसेंस के लिए प्रो-राटा रिफंड"],
                        ]
                      : [
                          ["Change of mind: first purchase of a plan", "Full refund if requested within 7 days of the first payment, with no reason needed"],
                          ["Auto-renewal you did not want", "Full refund of the renewal amount if you ask within 48 hours of the renewal charge and have not used paid features since. Also a full refund if we failed to send the renewal reminder."],
                          ["Charged twice / duplicate payment", "Full refund of the extra amount"],
                          ["Money debited but plan not activated", "Plan activated, or full refund (see Section 10)"],
                          ["Wrong amount charged", "The difference refunded"],
                          ["A paid feature does not work as described, and we cannot fix it within 7 days of your complaint", "Full or pro-rata refund, depending on how much of the plan you could use"],
                          ["We discontinue a paid feature, or close your account without your fault", "Pro-rata refund for the unused period"],
                          ["You close your plan because you do not accept a significant change to our Terms", "Pro-rata refund for the unused period"],
                          ["Payment made by a child without the parent's knowledge", "See Section 6"],
                          ["School / institution plans", "As per the written agreement. Otherwise as above, with a pro-rata refund for unused licences where the agreement allows."],
                        ]
                    ).map(([sit, res], idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-medium text-foreground">{sit}</td>
                        <td className="p-3">{res}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {isHi ? (
                <>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    <strong>प्रो-राटा रिफंड</strong> का अर्थ है भुगतान की गई अवधि के बचे हुए दिनों के अनुपात में रिफंड। उदाहरण के लिए, यदि आप 12 महीने का प्लान 3 महीने बाद रद्द करते हैं, तो लगभग 9/12 राशि वापस मिलती है।
                  </p>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    रिफंड में GST सहित आपके द्वारा चुकाई गई पूरी राशि शामिल होती है। हम रिफंड से पेमेंट गेटवे या प्रोसेसिंग शुल्क <strong>नहीं</strong> काटते।
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    <strong>Pro-rata refund</strong> means a refund for the unused part of the paid period, calculated by days remaining. For example, if you cancel a 12-month plan after 3 months, you get back about 9/12 of the amount paid.
                  </p>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    Refunds include the full amount you paid, including GST. We do <strong>not</strong> deduct payment gateway or processing charges from refunds.
                  </p>
                </>
              )}
            </Card>

            {/* Section 6 */}
            <Card
              id="minors"
              className="scroll-mt-24 rounded-2xl border-2 border-indigo-200 bg-gradient-to-b from-white to-indigo-50/40 p-6 shadow-sm dark:border-indigo-900/60 dark:from-slate-900 dark:to-indigo-950/20 space-y-3"
            >
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">6</Badge>
                <span>{isHi ? "बच्चे द्वारा किए गए भुगतान" : "Payments made by a child"}</span>
              </h2>
              {isHi ? (
                <>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    हमारे कई उपयोगकर्ता 18 वर्ष से कम आयु के हैं। भारतीय संविदा अधिनियम, 1872 के तहत नाबालिग बाध्यकारी अनुबंध नहीं कर सकता, इसलिए पेड प्लान माता-पिता, अभिभावक, शिक्षक या स्कूल द्वारा खरीदे जाने के लिए हैं।
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li>यदि किसी बच्चे ने <strong>माता-पिता या अभिभावक की जानकारी के बिना</strong> भुगतान किया है, तो अभिभावक भुगतान के <strong>30 दिनों</strong> के भीतर हमसे संपर्क कर सकते हैं।</li>
                    <li>हम अनुरोध की त्वरित और सहानुभूतिपूर्वक समीक्षा करेंगे। यदि प्लान का अधिक उपयोग नहीं हुआ है तो हम सामान्यतः <strong>पूरा रिफंड</strong> देंगे, अन्यथा अप्रयुक्त हिस्से का रिफंड देकर प्लान रद्द कर दिया जाएगा।</li>
                    <li>भुगतान और बच्चे से संबंध की पुष्टि के लिए हम उचित विवरण मांग सकते हैं।</li>
                    <li>इससे बचने के लिए हम अभिभावकों को सलाह देते हैं कि बच्चे के डिवाइस पर कार्ड या UPI विवरण सेव न करें और पेमेंट ऐप के कंट्रोल का उपयोग करें।</li>
                  </ul>
                  <div className="rounded-xl border border-amber-300/70 bg-amber-50/90 p-3.5 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100">
                    <strong>छात्रों के लिए:</strong> MCQGyaan AI पर अभ्यास निःशुल्क है। कृपया अपने माता-पिता से पूछे बिना कभी कोई भुगतान न करें।
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    Many of our users are under 18. Under the Indian Contract Act, 1872, a minor cannot enter into a binding contract, so paid plans are meant to be bought by a parent, guardian, teacher or school.
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li>If a child made a payment <strong>without a parent&apos;s or guardian&apos;s knowledge</strong>, the parent can contact us within <strong>30 days</strong> of the payment.</li>
                    <li>We will review the request promptly and sympathetically. We will normally give a <strong>full refund</strong> if the plan has not been substantially used, or otherwise a refund of the unused portion. The plan will then be cancelled.</li>
                    <li>We may ask for reasonable details to confirm the payment and the parent&apos;s relationship to the child.</li>
                    <li>To prevent this, we recommend parents do not save card or UPI details on a child&apos;s device, and use the payment app&apos;s own controls.</li>
                  </ul>
                  <div className="rounded-xl border border-amber-300/70 bg-amber-50/90 p-3.5 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-100">
                    <strong>For students:</strong> Practising with MCQGyaan AI is free. Please never make a payment without asking your parent first.
                  </div>
                </>
              )}
            </Card>

            {/* Section 7 */}
            <Card id="not-eligible" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">7</Badge>
                <span>{isHi ? "रिफंड कब लागू नहीं होता" : "When a refund may not apply"}</span>
              </h2>
              {isHi ? (
                <>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li><strong>7-दिन की अवधि के बाद:</strong> केवल रद्द करने से भविष्य के रिन्यूअल रुक जाते हैं, लेकिन वर्तमान भुगतान की गई अवधि का रिफंड नहीं मिलता (सेक्शन 5 के मामलों को छोड़कर)।</li>
                    <li><strong>परीक्षा परिणाम:</strong> MCQGyaan AI एक मॉक टेस्ट और अभ्यास प्लेटफ़ॉर्म है और किसी अंक, पास होने या रैंक की <strong>गारंटी नहीं देता</strong>। अपेक्षित परीक्षा परिणाम न मिलना रिफंड का आधार नहीं है।</li>
                    <li><strong>गंभीर दुरुपयोग:</strong> यदि धोखाधड़ी, एक्सेस बेचने या खाता साझा करने जैसी गंभीर शर्तों के उल्लंघन पर खाता बंद होता है, तो उपयोग की जा चुकी अवधि का रिफंड नहीं होगा।</li>
                    <li><strong>निःशुल्क सुविधाएँ</strong>, क्योंकि उनमें कोई भुगतान शामिल नहीं है।</li>
                  </ul>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    यदि आपको लगता है कि यहाँ सूचीबद्ध न होने के बावजूद रिफंड लागू होना चाहिए, तो कृपया हमें लिखें। हम हर अनुरोध पर निष्पक्ष रूप से विचार करेंगे।
                  </p>
                </>
              ) : (
                <>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li><strong>After the change-of-mind period</strong> (7 days), simply cancelling stops future renewals, but the current paid period is not refunded. This does not apply in the cases listed in Section 5.</li>
                    <li><strong>Exam results:</strong> MCQGyaan AI is a mock test and practice platform and <strong>does not guarantee</strong> any marks, pass result or rank (see our{" "}
                      <button type="button" onClick={() => navigate("/terms")} className="font-medium text-primary underline underline-offset-2">
                        Terms
                      </button>
                      ). Not getting a desired exam result is therefore not by itself a reason for a refund.
                    </li>
                    <li><strong>Serious misuse:</strong> if an account is closed because of a serious breach of our Terms, such as fraud, reselling access or account sharing, the period already used will not be refunded. Any unused amount will be dealt with as required by law.</li>
                    <li><strong>Free features</strong>, since no payment is involved.</li>
                  </ul>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    If you believe a refund should apply in a case not listed here, please write to us. We will consider every request fairly and in line with consumer law.
                  </p>
                </>
              )}
            </Card>

            {/* Section 8 */}
            <Card id="how" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">8</Badge>
                <span>{isHi ? "रिफंड का अनुरोध कैसे करें" : "How to request a refund"}</span>
              </h2>
              {isHi ? (
                <>
                  <ol className="list-decimal pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li><strong>Account → Plan &amp; Billing → Request refund</strong> पर जाएं, या अपने पंजीकृत ईमेल से{" "}
                      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary underline underline-offset-2">{SUPPORT_EMAIL}</a>{" "}
                      पर ईमेल करें।
                    </li>
                    <li>अपना पंजीकृत ईमेल या मोबाइल नंबर, भुगतान तिथि, राशि, ट्रांज़ैक्शन या ऑर्डर ID (इनवॉइस से), और अनुरोध का कारण लिखें।</li>
                    <li>बच्चे द्वारा किए गए भुगतान के लिए माता-पिता या अभिभावक लिखें, संभव हो तो बच्चे के खाते से जुड़े ईमेल से।</li>
                  </ol>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    पहली खरीद के <strong>7 दिनों</strong> के भीतर मन बदलने पर रिफंड के लिए कारण बताना आवश्यक नहीं है।
                  </p>
                </>
              ) : (
                <>
                  <ol className="list-decimal pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                    <li>Go to <strong>Account → Plan &amp; Billing → Request refund</strong>, or email{" "}
                      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary underline underline-offset-2">{SUPPORT_EMAIL}</a>{" "}
                      from your registered email address.
                    </li>
                    <li>Include your registered email or mobile number, payment date, amount, transaction or order ID (from your invoice), and the reason for the request.</li>
                    <li>For a payment made by a child, the parent or guardian should write, ideally from the email address linked to the child&apos;s account.</li>
                  </ol>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    You do not need to give a reason for a change-of-mind refund within <strong>7 days</strong> of your first purchase.
                  </p>
                </>
              )}
            </Card>

            {/* Section 9 */}
            <Card id="timelines" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">9</Badge>
                <span>{isHi ? "रिफंड की समय-सीमा" : "Refund timelines"}</span>
              </h2>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[460px] text-left text-sm">
                  <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="p-3 font-semibold">{isHi ? "चरण" : "Step"}</th>
                      <th className="p-3 font-semibold">{isHi ? "समय" : "Time"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-muted-foreground">
                    {(isHi
                      ? [
                          ["हम आपके अनुरोध की पावती भेजते हैं", "48 घंटों के भीतर"],
                          ["हम निर्णय लेते हैं और आपको सूचित करते हैं", "7 कार्यदिवसों के भीतर"],
                          ["मूल भुगतान माध्यम में रिफंड भेजा जाता है", "स्वीकृति के बाद 7–10 कार्यदिवसों के भीतर"],
                          ["किसी भी रिफंड शिकायत का पूर्ण समाधान", "प्राप्ति के अधिकतम एक महीने के भीतर"],
                        ]
                      : [
                          ["We acknowledge your request", "Within 48 hours"],
                          ["We decide and inform you", "Within 7 working days"],
                          ["Refund sent to your original payment method", "Within 7–10 working days after approval"],
                          ["Complete resolution of any refund complaint", "Within one month of receiving it, at the latest"],
                        ]
                    ).map(([step, time], idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-medium text-foreground">{step}</td>
                        <td className="p-3">{time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {isHi
                  ? "रिफंड मूल भुगतान माध्यम (UPI, कार्ड, नेट बैंकिंग या वॉलेट) में वापस जाता है। खाते में दिखने में लगने वाला समय आपके बैंक पर निर्भर करता है — UPI रिफंड आमतौर पर सबसे तेज़ होते हैं। यदि निर्धारित समय में स्वीकृत रिफंड न मिले, तो रिफंड रेफ़रेंस नंबर के साथ हमें लिखें।"
                  : "Refunds go back to the original payment method (UPI, card, net banking or wallet). The time it takes to appear in your account depends on your bank. UPI refunds are usually fastest. If you have not received an approved refund within the stated time, write to us with the refund reference number and we will follow up with the payment gateway."}
              </p>
            </Card>

            {/* Section 10 */}
            <Card id="failed" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">10</Badge>
                <span>{isHi ? "विफल और दोहरे भुगतान" : "Failed and duplicate payments"}</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {isHi
                  ? "कभी-कभी आपके खाते से पैसे कट जाते हैं लेकिन भुगतान हम तक नहीं पहुँचता या प्लान सक्रिय नहीं होता। ऐसे अधिकांश मामलों में RBI के टर्नअराउंड-टाइम नियमों के तहत बैंक या पेमेंट सिस्टम द्वारा राशि अपने आप वापस कर दी जाती है:"
                  : "Sometimes money is debited from your account but the payment does not reach us, or the plan does not activate. In most such cases, the amount is reversed automatically by the bank or payment system under the RBI's turnaround-time rules. Examples:"}
              </p>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="p-3 font-semibold">{isHi ? "भुगतान माध्यम" : "Payment method"}</th>
                      <th className="p-3 font-semibold">{isHi ? "स्थिति" : "Situation"}</th>
                      <th className="p-3 font-semibold">{isHi ? "स्वतः वापसी की RBI समय-सीमा" : "RBI time limit for automatic reversal"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-muted-foreground">
                    {(isHi
                      ? [
                          ["UPI", "खाता डेबिट हुआ, लेकिन मर्चेंट को पुष्टि नहीं मिली", "T + 5 दिन"],
                          ["डेबिट / क्रेडिट कार्ड (ऑनलाइन)", "खाता डेबिट हुआ, लेकिन मर्चेंट को पुष्टि नहीं मिली", "T + 5 दिन"],
                          ["अन्य माध्यम", "विफल लेन-देन", "उस पेमेंट सिस्टम के लिए RBI द्वारा निर्धारित समय"],
                        ]
                      : [
                          ["UPI", "Account debited, but payment confirmation not received by the merchant", "T + 5 days"],
                          ["Debit / credit card (online)", "Account debited, but confirmation not received by the merchant", "T + 5 days"],
                          ["Other methods", "Failed transaction", "As set by RBI for that payment system"],
                        ]
                    ).map(([m, s, r], idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-medium text-foreground">{m}</td>
                        <td className="p-3">{s}</td>
                        <td className="p-3">{r}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {isHi
                  ? "\"T\" लेन-देन का दिन है। यदि वापसी RBI समय-सीमा से अधिक देर से होती है, तो बैंक या पेमेंट सिस्टम बिना मांगे आपके खाते में देरी का मुआवज़ा (उपरोक्त मामलों में ₹100 प्रतिदिन) देता है।"
                  : "\"T\" is the day of the transaction. If the reversal is delayed beyond the RBI time limit, the bank or payment system pays compensation (₹100 per day of delay for the cases above) directly to your account, without you having to ask."}
              </p>
              {isHi ? (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                  <li>यदि आपका भुगतान सफल रहा लेकिन प्लान सक्रिय नहीं हुआ, तो ट्रांज़ैक्शन ID के साथ हमें लिखें। हम सेक्शन 9 की समय-सीमा में <strong>प्लान सक्रिय करेंगे या पूरा रिफंड देंगे</strong>।</li>
                  <li>यदि एक ही प्लान के लिए आपसे <strong>दो बार शुल्क लिया गया</strong>, तो पुष्टि होते ही हम अतिरिक्त राशि पूरी तरह वापस कर देंगे।</li>
                  <li>यदि विफल लेन-देन RBI समय-सीमा में वापस नहीं होता है, तो आप अपने बैंक में और फिर{" "}
                    <a href="https://cms.rbi.org.in" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">
                      cms.rbi.org.in
                    </a>{" "}
                    पर RBI एकीकृत लोकपाल योजना में शिकायत कर सकते हैं।
                  </li>
                </ul>
              ) : (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                  <li>If your payment succeeded but the plan was not activated, write to us with the transaction ID. We will <strong>activate the plan or refund you in full</strong> within the timelines in Section 9.</li>
                  <li>If you were <strong>charged twice</strong> for the same plan, we will refund the duplicate amount in full as soon as it is confirmed.</li>
                  <li>If a failed transaction is not reversed by your bank within the RBI time limit, you can complain to your bank, and then to the <strong>Reserve Bank – Integrated Ombudsman Scheme, 2021</strong> at{" "}
                    <a href="https://cms.rbi.org.in" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">
                      cms.rbi.org.in
                    </a>
                    .
                  </li>
                </ul>
              )}
            </Card>

            {/* Section 11 */}
            <Card id="chargeback" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">11</Badge>
                <span>{isHi ? "बैंक विवाद और चार्जबैक" : "Bank disputes and chargebacks"}</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {isHi
                  ? "आपको हमेशा अपने बैंक या कार्ड जारीकर्ता के पास विवाद उठाने का अधिकार है। पहले हमसे संपर्क करना आमतौर पर कहीं अधिक तेज़ होता है, क्योंकि हम सीधे रिफंड कर सकते हैं। विवाद उठने पर हम समाधान के लिए आवश्यक होने पर ही बैंक या पेमेंट गेटवे के साथ भुगतान व प्लान उपयोग का विवरण साझा कर सकते हैं।"
                  : "You always have the right to raise a dispute with your bank or card issuer. Contacting us first is usually much faster, because we can refund you directly. If a dispute is raised, we may share the payment and plan-usage details with the bank or payment gateway, only as needed to resolve it. We will not hold a genuine dispute against you."}
              </p>
            </Card>

            {/* Section 12 */}
            <Card id="grievance" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">12</Badge>
                <span>{isHi ? "शिकायत और एस्केलेशन" : "Complaints and escalation"}</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {isHi
                  ? "यदि आप किसी रिफंड निर्णय से संतुष्ट नहीं हैं, तो कृपया उपभोक्ता संरक्षण (ई-कॉमर्स) नियम, 2020 और सूचना प्रौद्योगिकी अधिनियम, 2000 के तहत नियुक्त हमारे शिकायत अधिकारी से संपर्क करें:"
                  : "If you are not satisfied with a refund decision, please contact our Grievance Officer, appointed under the Consumer Protection (E-Commerce) Rules, 2020 and the Information Technology Act, 2000:"}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">{isHi ? "शिकायत अधिकारी" : "Grievance Officer"}</p>
                  <p className="text-muted-foreground">MaxBrain Tech Grievance Cell</p>
                </div>
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">{isHi ? "ईमेल" : "Email"}</p>
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary underline underline-offset-2">
                    {SUPPORT_EMAIL}
                  </a>
                </div>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {isHi
                  ? "आपकी शिकायत की 48 घंटों के भीतर पावती दी जाएगी और एक महीने के भीतर समाधान किया जाएगा। यदि आप फिर भी संतुष्ट नहीं हैं, तो आप:"
                  : "Your complaint will be acknowledged within 48 hours and resolved within one month. If you are still not satisfied, you may:"}
              </p>
              {isHi ? (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                  <li><strong>राष्ट्रीय उपभोक्ता हेल्पलाइन</strong> से <strong>1915</strong> पर या{" "}
                    <a href="https://consumerhelpline.gov.in" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">consumerhelpline.gov.in</a> पर संपर्क कर सकते हैं;
                  </li>
                  <li>उपयुक्त <strong>उपभोक्ता विवाद निवारण आयोग</strong> में, या{" "}
                    <a href="https://edaakhil.nic.in" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">e-Daakhil</a> के माध्यम से ऑनलाइन शिकायत दर्ज कर सकते हैं; या
                  </li>
                  <li>बैंक से जुड़े भुगतान और ऑटो-डेबिट समस्याओं के लिए{" "}
                    <a href="https://cms.rbi.org.in" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">cms.rbi.org.in</a> पर <strong>RBI एकीकृत लोकपाल योजना</strong> का उपयोग कर सकते हैं।
                  </li>
                </ul>
              ) : (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
                  <li>contact the <strong>National Consumer Helpline</strong> on <strong>1915</strong> or at{" "}
                    <a href="https://consumerhelpline.gov.in" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">consumerhelpline.gov.in</a>;
                  </li>
                  <li>file a complaint before the appropriate <strong>Consumer Disputes Redressal Commission</strong>, including online through{" "}
                    <a href="https://edaakhil.nic.in" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">e-Daakhil</a>; or
                  </li>
                  <li>for payment and auto-debit problems with your bank, use the <strong>RBI Integrated Ombudsman Scheme</strong> at{" "}
                    <a href="https://cms.rbi.org.in" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">cms.rbi.org.in</a>.
                  </li>
                </ul>
              )}
            </Card>

            {/* Section 13 */}
            <Card id="changes" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-3">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">13</Badge>
                <span>{isHi ? "इस नीति में बदलाव" : "Changes to this policy"}</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                {isHi
                  ? "हम समय-समय पर इस नीति को अपडेट कर सकते हैं। \"अंतिम अपडेट\" तिथि नवीनतम संस्करण दर्शाती है। बदलाव पहले से किए गए भुगतान पर लागू नहीं होते — खरीद के समय दिखाई गई नीति ही उस भुगतान पर लागू होती है। महत्वपूर्ण बदलावों की सूचना हम ईमेल या इन-ऐप संदेश द्वारा पहले देंगे।"
                  : "We may update this Policy from time to time. The \"Last updated\" date shows the latest version. Changes do not apply to a payment already made. The Policy shown at the time of purchase applies to that payment. For significant changes, we will notify customers by email or in-app message before they take effect."}
              </p>
            </Card>

            {/* Section 14 */}
            <Card id="contact" className="scroll-mt-24 rounded-2xl border p-6 shadow-sm space-y-4">
              <h2 className="flex items-baseline gap-2.5 text-xl sm:text-2xl font-bold">
                <Badge className="rounded-lg bg-primary/10 text-primary hover:bg-primary/10">14</Badge>
                <span>{isHi ? "संपर्क करें" : "Contact us"}</span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">{isHi ? "बिलिंग और रिफंड" : "Billing & refunds"}</p>
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary underline underline-offset-2">
                    {SUPPORT_EMAIL}
                  </a>
                </div>
                <div className="rounded-xl border bg-muted/25 p-3.5">
                  <p className="font-semibold text-foreground">{isHi ? "कंपनी" : "Company"}</p>
                  <p className="text-muted-foreground">MaxBrain Tech · Jaipur, India</p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {isHi ? "कृपया हमारी " : "Please also read our "}
                <button type="button" onClick={() => navigate("/terms")} className="font-medium text-primary underline underline-offset-2">
                  {isHi ? "नियम एवं शर्तें" : "Terms & Conditions"}
                </button>
                ,{" "}
                <button type="button" onClick={() => navigate("/privacy")} className="font-medium text-primary underline underline-offset-2">
                  {isHi ? "गोपनीयता नीति" : "Privacy Policy"}
                </button>{" "}
                {isHi ? "और " : "and "}
                <button type="button" onClick={() => navigate("/faqs")} className="font-medium text-primary underline underline-offset-2">
                  {isHi ? "अक्सर पूछे जाने वाले प्रश्न (FAQs)" : "FAQs"}
                </button>{" "}
                {isHi ? "भी पढ़ें।" : "too."}
              </p>
            </Card>

            <p className="pt-2 text-center text-xs text-muted-foreground">
              {isHi
                ? "© 2026 MaxBrain Tech · MCQGyaan AI एक स्वतंत्र अभ्यास प्लेटफ़ॉर्म है और CBSE, NCERT या किसी सरकारी संस्था से संबद्ध नहीं है।"
                : "© 2026 MaxBrain Tech · MCQGyaan AI is an independent practice platform and is not affiliated with CBSE, NCERT or any government body."}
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
