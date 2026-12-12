import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Building2,
  ChevronDown,
  FileText,
  GraduationCap,
  HelpCircle,
  Mail,
  Scale,
  Search,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type CategoryId =
  | "all"
  | "general"
  | "students"
  | "teachers"
  | "schools"
  | "ai"
  | "account"
  | "legal";

interface FaqItem {
  id: string;
  cat: Exclude<CategoryId, "all">;
  question: string;
  searchText: string;
  answer: ReactNode;
}

const SUPPORT_EMAIL = "mcqgyaanai@gmail.com";

const CATEGORIES: Array<{
  id: Exclude<CategoryId, "all">;
  label: string;
  labelHi: string;
  icon: typeof HelpCircle;
  isLegal?: boolean;
}> = [
  { id: "general", label: "About", labelHi: "परिचय", icon: HelpCircle },
  { id: "students", label: "Students", labelHi: "छात्र", icon: GraduationCap },
  { id: "teachers", label: "Teachers", labelHi: "शिक्षक", icon: Users },
  { id: "schools", label: "Schools", labelHi: "स्कूल", icon: Building2 },
  { id: "ai", label: "AI & Accuracy", labelHi: "AI और सटीकता", icon: Sparkles },
  { id: "account", label: "Account & Support", labelHi: "खाता और सहायता", icon: Settings },
  { id: "legal", label: "Legal & Disclaimers", labelHi: "कानूनी और अस्वीकरण", icon: Scale, isLegal: true },
];

export default function Faqs() {
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const isHi = i18n.language?.toLowerCase().startsWith("hi");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryId>("all");
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const [showBackToTop, setShowBackToTop] = useState(false);

  const openFaqByHash = (id: string) => {
    if (!id) return;
    setActiveCategory("all");
    setSearch("");
    setOpenIds((prev) => ({ ...prev, [id]: true }));
    window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 60);
  };

  const faqItems: FaqItem[] = useMemo(
    () => [
      // About (5)
      {
        id: "what-is",
        cat: "general",
        question: "What is MCQGyaan AI?",
        searchText:
          "what is mcqgyaan ai ai-based online practice evaluation platform cbse class vi to x students free mock tests explanations teachers generate mcq question papers schools online assessments maxbrain tech",
        answer: (
          <div className="space-y-2.5">
            <p>
              MCQGyaan AI is an AI-based online practice and evaluation platform
              for <strong>CBSE Class VI to Class X</strong>. It helps:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Students</strong> practise with free mock tests and
                instant explanations.
              </li>
              <li>
                <strong>Teachers</strong> generate MCQ question papers with AI
                and conduct online tests.
              </li>
              <li>
                <strong>Schools</strong> run online assessments for their
                classes on one portal.
              </li>
            </ul>
            <p>The platform is operated by MaxBrain Tech.</p>
          </div>
        ),
      },
      {
        id: "who-for",
        cat: "general",
        question: "Who can use it?",
        searchText:
          "who can use it students class vi-x teachers tutors coaching centres schools parents under 18 parent guardian legal children data",
        answer: (
          <p>
            Students of Class VI–X, teachers, tutors, coaching centres and
            schools. Parents can also use it to follow their child&apos;s
            practice. Users under 18 should use the platform with a parent&apos;s
            or guardian&apos;s knowledge (see{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("children-data")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              Legal: children&apos;s data
            </button>
            ).
          </p>
        ),
      },
      {
        id: "classes-subjects",
        cat: "general",
        question: "Which classes and subjects are covered?",
        searchText:
          "which classes and subjects covered vi vii viii ix x cbse curriculum mathematics science social science language chapter list",
        answer: (
          <p>
            Classes <strong>VI, VII, VIII, IX and X</strong>, following the CBSE
            curriculum. Subjects include Mathematics, Science, Social Science
            and language subjects. The full, up-to-date subject and chapter list
            is shown inside the app after you choose your class. We add content
            over time.
          </p>
        ),
      },
      {
        id: "syllabus",
        cat: "general",
        question: "Are the questions based on the CBSE / NCERT syllabus?",
        searchText:
          "questions based on cbse ncert syllabus textbooks independent platform not affiliated endorsed government body",
        answer: (
          <p>
            Yes. Questions are prepared with reference to the current CBSE
            syllabus and NCERT textbooks. However, MCQGyaan AI is an independent
            platform and is{" "}
            <strong>
              not affiliated with or endorsed by CBSE, NCERT or any government
              body
            </strong>{" "}
            (see{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("not-affiliated")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              Legal
            </button>
            ).
          </p>
        ),
      },
      {
        id: "install",
        cat: "general",
        question: "Do I need to install anything?",
        searchText:
          "do i need to install anything web browser mobile phone tablet laptop desktop chrome edge safari firefox internet",
        answer: (
          <p>
            No. MCQGyaan AI runs in a web browser on a mobile phone, tablet,
            laptop or desktop. A recent version of Chrome, Edge, Safari or
            Firefox and a stable internet connection are all you need.
          </p>
        ),
      },

      // Students (6)
      {
        id: "free",
        cat: "students",
        question: "Is it really free for students?",
        searchText:
          "is it really free for students 2.5 lakh 250000 questions bank practice mock tests no payment paid features",
        answer: (
          <div className="space-y-2.5">
            <p>
              Yes. Students get free access to our question bank of{" "}
              <strong>more than 2.5 lakh (250,000) questions</strong> for
              practice. No payment is needed to practise mock tests.
            </p>
            <p>
              If we ever introduce optional paid features, they will be clearly
              marked and you will never be charged without choosing to pay.
            </p>
          </div>
        ),
      },
      {
        id: "start-test",
        cat: "students",
        question: "How do I take a mock test?",
        searchText:
          "how do i take a mock test sign up log in class subject chapters number of questions submit result",
        answer: (
          <div className="space-y-2.5">
            <ol className="list-decimal pl-5 space-y-1">
              <li>Sign up or log in.</li>
              <li>Choose your class and subject.</li>
              <li>
                Pick one or more chapters (and the number of questions, where
                offered).
              </li>
              <li>Start the test, answer the questions and submit.</li>
            </ol>
            <p>Your result appears as soon as you submit.</p>
          </div>
        ),
      },
      {
        id: "explanations",
        cat: "students",
        question: "Will I see the correct answers and explanations?",
        searchText:
          "will i see correct answers explanations score ai-generated explanation learning aid textbook teacher report",
        answer: (
          <p>
            Yes. After you submit, you can see your score, the correct answer
            for each question and an AI-generated explanation so you understand{" "}
            <em>why</em> an answer is right. Explanations are a learning aid; if
            one looks unclear or wrong, please check your textbook or ask your
            teacher, and report it to us.
          </p>
        ),
      },
      {
        id: "retake",
        cat: "students",
        question: "Can I practise the same chapter again?",
        searchText:
          "can i practise same chapter again repeat attempts fresh mix questions revision",
        answer: (
          <p>
            Yes. Because the question bank is large, repeat attempts on a
            chapter usually bring a fresh mix of questions, which makes revision
            more useful.
          </p>
        ),
      },
      {
        id: "answer-eval",
        cat: "students",
        question: "What is answer sheet evaluation?",
        searchText:
          "what is answer sheet evaluation ai review written answers feedback accuracy missing points presentation indicative official marks",
        answer: (
          <p>
            This feature uses AI to review your written answers and give
            feedback on accuracy, missing points and presentation. The feedback
            and any score it shows are <strong>indicative only</strong>. They
            are meant to help you improve and are not official marks. Board and
            school examiners may mark differently.
          </p>
        ),
      },
      {
        id: "teacher-test",
        cat: "students",
        question: "How do I take a test my teacher has assigned?",
        searchText:
          "how do i take a test my teacher assigned test link code shared log in time window results",
        answer: (
          <p>
            Open the test link or enter the test code your teacher shared, log
            in, and start the test within the time window your teacher has set.
            Results may be visible to you immediately or after your teacher
            releases them, depending on your teacher&apos;s settings.
          </p>
        ),
      },

      // Teachers (5)
      {
        id: "paper-gen",
        cat: "teachers",
        question: "How does the AI paper generator work?",
        searchText:
          "how does ai paper generator work class subject chapters number of questions drafts mcqs review edit replace remove saving",
        answer: (
          <p>
            Choose the class, subject, chapters and number of questions.
            MCQGyaan AI drafts MCQs using AI and our question bank. You can then
            review, edit, replace or remove any question before saving the
            paper.
          </p>
        ),
      },
      {
        id: "edit-questions",
        cat: "teachers",
        question: "Can I edit AI-generated questions?",
        searchText:
          "can i edit ai-generated questions review every question unclear wrong option incorrect answer key final decision",
        answer: (
          <p>
            Yes, and we strongly recommend that you{" "}
            <strong>review every question before using it with students</strong>
            . AI can occasionally produce an unclear question, a wrong option or
            an incorrect answer key. As the teacher, you make the final decision
            on the paper.
          </p>
        ),
      },
      {
        id: "conduct-exam",
        cat: "teachers",
        question: "How do I conduct an online test with my students?",
        searchText:
          "how do i conduct online test with my students create generate duration schedule share link code checked automatically results",
        answer: (
          <ol className="list-decimal pl-5 space-y-1">
            <li>Create or generate the test.</li>
            <li>Set the duration and schedule.</li>
            <li>Share the test link or code with your students.</li>
            <li>
              Students attempt the test online; MCQ answers are checked
              automatically.
            </li>
            <li>View the results and question-wise performance.</li>
          </ol>
        ),
      },
      {
        id: "auto-grade",
        cat: "teachers",
        question: "Are results graded automatically?",
        searchText:
          "are results graded automatically mcq responses evaluated instantly answer key correct question review results",
        answer: (
          <p>
            Yes, MCQ responses are evaluated instantly against the answer key.
            If an answer key turns out to be wrong, correct the question and
            review the affected results before sharing them with students or
            parents.
          </p>
        ),
      },
      {
        id: "own-content",
        cat: "teachers",
        question: "Who owns the questions and papers I create?",
        searchText:
          "who owns questions papers i create rights original content maxbrain tech store display process resold republished intellectual property",
        answer: (
          <p>
            You keep the rights to the original content you write. By uploading
            it, you allow MaxBrain Tech to store, display and process it so the
            platform can work for you. Questions taken from our question bank or
            generated by our tools may be used for your teaching, but may not be
            resold or republished as a separate question bank (see{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("ip")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              Legal: intellectual property
            </button>
            ).
          </p>
        ),
      },

      // Schools (4)
      {
        id: "school-use",
        cat: "schools",
        question: "Can our school use MCQGyaan AI for all classes?",
        searchText:
          "can our school use mcqgyaan ai all classes coaching institutes onboard teachers students classes vi-x bulk accounts pricing contact",
        answer: (
          <p>
            Yes. Schools and coaching institutes can onboard their teachers and
            students and run assessments across Classes VI–X. For school
            onboarding, bulk accounts and pricing, contact us at{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        ),
      },
      {
        id: "official-exams",
        cat: "schools",
        question: "Can we use it for our school's internal exams?",
        searchText:
          "can we use it for school internal exams practice assessments responsible selection invigilation fairness supervise certify",
        answer: (
          <p>
            You may use MCQGyaan AI as a tool for internal tests and practice
            assessments. The school remains fully responsible for the exam:
            question selection, invigilation, fairness, the weight given to
            results, and communication with students and parents. MCQGyaan AI
            does not conduct, supervise or certify any examination.
          </p>
        ),
      },
      {
        id: "cheating",
        cat: "schools",
        question: "Does the platform prevent cheating?",
        searchText:
          "does platform prevent cheating time limits question shuffling copying cheat-proof supervision integrity",
        answer: (
          <p>
            Features such as time limits and question shuffling (where
            available) reduce copying, but online tests taken without
            supervision cannot be made fully cheat-proof. Where results matter,
            the school should arrange supervision. We do not guarantee the
            integrity of tests taken on student devices.
          </p>
        ),
      },
      {
        id: "school-data",
        cat: "schools",
        question: "How is our students' data handled?",
        searchText:
          "how is students data handled service running tests showing results consent parents guardians privacy children data",
        answer: (
          <p>
            Student data is used only to provide the service to your school,
            such as running tests and showing results. Schools are responsible
            for obtaining any consent required from parents or guardians before
            adding students. See the{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("privacy")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              privacy
            </button>{" "}
            and{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("children-data")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              children&apos;s data
            </button>{" "}
            answers in the Legal section.
          </p>
        ),
      },

      // AI & Accuracy (3)
      {
        id: "how-ai",
        cat: "ai",
        question: "How are questions generated by AI?",
        searchText:
          "how are questions generated by ai syllabus topics chapter content curated question bank drafts reviewed",
        answer: (
          <p>
            Our AI tools generate MCQs from syllabus topics and chapter content,
            alongside questions curated in our question bank. Generated questions
            are drafts to be reviewed, not final verified content.
          </p>
        ),
      },
      {
        id: "ai-correct",
        cat: "ai",
        question: "Are AI-generated questions and explanations always correct?",
        searchText:
          "are ai-generated questions explanations always correct accurate mistakes wrong answer key ambiguous option ncert textbook report",
        answer: (
          <p>
            No system is perfect. We work to keep content accurate, but AI can
            make mistakes: a wrong answer key, an ambiguous option or an
            inaccurate explanation. Always cross-check with your NCERT textbook
            or teacher, and report errors so we can fix them.
          </p>
        ),
      },
      {
        id: "report-error",
        cat: "ai",
        question: "How do I report a wrong question or answer?",
        searchText:
          "how do i report wrong question or answer report option email class subject chapter screenshot verified errors",
        answer: (
          <p>
            Use the report option next to the question (where available), or
            email{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            with the class, subject, chapter and a screenshot. We review reports
            and correct verified errors.
          </p>
        ),
      },

      // Account & Support (4)
      {
        id: "account-needed",
        cat: "account",
        question: "Do I need an account?",
        searchText:
          "do i need an account save tests results progress teachers assign login details private personal",
        answer: (
          <p>
            Yes. An account lets you save your tests, results and progress, and
            lets teachers assign tests to you. Keep your login details private.
            Accounts are personal and should not be shared.
          </p>
        ),
      },
      {
        id: "forgot",
        cat: "account",
        question: "I forgot my password. What should I do?",
        searchText:
          "forgot my password what should i do login page contact registered email address",
        answer: (
          <p>
            Use the <em>Forgot password</em> option on the login page. If you
            still cannot get in, contact{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            from your registered email address.
          </p>
        ),
      },
      {
        id: "delete-account",
        cat: "account",
        question: "How can I delete my account and data?",
        searchText:
          "how can i delete my account and data email registered deletion anonymise personal data school-managed",
        answer: (
          <p>
            Email{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            from your registered email address asking for deletion. We will
            delete or anonymise your personal data, except where the law
            requires us to keep certain records. For school-managed accounts,
            the request may need to go through your school.
          </p>
        ),
      },
      {
        id: "contact",
        cat: "account",
        question: "How do I contact support?",
        searchText:
          "how do i contact support email registered phone number role student teacher school description screenshot issue",
        answer: (
          <p>
            Email{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>
            . Please include your registered email or phone number, your role
            (student / teacher / school), and a short description or screenshot
            of the issue.
          </p>
        ),
      },

      // Legal & Disclaimers (16)
      {
        id: "mock-only",
        cat: "legal",
        question: "MCQGyaan AI is a mock test platform only. What does that mean?",
        searchText:
          "mock test platform only practice self-assessment teaching-support not examination body board school competitive entrance scores reports not official certificates",
        answer: (
          <p>
            MCQGyaan AI is a{" "}
            <strong>practice, self-assessment and teaching-support tool</strong>.
            It is <strong>not</strong> an examination body. It does not conduct
            board, school, competitive or entrance examinations, and the scores,
            reports and feedback it produces are{" "}
            <strong>not official results, marks or certificates</strong> and
            carry no academic recognition.
          </p>
        ),
      },
      {
        id: "no-guarantee",
        cat: "legal",
        question:
          "Do you guarantee that I will pass or score well in my exams?",
        searchText:
          "guarantee pass score well exams no guarantee warranty promise passing failing marks grades percentages ranks admissions scholarships",
        answer: (
          <div className="space-y-2.5">
            <p>
              <strong>No.</strong> MaxBrain Tech gives{" "}
              <strong>
                no guarantee, warranty, promise or commitment
              </strong>{" "}
              of any kind about passing or failing any examination, marks,
              grades, percentages, ranks, admissions, scholarships or any other
              academic outcome.
            </p>
            <p>
              Your performance on mock tests is{" "}
              <strong>not a prediction</strong> of your performance in a real
              examination. Real results depend on many factors outside our
              control, including your preparation, the actual question paper,
              marking schemes and exam conditions. Any decision you make about
              your studies remains your own responsibility and that of your
              parents, guardians and teachers.
            </p>
          </div>
        ),
      },
      {
        id: "not-affiliated",
        cat: "legal",
        question:
          "Is MCQGyaan AI affiliated with CBSE, NCERT or the Government?",
        searchText:
          "affiliated with cbse ncert government central board secondary education state board independent trademarks",
        answer: (
          <p>
            No. MCQGyaan AI and MaxBrain Tech are independent and are{" "}
            <strong>
              not affiliated with, authorised, sponsored or endorsed by
            </strong>{" "}
            the Central Board of Secondary Education (CBSE), NCERT, any State
            Board, or any government authority. The names CBSE and NCERT are
            used only to describe the syllabus our content refers to. All
            trademarks belong to their respective owners.
          </p>
        ),
      },
      {
        id: "content-disclaimer",
        cat: "legal",
        question: "Is the content guaranteed to be error-free?",
        searchText:
          "content guaranteed error-free as is as available educational practice errors syllabus changes verify official textbooks",
        answer: (
          <p>
            No. All content, including the question bank, AI-generated
            questions, answer keys, explanations and answer-sheet feedback, is
            provided <strong>&quot;as is&quot; and &quot;as available&quot;</strong>{" "}
            for educational practice. It may contain errors or may not reflect
            the latest syllabus changes. Please verify important information
            with official textbooks, your teachers or the relevant board.
          </p>
        ),
      },
      {
        id: "liability",
        cat: "legal",
        question: "What is MaxBrain Tech's liability?",
        searchText:
          "maxbrain tech liability applicable law direct indirect incidental consequential loss examination results service interruptions terms of use",
        answer: (
          <div className="space-y-2.5">
            <p>
              To the maximum extent permitted by applicable law, MaxBrain Tech
              and its team will not be liable for any direct, indirect,
              incidental or consequential loss arising from:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>examination results or academic decisions;</li>
              <li>
                reliance on any question, answer, explanation or evaluation on
                the platform;
              </li>
              <li>
                how a teacher or school designs, conducts or uses a test or its
                results;
              </li>
              <li>
                service interruptions, technical errors, or loss of data or test
                attempts.
              </li>
            </ul>
            <p>
              Where liability cannot be excluded by law, it is limited as set
              out in our Terms of Use.
            </p>
          </div>
        ),
      },
      {
        id: "teacher-responsibility",
        cat: "legal",
        question:
          "Who is responsible when a teacher or school conducts a test?",
        searchText:
          "who is responsible when teacher school conducts test content fairness supervision results software tool",
        answer: (
          <p>
            The teacher or school that creates and conducts the test is
            responsible for its content, fairness, supervision, the use of its
            results, and communication with students and parents. MCQGyaan AI
            only provides the software tool.
          </p>
        ),
      },
      {
        id: "privacy",
        cat: "legal",
        question: "What personal data do you collect and how is it used?",
        searchText:
          "personal data collect how used name email phone number class school test responses scores privacy policy information technology act dpdp 2023",
        answer: (
          <p>
            We may collect your name, email or phone number, class, school, test
            responses, scores and basic device/usage information. We use it to
            provide and improve the service, show results and progress, and
            offer support. We do <strong>not</strong> sell personal data. Data
            is handled in line with our Privacy Policy and applicable Indian
            law, including the Information Technology Act, 2000 and the Digital
            Personal Data Protection Act, 2023, as applicable.
          </p>
        ),
      },
      {
        id: "children-data",
        cat: "legal",
        question: "How do you handle data of students under 18?",
        searchText:
          "handle data students under 18 children consent supervision parent legal guardian verifiable parental targeted advertising delete",
        answer: (
          <p>
            Most of our users are children. Students under 18 should use
            MCQGyaan AI{" "}
            <strong>
              with the consent and supervision of a parent or legal guardian
            </strong>
            . Where the law requires verifiable parental consent, we or the
            student&apos;s school (for school-managed accounts) will seek it. We
            do not use children&apos;s data for targeted advertising or
            behavioural tracking. Parents may contact us to review or delete
            their child&apos;s data.
          </p>
        ),
      },
      {
        id: "ip",
        cat: "legal",
        question: "Can I copy or reuse the question bank?",
        searchText:
          "copy reuse question bank intellectual property owned licensed maxbrain tech personal non-commercial scrape download bulk resell republish",
        answer: (
          <p>
            The platform, software, design, question bank and other content are
            owned by or licensed to MaxBrain Tech. You may use them for{" "}
            <strong>personal, non-commercial educational purposes</strong>, and
            teachers may use them with their own students. You may not copy,
            scrape, download in bulk, resell, republish or build a competing
            product from our content without written permission.
          </p>
        ),
      },
      {
        id: "acceptable-use",
        cat: "legal",
        question: "What is not allowed on the platform?",
        searchText:
          "what is not allowed platform sharing accounts abusive copyrighted hack disrupt scrape reverse-engineer cheating suspend terminate",
        answer: (
          <div className="space-y-2.5">
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Sharing accounts, or taking a test on someone else&apos;s
                behalf;
              </li>
              <li>
                Uploading unlawful, abusive, copyrighted or misleading content;
              </li>
              <li>
                Attempting to hack, disrupt, scrape or reverse-engineer the
                platform;
              </li>
              <li>
                Using the platform to facilitate cheating in any official
                examination.
              </li>
            </ul>
            <p>
              We may suspend or terminate accounts that break these rules.
            </p>
          </div>
        ),
      },
      {
        id: "free-change",
        cat: "legal",
        question: "Will the free question bank always stay free?",
        searchText:
          "will free question bank always stay free mission withdraw features optional paid plans material changes honoured purchase",
        answer: (
          <p>
            Free practice for students is part of our mission. However, we may
            add, change or withdraw features and content, or introduce optional
            paid plans, at any time. Material changes will be communicated on the
            website or in the app. Any paid plan you have already bought will be
            honoured according to the terms that applied at purchase.
          </p>
        ),
      },
      {
        id: "refunds",
        cat: "legal",
        question: "What is the refund policy for paid plans?",
        searchText:
          "refund policy paid plans teacher school plans governed at time of purchase free features no refund",
        answer: (
          <p>
            Where any paid plan applies (for example, teacher or school plans),
            refunds are governed by the Refund Policy shown at the time of
            purchase. Free features involve no payment, so no refund applies to
            them.
          </p>
        ),
      },
      {
        id: "availability",
        cat: "legal",
        question: "Do you guarantee the platform will always be available?",
        searchText:
          "guarantee platform always available uninterrupted error-free maintenance internet outages technical issues connectivity",
        answer: (
          <p>
            We aim for reliable service but cannot guarantee uninterrupted or
            error-free availability. Maintenance, internet outages or technical
            issues may occasionally interrupt a test. We are not responsible for
            attempts lost because of connectivity or device problems on the
            user&apos;s side.
          </p>
        ),
      },
      {
        id: "grievance",
        cat: "legal",
        question: "Is there a grievance officer?",
        searchText:
          "grievance officer information technology act 2000 complaints content personal data",
        answer: (
          <p>
            Yes. In accordance with the Information Technology Act, 2000 and the
            rules made under it, complaints about content or the use of personal
            data can be sent to our Grievance Officer at{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        ),
      },
      {
        id: "law",
        cat: "legal",
        question: "Which law applies, and where will disputes be heard?",
        searchText:
          "which law applies disputes heard laws of india exclusive jurisdiction courts",
        answer: (
          <p>
            These terms are governed by the laws of India. Any dispute will be
            subject to the exclusive jurisdiction of the competent courts in
            Jaipur, Rajasthan, India.
          </p>
        ),
      },
      {
        id: "changes",
        cat: "legal",
        question: "Can these FAQs or terms change?",
        searchText:
          "can these faqs terms change update terms of use privacy policy last updated revision conflict prevail",
        answer: (
          <p>
            Yes. We may update these FAQs, the Terms of Use and the Privacy
            Policy from time to time. The &quot;Last updated&quot; date at the
            top shows the latest revision. These FAQs are a simplified summary;
            if there is any conflict, the Terms of Use and Privacy Policy
            prevail.
          </p>
        ),
      },
    ],
    [],
  );

  const searchWords = useMemo(
    () => search.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [search],
  );

  const filteredItems = useMemo(() => {
    return faqItems.filter((item) => {
      if (activeCategory !== "all" && item.cat !== activeCategory) {
        return false;
      }
      if (searchWords.length === 0) return true;
      const haystack = `${item.question.toLowerCase()} ${item.searchText}`;
      return searchWords.every((w) => haystack.includes(w));
    });
  }, [faqItems, activeCategory, searchWords]);

  useEffect(() => {
    const id = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (id) {
      openFaqByHash(id);
    }
  }, [location.hash]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 500);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = { ...openIds };
    filteredItems.forEach((item) => {
      next[item.id] = true;
    });
    setOpenIds(next);
  };

  const collapseAll = () => {
    setOpenIds({});
  };

  const renderHighlightedQuestion = (text: string) => {
    if (searchWords.length === 0) return text;
    const escaped = searchWords
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|");
    const regex = new RegExp(`(${escaped})`, "gi");
    const parts = text.split(regex);
    return parts.map((part, idx) =>
      searchWords.some((w) => part.toLowerCase() === w) ? (
        <mark
          key={idx}
          className="rounded bg-amber-200/80 px-0.5 text-slate-900 dark:bg-amber-500/30 dark:text-amber-100"
        >
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      ),
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white py-14 sm:py-20 pb-24 sm:pb-28">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl" />

        <div className="container relative mx-auto max-w-5xl px-4 sm:px-6">
          <Badge className="mb-4 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-blue-100 hover:bg-white/15">
            {isHi ? "सहायता केंद्र" : "Help Centre"}
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
            {isHi
              ? "अक्सर पूछे जाने वाले प्रश्न (FAQs)"
              : "Frequently Asked Questions"}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-blue-100/90 sm:text-lg">
            {isHi
              ? "MCQGyaan AI के बारे में छात्रों, शिक्षकों और स्कूलों के लिए हर जरूरी जानकारी: निःशुल्क मॉक टेस्ट, AI पेपर जनरेशन, ऑनलाइन परीक्षाएँ और हमारे कानूनी नियम।"
              : "Everything students, teachers and schools need to know about MCQGyaan AI: free mock tests, AI paper generation, online exams, and our legal terms."}
          </p>
          <p className="mt-4 text-xs sm:text-sm text-blue-200/80">
            {isHi
              ? `${faqItems.length} प्रश्न · अंतिम अपडेट 11 दिसंबर 2026`
              : `${faqItems.length} questions · Last updated 11 December 2026`}
          </p>
        </div>
      </section>

      <main className="container mx-auto max-w-5xl px-4 sm:px-6 pb-16">
        {/* Search & Category Filter Card */}
        <Card className="-mt-14 relative z-10 rounded-2xl border border-slate-200/80 bg-white/95 p-4 sm:p-5 shadow-xl backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isHi
                  ? "FAQ खोजें, जैसे free, refund, teacher, guarantee…"
                  : "Search FAQs, e.g. free, refund, teacher, guarantee…"
              }
              aria-label="Search FAQs"
              className="h-11 rounded-xl pl-10 text-sm sm:text-base"
            />
          </div>

          <div
            className="mt-3.5 flex flex-wrap gap-2"
            role="group"
            aria-label="Filter by category"
          >
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              aria-pressed={activeCategory === "all"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs sm:text-sm font-medium transition ${
                activeCategory === "all"
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
              }`}
            >
              <span>{isHi ? "सभी" : "All"}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                  activeCategory === "all"
                    ? "bg-white/20 text-white"
                    : "bg-primary/10 text-primary"
                }`}
              >
                {faqItems.length}
              </span>
            </button>

            {CATEGORIES.map((cat) => {
              const catCount = faqItems.filter((i) => i.cat === cat.id).length;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs sm:text-sm font-medium transition ${
                    isActive
                      ? cat.isLegal
                        ? "border-rose-700 bg-rose-700 text-white shadow-sm"
                        : "border-primary bg-primary text-primary-foreground shadow-sm"
                      : cat.isLegal
                      ? "border-rose-200 bg-background text-rose-700 hover:border-rose-400 dark:border-rose-900/60 dark:text-rose-300"
                      : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  }`}
                >
                  <span>{isHi ? cat.labelHi : cat.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : cat.isLegal
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                        : "bg-primary/10 text-primary"
                    }`}
                  >
                    {catCount}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs sm:text-sm text-muted-foreground">
            <span>
              {searchWords.length > 0 || activeCategory !== "all"
                ? isHi
                  ? `${faqItems.length} में से ${filteredItems.length} प्रश्न`
                  : `${filteredItems.length} of ${faqItems.length} questions`
                : isHi
                ? `${faqItems.length} प्रश्न`
                : `${faqItems.length} questions`}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={expandAll}
                className="font-medium text-primary hover:underline"
              >
                {isHi ? "सभी खोलें" : "Expand all"}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={collapseAll}
                className="font-medium text-primary hover:underline"
              >
                {isHi ? "सभी बंद करें" : "Collapse all"}
              </button>
            </div>
          </div>
        </Card>

        {/* Important Notice Banner */}
        <div
          role="note"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-300 border-l-4 border-l-amber-500 bg-amber-50/90 p-4 text-sm text-amber-950 shadow-sm dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="leading-relaxed">
            {isHi ? (
              <>
                <strong>महत्वपूर्ण:</strong> MCQGyaan AI केवल एक{" "}
                <strong>मॉक टेस्ट और अभ्यास प्लेटफॉर्म</strong> है। यह कोई
                परीक्षा बोर्ड नहीं है, CBSE या NCERT से संबद्ध नहीं है, और
                पास होने, अंक, रैंक या किसी भी परीक्षा परिणाम की{" "}
                <strong>गारंटी नहीं देता</strong>। देखें:{" "}
                <button
                  type="button"
                  onClick={() => openFaqByHash("mock-only")}
                  className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
                >
                  कानूनी और अस्वीकरण
                </button>
                ।
              </>
            ) : (
              <>
                <strong>Important:</strong> MCQGyaan AI is a{" "}
                <strong>mock test and practice platform only</strong>. It is not
                an examination body, is not affiliated with CBSE or NCERT, and
                does <strong>not guarantee</strong> passing, marks, ranks or any
                exam result. See{" "}
                <button
                  type="button"
                  onClick={() => openFaqByHash("mock-only")}
                  className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
                >
                  Legal &amp; Disclaimers
                </button>
                .
              </>
            )}
          </p>
        </div>

        {/* FAQ Sections */}
        {filteredItems.length === 0 ? (
          <Card className="mt-8 rounded-2xl border p-10 text-center text-muted-foreground">
            <BookOpen className="mx-auto mb-3 h-8 w-8 opacity-50" />
            <p className="text-base font-medium text-foreground">
              No questions match your search.
            </p>
            <p className="mt-1 text-sm">
              Try another keyword, or{" "}
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setActiveCategory("all");
                }}
                className="font-semibold text-primary underline underline-offset-2"
              >
                reset filters
              </button>
              .
            </p>
          </Card>
        ) : (
          <div className="mt-8 space-y-9">
            {CATEGORIES.map((category) => {
              const itemsInCat = filteredItems.filter(
                (item) => item.cat === category.id,
              );
              if (itemsInCat.length === 0) return null;
              const Icon = category.icon;
              return (
                <section key={category.id} aria-labelledby={`cat-${category.id}`}>
                  <div className="mb-3.5 flex items-center gap-3">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        category.isLegal
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                          : "bg-primary/10 text-primary"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h2
                      id={`cat-${category.id}`}
                      className={`text-xl font-bold sm:text-2xl ${
                        category.isLegal
                          ? "text-rose-800 dark:text-rose-300"
                          : "text-foreground"
                      }`}
                    >
                      {isHi ? category.labelHi : category.label}
                    </h2>
                  </div>

                  <div className="space-y-2.5">
                    {itemsInCat.map((item) => {
                      const isOpen = Boolean(openIds[item.id]);
                      return (
                        <Card
                          key={item.id}
                          id={item.id}
                          className={`scroll-mt-24 overflow-hidden rounded-xl border transition-all ${
                            isOpen
                              ? category.isLegal
                                ? "border-l-4 border-l-rose-600 shadow-md"
                                : "border-l-4 border-l-primary shadow-md"
                              : "hover:border-slate-300 dark:hover:border-slate-700"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleItem(item.id)}
                            aria-expanded={isOpen}
                            className="flex w-full items-start justify-between gap-4 px-4 py-3.5 text-left sm:px-5 sm:py-4"
                          >
                            <span className="text-sm font-semibold text-foreground sm:text-base leading-snug">
                              {renderHighlightedQuestion(item.question)}
                            </span>
                            <span
                              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-200 ${
                                category.isLegal
                                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                  : "bg-primary/10 text-primary"
                              } ${isOpen ? "rotate-180" : ""}`}
                            >
                              <ChevronDown className="h-4 w-4" />
                            </span>
                          </button>

                          {isOpen && (
                            <div className="border-t border-border/60 bg-muted/20 px-4 py-3.5 text-sm leading-relaxed text-muted-foreground sm:px-5">
                              {item.answer}
                            </div>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Still have a question CTA */}
        <Card className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border-0 bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 p-6 text-white shadow-xl sm:flex-row sm:items-center sm:p-7">
          <div className="space-y-1">
            <h3 className="text-xl font-bold">
              {isHi ? "अभी भी कोई प्रश्न है?" : "Still have a question?"}
            </h3>
            <p className="text-sm text-blue-100/90 flex flex-wrap items-center gap-1.5">
              <span>
                {isHi
                  ? "हमारी टीम छात्रों, शिक्षकों और स्कूलों की सहायता के लिए हमेशा तैयार है:"
                  : "Our team is happy to help students, teachers and schools:"}
              </span>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="inline-flex items-center gap-1 font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
              >
                <Mail className="h-3.5 w-3.5" />
                {SUPPORT_EMAIL}
              </a>
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Button
              type="button"
              onClick={() => navigate("/contact")}
              variant="secondary"
              className="rounded-xl font-semibold"
            >
              <FileText className="mr-1.5 h-4 w-4" />
              {isHi ? "संपर्क करें" : "Contact Us"}
            </Button>
            <Button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-xl bg-amber-500 font-semibold text-slate-950 hover:bg-amber-400"
            >
              {isHi ? "MCQGyaan AI पर जाएँ" : "Go to MCQGyaan AI"}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground leading-relaxed">
          {isHi
            ? "© 2026 MaxBrain Tech. MCQGyaan AI एक स्वतंत्र अभ्यास प्लेटफॉर्म है और CBSE, NCERT या किसी सरकारी संस्था से संबद्ध नहीं है। ये FAQ एक संक्षिप्त सारांश हैं; किसी भी विवाद की स्थिति में उपयोग की शर्तें और गोपनीयता नीति मान्य होंगी।"
            : "© 2026 MaxBrain Tech. MCQGyaan AI is an independent practice platform and is not affiliated with CBSE, NCERT or any government body. These FAQs are a summary; the Terms of Use and Privacy Policy prevail in case of any conflict."}
        </p>
      </main>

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
