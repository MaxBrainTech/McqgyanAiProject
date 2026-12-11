import { useEffect, useState, type ComponentType } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
  description: string;
}

const STUDENT_FEATURES: FeatureItem[] = [
  {
    icon: BookOpen,
    title: "2.5 lakh+ free question bank",
    description:
      "More than 2,50,000 questions for Classes VI–X, completely free for students. No payment needed to practise.",
  },
  {
    icon: Target,
    title: "Chapter-wise mock tests",
    description:
      "Choose your class, subject and chapters, and start a test in seconds. Revise exactly what you studied today.",
  },
  {
    icon: Zap,
    title: "Instant results",
    description:
      "See your score the moment you submit, with the correct answer for every question.",
  },
  {
    icon: Lightbulb,
    title: "AI explanations",
    description:
      "Every answer comes with an AI explanation, so you learn why an option is right, not just which one.",
  },
  {
    icon: RefreshCw,
    title: "Fresh questions on repeat",
    description:
      "The large question bank means a new mix of questions each time you revise a chapter.",
  },
  {
    icon: Link2,
    title: "Join teacher tests",
    description:
      "Enter the link or code your teacher shares and take class tests online.",
  },
  {
    icon: BarChart3,
    title: "Results & progress",
    description:
      "Your tests and scores are saved in your account, so you can see where you are improving.",
  },
  {
    icon: MonitorSmartphone,
    title: "Any device, no install",
    description:
      "Works in the browser on mobile, tablet, laptop or desktop.",
  },
];

const TEACHER_FEATURES: FeatureItem[] = [
  {
    icon: Sparkles,
    title: "AI MCQ paper generator",
    description:
      "Pick class, subject, chapters and number of questions, and AI drafts a complete MCQ paper for you.",
  },
  {
    icon: Layers,
    title: "Question bank access",
    description:
      "Combine AI-generated questions with questions from the 2.5 lakh+ question bank.",
  },
  {
    icon: Edit3,
    title: "Review & edit every question",
    description:
      "Edit, replace or remove any question or option before you save. You stay in control of the final paper.",
  },
  {
    icon: PenLine,
    title: "Custom teacher tests",
    description:
      "Add your own questions to build tests that match your classroom teaching.",
  },
  {
    icon: Clock3,
    title: "Timed online exams",
    description:
      "Set duration and schedule, and run tests online with your students.",
  },
  {
    icon: Link2,
    title: "Share by link or code",
    description:
      "Send one link or test code to the whole class, with no extra setup for students.",
  },
  {
    icon: CheckSquare,
    title: "Automatic grading",
    description:
      "MCQ answers are checked instantly against the answer key, so there's no manual correction.",
  },
  {
    icon: BarChart3,
    title: "Question-wise analysis",
    description:
      "See overall results and how the class did on each question to spot weak topics.",
  },
  {
    icon: Flag,
    title: "Fix & re-check",
    description:
      "Found a wrong answer key? Correct the question and review the affected results.",
  },
];

const SCHOOL_FEATURES: FeatureItem[] = [
  {
    icon: GraduationCap,
    title: "School-wide portal",
    description:
      "Onboard teachers and students and run assessments across Classes VI–X from one place.",
  },
  {
    icon: Users,
    title: "Teacher & student accounts",
    description:
      "Teachers create and conduct tests; students attempt them with their own accounts.",
  },
  {
    icon: CheckSquare,
    title: "Internal tests & practice",
    description:
      "Run unit tests, chapter tests and practice assessments online, with less printing and manual checking.",
  },
  {
    icon: BarChart3,
    title: "Class-level results",
    description:
      "Review results across classes and subjects to support teaching decisions.",
  },
  {
    icon: Shuffle,
    title: "Time-bound tests",
    description:
      "Time limits and test settings help keep online assessments fair.",
  },
  {
    icon: Lock,
    title: "Student data privacy",
    description:
      "Student data is used only to run the service, in line with Indian data protection law.",
  },
  {
    icon: Headphones,
    title: "Onboarding support",
    description:
      "Our team helps your school set up accounts and get teachers started.",
  },
];

export default function FeaturesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<AudienceKey>("students");

  useEffect(() => {
    const rawHash = location.hash.replace(/^#/, "") as AudienceKey;
    if (rawHash === "students" || rawHash === "teachers" || rawHash === "schools") {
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
              {item.title}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {item.description}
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
            Features
          </Badge>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-tight">
            Practise smarter. Teach faster.{" "}
            <span className="text-amber-300">Assess better.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base text-blue-100/90 sm:text-lg leading-relaxed">
            MCQGyaan AI is an AI-powered MCQ practice and online test platform
            for CBSE Class VI–X. It brings students, teachers and schools
            together on one simple portal.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => navigate("/")}
              className="h-11 rounded-xl bg-amber-500 px-6 text-sm sm:text-base font-semibold text-slate-950 hover:bg-amber-400"
            >
              Start practising free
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
              Explore features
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
              2.5 lakh+
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              Questions in the bank
            </p>
          </div>
          <div className="p-5 text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-primary">
              VI – X
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              Classes covered
            </p>
          </div>
          <div className="p-5 text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-primary">
              CBSE
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              Syllabus &amp; NCERT based
            </p>
          </div>
          <div className="p-5 text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-primary">
              ₹0
            </p>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              For student practice
            </p>
          </div>
        </Card>

        {/* Tabbed Features Section */}
        <section id="explore" className="pt-14 sm:pt-16">
          <div className="mx-auto max-w-2xl text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              25 features, 3 audiences
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">
              Built for everyone in the classroom
            </h2>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground">
              Choose who you are to see the features made for you.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Choose audience"
            className="mx-auto mb-8 flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-2xl border bg-muted/60 p-1.5"
          >
            {(
              [
                { key: "students", label: "Students" },
                { key: "teachers", label: "Teachers" },
                { key: "schools", label: "Schools" },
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
                  Free
                </Badge>
                <h3 className="text-2xl font-bold">For Students</h3>
                <p className="basis-full text-sm text-muted-foreground">
                  Free practice that explains every answer
                </p>
              </div>

              {/* Answer Sheet Evaluator Spotlight */}
              <Card className="relative overflow-hidden rounded-3xl border border-indigo-200 bg-gradient-to-br from-white via-indigo-50/40 to-purple-50/70 p-6 sm:p-8 shadow-md dark:border-indigo-900/50 dark:from-slate-900 dark:via-indigo-950/20 dark:to-purple-950/20">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-7 space-y-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      New · AI-powered
                    </span>
                    <h4 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-400 dark:to-violet-400">
                      Answer Sheet Evaluator
                    </h4>
                    <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                      Practised on paper? Take photos of your written answer
                      sheets, upload them, and get{" "}
                      <strong className="text-foreground">
                        AI-powered feedback
                      </strong>{" "}
                      on your answers.
                    </p>

                    <ol className="space-y-3 pt-1">
                      {[
                        {
                          title: "Add your details",
                          optional: true,
                          desc: "Name, class and subject for more personalised feedback.",
                        },
                        {
                          title: "Upload answer sheets",
                          optional: false,
                          desc: "Up to 20 images of your answer sheets in one go.",
                        },
                        {
                          title: "Add the question paper",
                          optional: true,
                          desc: "Upload question paper images for more accurate evaluation.",
                        },
                        {
                          title: "Get AI feedback",
                          optional: false,
                          desc: "See what you got right, what you missed, and how to improve your answers.",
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
                                Optional
                              </span>
                            )}
                            <p className="mt-0.5">{step.desc}</p>
                          </div>
                        </li>
                      ))}
                    </ol>

                    <p className="text-xs text-muted-foreground">
                      Feedback is indicative and meant to help you improve. It
                      is not official marking.
                    </p>
                  </div>

                  {/* Mock Preview Card */}
                  <div className="lg:col-span-5">
                    <div className="mx-auto max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-950 lg:rotate-1">
                      <p className="text-center text-lg font-extrabold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                        Answer Sheet Evaluator
                      </p>
                      <p className="mt-0.5 text-center text-xs text-muted-foreground">
                        Upload answer sheets and get AI-powered feedback
                      </p>

                      <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] font-semibold text-muted-foreground">
                        <span>Student Name</span>
                        <span>Class Level</span>
                        <span>Subject</span>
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
                          Click to upload images
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          3/20 images uploaded
                        </p>
                        <div className="mt-2.5 flex justify-center gap-1.5">
                          <span className="h-11 w-9 rounded border bg-slate-100 dark:bg-slate-800" />
                          <span className="h-11 w-9 rounded border bg-slate-100 dark:bg-slate-800" />
                          <span className="h-11 w-9 rounded border bg-slate-100 dark:bg-slate-800" />
                        </div>
                      </div>

                      <p className="mt-2.5 text-center text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        + Question paper (optional)
                      </p>
                      <Button
                        type="button"
                        onClick={() => navigate("/evaluate-answer-sheet")}
                        className="mt-3 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-xs font-bold text-white hover:opacity-95"
                      >
                        Evaluate with AI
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
                  Teacher tools
                </Badge>
                <h3 className="text-2xl font-bold">For Teachers</h3>
                <p className="basis-full text-sm text-muted-foreground">
                  Set a paper in minutes, not hours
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
                  Institutions
                </Badge>
                <h3 className="text-2xl font-bold">For Schools</h3>
                <p className="basis-full text-sm text-muted-foreground">
                  One portal for every class and teacher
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
              Powered by AI
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-4xl">
              AI that does the heavy lifting
            </h2>
            <p className="mt-2 text-sm sm:text-base text-blue-100/85">
              AI works in three ways behind the scenes, so students learn more
              and teachers spend less time on paperwork.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: Sparkles,
                title: "Generates",
                desc: "AI builds MCQs from syllabus topics and chapter content in seconds.",
              },
              {
                icon: Lightbulb,
                title: "Explains",
                desc: "AI writes a clear explanation for every answer to support learning.",
              },
              {
                icon: FileCheck2,
                title: "Evaluates",
                desc: "AI reviews photos of written answer sheets (up to 20 at a time) and gives feedback.",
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
            AI output is a helpful draft. Teachers should review generated
            questions, and students should cross-check with their textbooks.
          </p>
        </section>

        {/* 3 Steps */}
        <section className="pt-16">
          <div className="mx-auto max-w-2xl text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              For teachers &amp; schools
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-4xl">
              From paper to results in 3 steps
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                num: 1,
                title: "Generate",
                desc: "Choose class, subject and chapters. AI drafts the paper; you review and edit.",
              },
              {
                num: 2,
                title: "Conduct",
                desc: "Set the time, share the link or code, and students take the test online.",
              },
              {
                num: 3,
                title: "Analyse",
                desc: "Answers are graded automatically. See scores and question-wise results instantly.",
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
              Coverage
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-4xl">
              Classes and subjects
            </h2>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground">
              Content prepared with reference to the CBSE syllabus and NCERT
              textbooks.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
              <h3 className="mb-4 text-lg font-bold">Classes</h3>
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
              <h3 className="mb-4 text-lg font-bold">Subjects</h3>
              <div className="flex flex-wrap gap-2">
                {[
                  "Mathematics",
                  "Science",
                  "Social Science",
                  "English",
                  "Hindi",
                  "Other language subjects",
                ].map((subject) => (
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
                The full subject and chapter list for each class is shown in the
                app. New content is added regularly.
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
            <strong>Please note:</strong> MCQGyaan AI is a{" "}
            <strong>mock test and practice platform</strong>. It is not
            affiliated with CBSE or NCERT and does{" "}
            <strong>not guarantee</strong> passing, marks or any exam result.
            Read our{" "}
            <button
              type="button"
              onClick={() => navigate("/faqs")}
              className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
            >
              FAQs &amp; legal disclaimers
            </button>
            .
          </p>
        </div>

        {/* Final CTA */}
        <section className="mt-12 rounded-3xl bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 px-6 py-12 text-center text-white shadow-xl">
          <h2 className="text-2xl font-bold sm:text-4xl">
            Ready to get started?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-blue-100/90">
            Students practise free. Teachers and schools can generate papers and
            run online tests in minutes.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              type="button"
              onClick={() => navigate("/")}
              className="h-11 rounded-xl bg-amber-500 px-6 text-sm sm:text-base font-semibold text-slate-950 hover:bg-amber-400"
            >
              Go to MCQGyaan AI
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/faqs")}
              className="h-11 rounded-xl border-white/40 bg-transparent px-6 text-sm sm:text-base font-semibold text-white hover:bg-white/10 hover:text-white"
            >
              Read the FAQs
            </Button>
          </div>
        </section>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          © 2026 MaxBrain Tech. MCQGyaan AI is an independent practice platform
          and is not affiliated with CBSE, NCERT or any government body.
        </p>
      </main>
    </div>
  );
}
