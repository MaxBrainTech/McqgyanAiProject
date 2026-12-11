import { useEffect, useState, type ComponentType } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckSquare,
  Clock3,
  Edit3,
  FileCheck2,
  Flag,
  GraduationCap,
  Headphones,
  Layers,
  Lightbulb,
  Link2,
  Lock,
  MonitorSmartphone,
  PenLine,
  RefreshCw,
  Shuffle,
  Sparkles,
  Target,
  UploadCloud,
  Users,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type AudienceKey = "students" | "teachers" | "schools";

interface FeatureItem {
  icon: ComponentType<{ className?: string }>;
  title: string;
  titleHi: string;
  description: string;
  descriptionHi: string;
}

const STUDENT_FEATURES: FeatureItem[] = [
  {
    icon: BookOpen,
    title: "2.5 lakh+ free question bank",
    titleHi: "2.5 लाख+ निःशुल्क प्रश्न बैंक",
    description:
      "More than 2,50,000 questions for Classes VI–X, completely free for students. No payment needed to practise.",
    descriptionHi:
      "कक्षा 6 से 10 के लिए 2,50,000 से अधिक प्रश्न, छात्रों के लिए पूरी तरह निःशुल्क। अभ्यास के लिए कोई शुल्क नहीं।",
  },
  {
    icon: Target,
    title: "Chapter-wise mock tests",
    titleHi: "अध्याय-वार मॉक टेस्ट",
    description:
      "Choose your class, subject and chapters, and start a test in seconds. Revise exactly what you studied today.",
    descriptionHi:
      "अपनी कक्षा, विषय और अध्याय चुनें और सेकंडों में टेस्ट शुरू करें। आज जो पढ़ा है, ठीक उसी का अभ्यास करें।",
  },
  {
    icon: Zap,
    title: "Instant results",
    titleHi: "तुरंत परिणाम",
    description:
      "See your score the moment you submit, with the correct answer for every question.",
    descriptionHi:
      "सबमिट करते ही तुरंत अपना स्कोर और हर प्रश्न का सही उत्तर देखें।",
  },
  {
    icon: Lightbulb,
    title: "AI explanations",
    titleHi: "AI व्याख्या",
    description:
      "Every answer comes with an AI explanation, so you learn why an option is right, not just which one.",
    descriptionHi:
      "हर उत्तर के साथ AI व्याख्या मिलती है, ताकि आप समझ सकें कि कोई विकल्प सही क्यों है।",
  },
  {
    icon: RefreshCw,
    title: "Fresh questions on repeat",
    titleHi: "दोहराव पर नए प्रश्न",
    description:
      "The large question bank means a new mix of questions each time you revise a chapter.",
    descriptionHi:
      "विशाल प्रश्न बैंक के कारण हर बार अध्याय दोहराने पर नए प्रश्नों का मिश्रण मिलता है।",
  },
  {
    icon: Link2,
    title: "Join teacher tests",
    titleHi: "शिक्षक के टेस्ट से जुड़ें",
    description:
      "Enter the link or code your teacher shares and take class tests online.",
    descriptionHi:
      "अपने शिक्षक द्वारा साझा किया गया लिंक या कोड दर्ज करें और ऑनलाइन क्लास टेस्ट दें।",
  },
  {
    icon: BarChart3,
    title: "Results & progress",
    titleHi: "परिणाम और प्रगति",
    description:
      "Your tests and scores are saved in your account, so you can see where you are improving.",
    descriptionHi:
      "आपके सभी टेस्ट और स्कोर आपके खाते में सुरक्षित रहते हैं, जिससे आप अपनी प्रगति देख सकते हैं।",
  },
  {
    icon: MonitorSmartphone,
    title: "Any device, no install",
    titleHi: "कोई भी डिवाइस, बिना इंस्टॉल",
    description:
      "Works in the browser on mobile, tablet, laptop or desktop.",
    descriptionHi:
      "मोबाइल, टैबलेट, लैपटॉप या डेस्कटॉप के ब्राउज़र पर सीधे चलता है।",
  },
];

const TEACHER_FEATURES: FeatureItem[] = [
  {
    icon: Sparkles,
    title: "AI MCQ paper generator",
    titleHi: "AI MCQ पेपर जनरेटर",
    description:
      "Pick class, subject, chapters and number of questions, and AI drafts a complete MCQ paper for you.",
    descriptionHi:
      "कक्षा, विषय, अध्याय और प्रश्नों की संख्या चुनें — AI आपके लिए पूरा MCQ पेपर तैयार कर देता है।",
  },
  {
    icon: Layers,
    title: "Question bank access",
    titleHi: "प्रश्न बैंक की सुविधा",
    description:
      "Combine AI-generated questions with questions from the 2.5 lakh+ question bank.",
    descriptionHi:
      "AI द्वारा बनाए गए प्रश्नों को 2.5 लाख+ प्रश्न बैंक के प्रश्नों के साथ जोड़ें।",
  },
  {
    icon: Edit3,
    title: "Review & edit every question",
    titleHi: "हर प्रश्न की समीक्षा और संपादन",
    description:
      "Edit, replace or remove any question or option before you save. You stay in control of the final paper.",
    descriptionHi:
      "सेव करने से पहले किसी भी प्रश्न या विकल्प को एडिट, बदल या हटा सकते हैं। अंतिम नियंत्रण आपका रहता है।",
  },
  {
    icon: PenLine,
    title: "Custom teacher tests",
    titleHi: "कस्टम शिक्षक टेस्ट",
    description:
      "Add your own questions to build tests that match your classroom teaching.",
    descriptionHi:
      "अपनी कक्षा की पढ़ाई के अनुसार स्वयं के प्रश्न जोड़कर टेस्ट बनाएँ।",
  },
  {
    icon: Clock3,
    title: "Timed online exams",
    titleHi: "समयबद्ध ऑनलाइन परीक्षा",
    description:
      "Set duration and schedule, and run tests online with your students.",
    descriptionHi:
      "समय सीमा और शेड्यूल तय करें और छात्रों के साथ ऑनलाइन टेस्ट आयोजित करें।",
  },
  {
    icon: Link2,
    title: "Share by link or code",
    titleHi: "लिंक या कोड से साझा करें",
    description:
      "Send one link or test code to the whole class, with no extra setup for students.",
    descriptionHi:
      "पूरी कक्षा को एक लिंक या टेस्ट कोड भेजें — छात्रों के लिए किसी अतिरिक्त सेटअप की जरूरत नहीं।",
  },
  {
    icon: CheckSquare,
    title: "Automatic grading",
    titleHi: "स्वचालित मूल्यांकन",
    description:
      "MCQ answers are checked instantly against the answer key, so there's no manual correction.",
    descriptionHi:
      "MCQ उत्तर कुंजी से तुरंत जाँचे जाते हैं, जिससे मैन्युअल कॉपी जांच की जरूरत नहीं पड़ती।",
  },
  {
    icon: BarChart3,
    title: "Question-wise analysis",
    titleHi: "प्रश्न-वार विश्लेषण",
    description:
      "See overall results and how the class did on each question to spot weak topics.",
    descriptionHi:
      "कमज़ोर विषयों की पहचान करने के लिए समग्र परिणाम और प्रत्येक प्रश्न पर कक्षा का प्रदर्शन देखें।",
  },
  {
    icon: Flag,
    title: "Fix & re-check",
    titleHi: "सुधार और पुनः जाँच",
    description:
      "Found a wrong answer key? Correct the question and review the affected results.",
    descriptionHi:
      "कोई उत्तर कुंजी गलत मिली? प्रश्न सुधारें और प्रभावित परिणामों की दोबारा समीक्षा करें।",
  },
];

const SCHOOL_FEATURES: FeatureItem[] = [
  {
    icon: GraduationCap,
    title: "School-wide portal",
    titleHi: "स्कूल-स्तरीय पोर्टल",
    description:
      "Onboard teachers and students and run assessments across Classes VI–X from one place.",
    descriptionHi:
      "शिक्षकों और छात्रों को जोड़ें और एक ही जगह से कक्षा 6–10 के सभी मूल्यांकन संचालित करें।",
  },
  {
    icon: Users,
    title: "Teacher & student accounts",
    titleHi: "शिक्षक और छात्र खाते",
    description:
      "Teachers create and conduct tests; students attempt them with their own accounts.",
    descriptionHi:
      "शिक्षक टेस्ट बनाते और लेते हैं; छात्र अपने स्वयं के खातों से टेस्ट देते हैं।",
  },
  {
    icon: CheckSquare,
    title: "Internal tests & practice",
    titleHi: "आंतरिक परीक्षा और अभ्यास",
    description:
      "Run unit tests, chapter tests and practice assessments online, with less printing and manual checking.",
    descriptionHi:
      "कम प्रिंटिंग और बिना मैन्युअल जाँच के यूनिट टेस्ट, अध्याय टेस्ट और अभ्यास परीक्षाएँ ऑनलाइन चलाएँ।",
  },
  {
    icon: BarChart3,
    title: "Class-level results",
    titleHi: "कक्षा-स्तरीय परिणाम",
    description:
      "Review results across classes and subjects to support teaching decisions.",
    descriptionHi:
      "शिक्षण निर्णयों को बेहतर बनाने के लिए सभी कक्षाओं और विषयों के परिणाम देखें।",
  },
  {
    icon: Shuffle,
    title: "Time-bound tests",
    titleHi: "समय-सीमा वाले टेस्ट",
    description:
      "Time limits and test settings help keep online assessments fair.",
    descriptionHi:
      "समय सीमा और टेस्ट सेटिंग्स ऑनलाइन मूल्यांकन को निष्पक्ष रखने में मदद करती हैं।",
  },
  {
    icon: Lock,
    title: "Student data privacy",
    titleHi: "छात्र डेटा गोपनीयता",
    description:
      "Student data is used only to run the service, in line with Indian data protection law.",
    descriptionHi:
      "छात्रों का डेटा भारतीय डेटा सुरक्षा कानून के अनुरूप केवल सेवा प्रदान करने के लिए उपयोग किया जाता है।",
  },
  {
    icon: Headphones,
    title: "Onboarding support",
    titleHi: "ऑनबोर्डिंग सहायता",
    description:
      "Our team helps your school set up accounts and get teachers started.",
    descriptionHi:
      "हमारी टीम आपके स्कूल को खाते सेट करने और शिक्षकों को शुरुआत करने में मदद करती है।",
  },
];

export default function FeaturesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const isHi = i18n.language?.toLowerCase().startsWith("hi");
  const [activeTab, setActiveTab] = useState<AudienceKey>("students");

  useEffect(() => {
    const rawHash = location.hash.replace(/^#/, "") as AudienceKey;
    if (
      rawHash === "students" ||
      rawHash === "teachers" ||
      rawHash === "schools"
    ) {
      setActiveTab(rawHash);
    }
  }, [location.hash]);

  const handleSelectTab = (key: AudienceKey) => {
    setActiveTab(key);
    window.history.replaceState(null, "", `#${key}`);
  };

  const renderFeatureGrid = (items: FeatureItem[]) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card
            key={item.title}
            className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-blue-800"
          >
            <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-foreground mb-1.5">
              {isHi ? item.titleHi : item.title}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {isHi ? item.descriptionHi : item.description}
            </p>
          </Card>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white py-16 sm:py-24 pb-28 sm:pb-32">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />

        <div className="container relative mx-auto max-w-6xl px-4 sm:px-6">
          <Badge className="mb-4 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-blue-100 hover:bg-white/15">
            {isHi ? "विशेषताएँ" : "Features"}
          </Badge>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-tight">
            {isHi ? (
              <>
                स्मार्ट अभ्यास करें। तेज़ी से पढ़ाएँ।{" "}
                <span className="text-amber-300">बेहतर मूल्यांकन करें।</span>
              </>
            ) : (
              <>
                Practise smarter. Teach faster.{" "}
                <span className="text-amber-300">Assess better.</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-blue-100/90 sm:text-lg leading-relaxed">
            {isHi
              ? "MCQGyaan AI कक्षा 6–10 (CBSE) के लिए एक AI-संचालित MCQ अभ्यास और ऑनलाइन टेस्ट प्लेटफॉर्म है, जो छात्रों, शिक्षकों और स्कूलों को एक सरल पोर्टल पर जोड़ता है।"
              : "MCQGyaan AI is an AI-powered MCQ practice and online test platform for CBSE Class VI–X. It brings students, teachers and schools together on one simple portal."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => navigate("/")}
              className="h-11 rounded-xl bg-amber-500 px-6 text-sm sm:text-base font-semibold text-slate-950 hover:bg-amber-400"
            >
              {isHi ? "निःशुल्क अभ्यास शुरू करें" : "Start practising free"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                document
                  .getElementById("explore")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="h-11 rounded-xl border-white/40 bg-transparent px-6 text-sm sm:text-base font-semibold text-white hover:bg-white/10 hover:text-white"
            >
              {isHi ? "विशेषताएँ देखें" : "Explore features"}
              <ArrowDown className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      <main className="container mx-auto max-w-6xl px-4 sm:px-6 pb-16">
        {/* Stats Bar */}
        <Card className="-mt-16 relative z-10 grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-border rounded-2xl border border-slate-200/80 bg-white/95 shadow-xl backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          <div className="p-5 text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-primary">
              {isHi ? "2.5 लाख+" : "2.5 lakh+"}
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              {isHi ? "प्रश्न बैंक में उपलब्ध" : "Questions in the bank"}
            </p>
          </div>
          <div className="p-5 text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-primary">
              VI – X
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              {isHi ? "कवर की गई कक्षाएँ" : "Classes covered"}
            </p>
          </div>
          <div className="p-5 text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-primary">
              CBSE
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              {isHi ? "पाठ्यक्रम और NCERT आधारित" : "Syllabus & NCERT based"}
            </p>
          </div>
          <div className="p-5 text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-primary">
              ₹0
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              {isHi ? "छात्र अभ्यास के लिए" : "For student practice"}
            </p>
          </div>
        </Card>

        {/* Tabbed Features Section */}
        <section id="explore" className="pt-14 sm:pt-16">
          <div className="mx-auto max-w-2xl text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              {isHi ? "25 विशेषताएँ, 3 उपयोगकर्ता वर्ग" : "25 features, 3 audiences"}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">
              {isHi
                ? "कक्षा के हर सदस्य के लिए तैयार"
                : "Built for everyone in the classroom"}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground">
              {isHi
                ? "अपनी भूमिका चुनें और अपने लिए बनी विशेषताएँ देखें।"
                : "Choose who you are to see the features made for you."}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Choose audience"
            className="mx-auto mb-8 flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-2xl border bg-muted/60 p-1.5"
          >
            {(
              [
                { key: "students", label: isHi ? "छात्र" : "Students" },
                { key: "teachers", label: isHi ? "शिक्षक" : "Teachers" },
                { key: "schools", label: isHi ? "स्कूल" : "Schools" },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectTab(tab.key)}
                  className={`rounded-xl px-5 py-2 text-sm font-semibold transition ${
                    selected
                      ? "bg-background text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Students Panel */}
          {activeTab === "students" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <Badge className="rounded-full bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300">
                  {isHi ? "निःशुल्क" : "Free"}
                </Badge>
                <h3 className="text-2xl font-bold">
                  {isHi ? "छात्रों के लिए" : "For Students"}
                </h3>
                <p className="basis-full text-sm text-muted-foreground">
                  {isHi
                    ? "हर उत्तर की व्याख्या के साथ निःशुल्क अभ्यास"
                    : "Free practice that explains every answer"}
                </p>
              </div>

              {/* Answer Sheet Evaluator Spotlight */}
              <Card className="relative overflow-hidden rounded-3xl border border-indigo-200 bg-gradient-to-br from-white via-indigo-50/40 to-purple-50/70 p-6 sm:p-8 shadow-md dark:border-indigo-900/50 dark:from-slate-900 dark:via-indigo-950/20 dark:to-purple-950/20">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-7 space-y-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      {isHi ? "नया · AI-संचालित" : "New · AI-powered"}
                    </span>
                    <h4 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-400 dark:to-violet-400">
                      {isHi
                        ? "उत्तर पुस्तिका मूल्यांकन (Answer Sheet Evaluator)"
                        : "Answer Sheet Evaluator"}
                    </h4>
                    <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                      {isHi ? (
                        <>
                          कागज पर अभ्यास किया है? अपनी लिखित उत्तर पुस्तिका की
                          फोटो लें, अपलोड करें और अपने उत्तरों पर{" "}
                          <strong className="text-foreground">
                            AI-संचालित फीडबैक
                          </strong>{" "}
                          प्राप्त करें।
                        </>
                      ) : (
                        <>
                          Practised on paper? Take photos of your written answer
                          sheets, upload them, and get{" "}
                          <strong className="text-foreground">
                            AI-powered feedback
                          </strong>{" "}
                          on your answers.
                        </>
                      )}
                    </p>

                    <ol className="space-y-3 pt-1">
                      {[
                        {
                          title: isHi ? "अपना विवरण जोड़ें" : "Add your details",
                          optional: true,
                          desc: isHi
                            ? "व्यक्तिगत फीडबैक के लिए नाम, कक्षा और विषय दर्ज करें।"
                            : "Name, class and subject for more personalised feedback.",
                        },
                        {
                          title: isHi
                            ? "उत्तर पुस्तिकाएँ अपलोड करें"
                            : "Upload answer sheets",
                          optional: false,
                          desc: isHi
                            ? "एक बार में अपनी उत्तर पुस्तिकाओं की 20 छवियाँ तक अपलोड करें।"
                            : "Up to 20 images of your answer sheets in one go.",
                        },
                        {
                          title: isHi
                            ? "प्रश्न पत्र जोड़ें"
                            : "Add the question paper",
                          optional: true,
                          desc: isHi
                            ? "अधिक सटीक मूल्यांकन के लिए प्रश्न पत्र की छवियाँ अपलोड करें।"
                            : "Upload question paper images for more accurate evaluation.",
                        },
                        {
                          title: isHi
                            ? "AI फीडबैक प्राप्त करें"
                            : "Get AI feedback",
                          optional: false,
                          desc: isHi
                            ? "जानें कि क्या सही रहा, क्या छूट गया और उत्तर कैसे सुधारें।"
                            : "See what you got right, what you missed, and how to improve your answers.",
                        },
                      ].map((step, idx) => (
                        <li key={step.title} className="flex items-start gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                            {idx + 1}
                          </span>
                          <div className="text-sm text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              {step.title}
                            </span>
                            {step.optional && (
                              <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                {isHi ? "वैकल्पिक" : "Optional"}
                              </span>
                            )}
                            <p className="mt-0.5">{step.desc}</p>
                          </div>
                        </li>
                      ))}
                    </ol>

                    <p className="text-xs text-muted-foreground">
                      {isHi
                        ? "फीडबैक केवल सुधार के मार्गदर्शन के लिए है। यह आधिकारिक अंकन नहीं है।"
                        : "Feedback is indicative and meant to help you improve. It is not official marking."}
                    </p>
                  </div>

                  {/* Mock Preview Card */}
                  <div className="lg:col-span-5">
                    <div className="mx-auto max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-950 lg:rotate-1">
                      <p className="text-center text-lg font-extrabold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                        {isHi
                          ? "उत्तर पुस्तिका मूल्यांकन"
                          : "Answer Sheet Evaluator"}
                      </p>
                      <p className="mt-0.5 text-center text-xs text-muted-foreground">
                        {isHi
                          ? "उत्तर पुस्तिका अपलोड करें और AI फीडबैक पाएँ"
                          : "Upload answer sheets and get AI-powered feedback"}
                      </p>

                      <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] font-semibold text-muted-foreground">
                        <span>{isHi ? "छात्र का नाम" : "Student Name"}</span>
                        <span>{isHi ? "कक्षा" : "Class Level"}</span>
                        <span>{isHi ? "विषय" : "Subject"}</span>
                      </div>
                      <div className="mt-1 grid grid-cols-3 gap-2 text-xs">
                        <span className="rounded-md border bg-blue-50/70 px-2 py-1.5 text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                          Rahul Kumar
                        </span>
                        <span className="rounded-md border bg-blue-50/70 px-2 py-1.5 text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                          Class 9
                        </span>
                        <span className="rounded-md border bg-blue-50/70 px-2 py-1.5 text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                          Science
                        </span>
                      </div>

                      <div className="mt-3 rounded-xl border-2 border-dashed border-slate-300 p-4 text-center dark:border-slate-700">
                        <UploadCloud className="mx-auto mb-1.5 h-6 w-6 text-indigo-500" />
                        <p className="text-xs font-semibold text-foreground">
                          {isHi
                            ? "छवियाँ अपलोड करने के लिए क्लिक करें"
                            : "Click to upload images"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {isHi ? "3/20 छवियाँ अपलोड" : "3/20 images uploaded"}
                        </p>
                        <div className="mt-2.5 flex justify-center gap-1.5">
                          <span className="h-11 w-9 rounded border bg-slate-100 dark:bg-slate-800" />
                          <span className="h-11 w-9 rounded border bg-slate-100 dark:bg-slate-800" />
                          <span className="h-11 w-9 rounded border bg-slate-100 dark:bg-slate-800" />
                        </div>
                      </div>

                      <p className="mt-2.5 text-center text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {isHi
                          ? "+ प्रश्न पत्र (वैकल्पिक)"
                          : "+ Question paper (optional)"}
                      </p>
                      <Button
                        type="button"
                        onClick={() => navigate("/evaluate-answer-sheet")}
                        className="mt-3 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-xs font-bold text-white hover:opacity-95"
                      >
                        {isHi ? "AI से मूल्यांकन करें" : "Evaluate with AI"}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>

              {renderFeatureGrid(STUDENT_FEATURES)}
            </div>
          )}

          {/* Teachers Panel */}
          {activeTab === "teachers" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <Badge className="rounded-full bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300">
                  {isHi ? "शिक्षक उपकरण" : "Teacher tools"}
                </Badge>
                <h3 className="text-2xl font-bold">
                  {isHi ? "शिक्षकों के लिए" : "For Teachers"}
                </h3>
                <p className="basis-full text-sm text-muted-foreground">
                  {isHi
                    ? "घंटों का नहीं, मिनटों में पेपर तैयार करें"
                    : "Set a paper in minutes, not hours"}
                </p>
              </div>
              {renderFeatureGrid(TEACHER_FEATURES)}
            </div>
          )}

          {/* Schools Panel */}
          {activeTab === "schools" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <Badge className="rounded-full bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300">
                  {isHi ? "संस्थान" : "Institutions"}
                </Badge>
                <h3 className="text-2xl font-bold">
                  {isHi ? "स्कूलों के लिए" : "For Schools"}
                </h3>
                <p className="basis-full text-sm text-muted-foreground">
                  {isHi
                    ? "हर कक्षा और शिक्षक के लिए एक पोर्टल"
                    : "One portal for every class and teacher"}
                </p>
              </div>
              {renderFeatureGrid(SCHOOL_FEATURES)}
            </div>
          )}
        </section>

        {/* Powered by AI Band */}
        <section className="mt-16 rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-6 sm:p-10 text-white shadow-xl">
          <div className="mx-auto max-w-2xl text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {isHi ? "AI द्वारा संचालित" : "Powered by AI"}
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-4xl">
              {isHi
                ? "AI जो सारा कठिन काम संभालता है"
                : "AI that does the heavy lifting"}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-blue-100/85">
              {isHi
                ? "AI पर्दे के पीछे तीन तरीकों से काम करता है, ताकि छात्र अधिक सीखें और शिक्षकों का कागज़ी काम कम हो।"
                : "AI works in three ways behind the scenes, so students learn more and teachers spend less time on paperwork."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: Sparkles,
                title: isHi ? "निर्माण (Generates)" : "Generates",
                desc: isHi
                  ? "AI सेकंडों में पाठ्यक्रम के विषयों और अध्याय सामग्री से MCQ बनाता है।"
                  : "AI builds MCQs from syllabus topics and chapter content in seconds.",
              },
              {
                icon: Lightbulb,
                title: isHi ? "व्याख्या (Explains)" : "Explains",
                desc: isHi
                  ? "AI सीखने में मदद के लिए हर उत्तर की स्पष्ट व्याख्या लिखता है।"
                  : "AI writes a clear explanation for every answer to support learning.",
              },
              {
                icon: FileCheck2,
                title: isHi ? "मूल्यांकन (Evaluates)" : "Evaluates",
                desc: isHi
                  ? "AI लिखित उत्तर पुस्तिकाओं की फोटो (एक बार में 20 तक) की समीक्षा कर फीडबैक देता है।"
                  : "AI reviews photos of written answer sheets (up to 20 at a time) and gives feedback.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur"
                >
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold">{item.title}</h3>
                  <p className="mt-1 text-sm text-blue-100/80 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="mt-6 text-center text-xs sm:text-sm text-blue-200/75">
            {isHi
              ? "AI आउटपुट एक सहायक ड्राफ्ट है। शिक्षकों को बनाए गए प्रश्नों की समीक्षा करनी चाहिए और छात्रों को अपनी पाठ्यपुस्तकों से मिलान करना चाहिए।"
              : "AI output is a helpful draft. Teachers should review generated questions, and students should cross-check with their textbooks."}
          </p>
        </section>

        {/* 3 Steps */}
        <section className="pt-16">
          <div className="mx-auto max-w-2xl text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              {isHi ? "शिक्षकों और स्कूलों के लिए" : "For teachers & schools"}
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-4xl">
              {isHi
                ? "पेपर से परिणाम तक केवल 3 चरणों में"
                : "From paper to results in 3 steps"}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                num: 1,
                title: isHi ? "बनाएँ (Generate)" : "Generate",
                desc: isHi
                  ? "कक्षा, विषय और अध्याय चुनें। AI पेपर तैयार करता है; आप समीक्षा और संपादन करें।"
                  : "Choose class, subject and chapters. AI drafts the paper; you review and edit.",
              },
              {
                num: 2,
                title: isHi ? "आयोजित करें (Conduct)" : "Conduct",
                desc: isHi
                  ? "समय तय करें, लिंक या कोड साझा करें, और छात्र ऑनलाइन टेस्ट दें।"
                  : "Set the time, share the link or code, and students take the test online.",
              },
              {
                num: 3,
                title: isHi ? "विश्लेषण करें (Analyse)" : "Analyse",
                desc: isHi
                  ? "उत्तर अपने आप जाँचे जाते हैं। तुरंत स्कोर और प्रश्न-वार परिणाम देखें।"
                  : "Answers are graded automatically. See scores and question-wise results instantly.",
              },
            ].map((step) => (
              <Card
                key={step.num}
                className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
              >
                <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {step.num}
                </span>
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                  {step.desc}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Coverage */}
        <section className="pt-16">
          <div className="mx-auto max-w-2xl text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              {isHi ? "कवरेज" : "Coverage"}
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-4xl">
              {isHi ? "कक्षाएँ और विषय" : "Classes and subjects"}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground">
              {isHi
                ? "CBSE पाठ्यक्रम और NCERT पाठ्यपुस्तकों के संदर्भ में तैयार सामग्री।"
                : "Content prepared with reference to the CBSE syllabus and NCERT textbooks."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
              <h3 className="mb-4 text-lg font-bold">
                {isHi ? "कक्षाएँ" : "Classes"}
              </h3>
              <div className="flex flex-wrap gap-3">
                {["VI", "VII", "VIII", "IX", "X"].map((cls) => (
                  <span
                    key={cls}
                    className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-xl font-bold text-primary"
                  >
                    {cls}
                  </span>
                ))}
              </div>
            </Card>

            <Card className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
              <h3 className="mb-4 text-lg font-bold">
                {isHi ? "विषय" : "Subjects"}
              </h3>
              <div className="flex flex-wrap gap-2">
                {(isHi
                  ? [
                      "गणित (Mathematics)",
                      "विज्ञान (Science)",
                      "सामाजिक विज्ञान (Social Science)",
                      "अंग्रेज़ी (English)",
                      "हिंदी (Hindi)",
                      "अन्य भाषा विषय",
                    ]
                  : [
                      "Mathematics",
                      "Science",
                      "Social Science",
                      "English",
                      "Hindi",
                      "Other language subjects",
                    ]
                ).map((subject) => (
                  <Badge
                    key={subject}
                    variant="outline"
                    className="rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium"
                  >
                    {subject}
                  </Badge>
                ))}
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                {isHi
                  ? "प्रत्येक कक्षा के लिए पूर्ण विषय और अध्याय सूची ऐप में दिखाई जाती है। नई सामग्री नियमित रूप से जोड़ी जाती है।"
                  : "The full subject and chapter list for each class is shown in the app. New content is added regularly."}
              </p>
            </Card>
          </div>
        </section>

        {/* Notice */}
        <div
          role="note"
          className="mt-14 flex items-start gap-3 rounded-2xl border border-amber-300 border-l-4 border-l-amber-500 bg-amber-50/90 p-5 text-sm text-amber-950 shadow-sm dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="leading-relaxed">
            {isHi ? (
              <>
                <strong>कृपया ध्यान दें:</strong> MCQGyaan AI केवल एक{" "}
                <strong>मॉक टेस्ट और अभ्यास प्लेटफॉर्म</strong> है। यह CBSE या
                NCERT से संबद्ध नहीं है और परीक्षा में पास होने, अंक या किसी भी
                परिणाम की <strong>गारंटी नहीं देता</strong>। हमारे{" "}
                <button
                  type="button"
                  onClick={() => navigate("/faqs")}
                  className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
                >
                  FAQs और कानूनी अस्वीकरण
                </button>{" "}
                पढ़ें।
              </>
            ) : (
              <>
                <strong>Please note:</strong> MCQGyaan AI is a{" "}
                <strong>mock test and practice platform</strong>. It is not
                affiliated with CBSE or NCERT and does{" "}
                <strong>not guarantee</strong> passing, marks or any exam
                result. Read our{" "}
                <button
                  type="button"
                  onClick={() => navigate("/faqs")}
                  className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
                >
                  FAQs &amp; legal disclaimers
                </button>
                .
              </>
            )}
          </p>
        </div>

        {/* Final CTA */}
        <section className="mt-12 rounded-3xl bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 px-6 py-12 text-center text-white shadow-xl">
          <h2 className="text-2xl font-bold sm:text-4xl">
            {isHi ? "शुरू करने के लिए तैयार हैं?" : "Ready to get started?"}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-blue-100/90">
            {isHi
              ? "छात्र निःशुल्क अभ्यास करें। शिक्षक और स्कूल मिनटों में पेपर बना सकते हैं और ऑनलाइन टेस्ट ले सकते हैं।"
              : "Students practise free. Teachers and schools can generate papers and run online tests in minutes."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              onClick={() => navigate("/")}
              className="h-11 rounded-xl bg-amber-500 px-6 text-sm sm:text-base font-semibold text-slate-950 hover:bg-amber-400"
            >
              {isHi ? "MCQGyaan AI पर जाएँ" : "Go to MCQGyaan AI"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/faqs")}
              className="h-11 rounded-xl border-white/40 bg-transparent px-6 text-sm sm:text-base font-semibold text-white hover:bg-white/10 hover:text-white"
            >
              {isHi ? "FAQs पढ़ें" : "Read the FAQs"}
            </Button>
          </div>
        </section>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          {isHi
            ? "© 2026 MaxBrain Tech. MCQGyaan AI एक स्वतंत्र अभ्यास प्लेटफॉर्म है और यह CBSE, NCERT या किसी भी सरकारी संस्था से संबद्ध नहीं है।"
            : "© 2026 MaxBrain Tech. MCQGyaan AI is an independent practice platform and is not affiliated with CBSE, NCERT or any government body."}
        </p>
      </main>
    </div>
  );
}
