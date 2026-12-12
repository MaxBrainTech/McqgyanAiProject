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
        question: isHi ? "MCQGyaan AI क्या है?" : "What is MCQGyaan AI?",
        searchText:
          "what is mcqgyaan ai ai-based online practice evaluation platform cbse class vi to x students free mock tests explanations teachers generate mcq question papers schools online assessments maxbrain tech क्या है अभ्यास मूल्यांकन",
        answer: isHi ? (
          <div className="space-y-2.5">
            <p>
              MCQGyaan AI <strong>CBSE कक्षा 6 से 10 (Class VI–X)</strong> के लिए एक AI-आधारित ऑनलाइन अभ्यास और मूल्यांकन प्लेटफ़ॉर्म है। यह मदद करता है:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>छात्रों</strong> को निःशुल्क मॉक टेस्ट और तुरंत व्याख्या के साथ अभ्यास करने में।
              </li>
              <li>
                <strong>शिक्षकों</strong> को AI की मदद से MCQ प्रश्न पत्र बनाने और ऑनलाइन टेस्ट लेने में।
              </li>
              <li>
                <strong>स्कूलों</strong> को एक ही पोर्टल पर अपनी कक्षाओं के ऑनलाइन मूल्यांकन चलाने में।
              </li>
            </ul>
            <p>इस प्लेटफ़ॉर्म का संचालन MaxBrain Tech द्वारा किया जाता है।</p>
          </div>
        ) : (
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
        question: isHi ? "इसका उपयोग कौन कर सकता है?" : "Who can use it?",
        searchText:
          "who can use it students class vi-x teachers tutors coaching centres schools parents under 18 parent guardian legal children data कौन उपयोग कर सकता है छात्र शिक्षक माता-पिता",
        answer: isHi ? (
          <p>
            कक्षा 6 से 10 के छात्र, शिक्षक, ट्यूटर, कोचिंग सेंटर और स्कूल इसका उपयोग कर सकते हैं। माता-पिता भी अपने बच्चे के अभ्यास पर नज़र रखने के लिए इसका उपयोग कर सकते हैं। 18 वर्ष से कम आयु के उपयोगकर्ताओं को माता-पिता या अभिभावक की जानकारी में प्लेटफ़ॉर्म का उपयोग करना चाहिए (देखें{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("children-data")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              कानूनी: बच्चों का डेटा
            </button>
            )।
          </p>
        ) : (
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
        question: isHi ? "कौन-कौन सी कक्षाएँ और विषय शामिल हैं?" : "Which classes and subjects are covered?",
        searchText:
          "which classes and subjects covered vi vii viii ix x cbse curriculum mathematics science social science language chapter list कक्षा विषय गणित विज्ञान सामाजिक विज्ञान",
        answer: isHi ? (
          <p>
            CBSE पाठ्यक्रम के अनुसार <strong>कक्षा 6, 7, 8, 9 और 10 (VI–X)</strong> शामिल हैं। विषयों में गणित, विज्ञान, सामाजिक विज्ञान और भाषा विषय शामिल हैं। अपनी कक्षा चुनने के बाद ऐप के अंदर पूरी अद्यतन विषय और अध्याय सूची दिखाई देती है।
          </p>
        ) : (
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
        question: isHi ? "क्या प्रश्न CBSE / NCERT पाठ्यक्रम पर आधारित हैं?" : "Are the questions based on the CBSE / NCERT syllabus?",
        searchText:
          "questions based on cbse ncert syllabus textbooks independent platform not affiliated endorsed government body पाठ्यक्रम पाठ्यपुस्तक",
        answer: isHi ? (
          <p>
            हाँ। प्रश्न वर्तमान CBSE पाठ्यक्रम और NCERT पाठ्यपुस्तकों के संदर्भ से तैयार किए गए हैं। हालांकि, MCQGyaan AI एक स्वतंत्र प्लेटफ़ॉर्म है और{" "}
            <strong>CBSE, NCERT या किसी सरकारी संस्था से संबद्ध या अनुमोदित नहीं है</strong>{" "}
            (देखें{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("not-affiliated")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              कानूनी जानकारी
            </button>
            )।
          </p>
        ) : (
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
        question: isHi ? "क्या मुझे कुछ इंस्टॉल करने की आवश्यकता है?" : "Do I need to install anything?",
        searchText:
          "do i need to install anything web browser mobile phone tablet laptop desktop chrome edge safari firefox internet इंस्टॉल ब्राउज़र",
        answer: isHi ? (
          <p>
            नहीं। MCQGyaan AI मोबाइल फ़ोन, टैबलेट, लैपटॉप या डेस्कटॉप पर वेब ब्राउज़र में चलता है। Chrome, Edge, Safari या Firefox का नया संस्करण और स्थिर इंटरनेट कनेक्शन ही काफी है।
          </p>
        ) : (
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
        question: isHi ? "क्या यह छात्रों के लिए सच में निःशुल्क है?" : "Is it really free for students?",
        searchText:
          "is it really free for students 2.5 lakh 250000 questions bank practice mock tests no payment paid features निःशुल्क मुफ्त छात्र",
        answer: isHi ? (
          <div className="space-y-2.5">
            <p>
              हाँ। छात्रों को अभ्यास के लिए हमारे प्रश्न बैंक तक निःशुल्क पहुँच मिलती है। मॉक टेस्ट अभ्यास करने के लिए किसी भुगतान की आवश्यकता नहीं है।
            </p>
            <p>
              वैकल्पिक पेड प्लान स्पष्ट रूप से चिह्नित किए गए हैं और आपकी स्पष्ट सहमति के बिना आपसे कभी कोई शुल्क नहीं लिया जाएगा।
            </p>
          </div>
        ) : (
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
        question: isHi ? "मैं मॉक टेस्ट कैसे दे सकता हूँ?" : "How do I take a mock test?",
        searchText:
          "how do i take a mock test sign up log in class subject chapters number of questions submit result मॉक टेस्ट कैसे दें",
        answer: isHi ? (
          <div className="space-y-2.5">
            <ol className="list-decimal pl-5 space-y-1">
              <li>साइन अप या लॉगिन करें।</li>
              <li>अपनी कक्षा और विषय चुनें।</li>
              <li>एक या अधिक अध्याय (और प्रश्नों की संख्या) चुनें।</li>
              <li>टेस्ट शुरू करें, प्रश्नों के उत्तर दें और सबमिट करें।</li>
            </ol>
            <p>सबमिट करते ही आपका परिणाम तुरंत दिखाई देता है।</p>
          </div>
        ) : (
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
        question: isHi ? "क्या मुझे सही उत्तर और व्याख्या दिखाई देगी?" : "Will I see the correct answers and explanations?",
        searchText:
          "will i see correct answers explanations score ai-generated explanation learning aid textbook teacher report सही उत्तर व्याख्या",
        answer: isHi ? (
          <p>
            हाँ। सबमिट करने के बाद आप अपना स्कोर, प्रत्येक प्रश्न का सही उत्तर और AI द्वारा तैयार की गई व्याख्या देख सकते हैं ताकि आप समझ सकें कि उत्तर क्यों सही है। यदि कोई व्याख्या अस्पष्ट या गलत लगे, तो कृपया अपनी पाठ्यपुस्तक जाँचें या शिक्षक से पूछें।
          </p>
        ) : (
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
        question: isHi ? "क्या मैं उसी अध्याय का अभ्यास दोबारा कर सकता हूँ?" : "Can I practise the same chapter again?",
        searchText:
          "can i practise same chapter again repeat attempts fresh mix questions revision दोबारा अभ्यास",
        answer: isHi ? (
          <p>
            हाँ। चूंकि प्रश्न बैंक बहुत बड़ा है, इसलिए किसी अध्याय को दोबारा हल करने पर आमतौर पर प्रश्नों का नया सेट मिलता है, जिससे रिवीजन और बेहतर होता है।
          </p>
        ) : (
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
        question: isHi ? "उत्तर पुस्तिका मूल्यांकन (Answer Sheet Evaluation) क्या है?" : "What is answer sheet evaluation?",
        searchText:
          "what is answer sheet evaluation ai review written answers feedback accuracy missing points presentation indicative official marks उत्तर पुस्तिका मूल्यांकन",
        answer: isHi ? (
          <p>
            यह सुविधा आपके लिखित उत्तरों की समीक्षा करने और सटीकता, छूटे हुए बिंदुओं तथा प्रस्तुति पर फीडबैक देने के लिए AI का उपयोग करती है। इसमें दिखाया गया स्कोर और फीडबैक <strong>केवल सांकेतिक (indicative)</strong> है — यह सुधार में मदद के लिए है और आधिकारिक अंक नहीं है।
          </p>
        ) : (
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
        question: isHi ? "मेरे शिक्षक द्वारा दिया गया टेस्ट कैसे दें?" : "How do I take a test my teacher has assigned?",
        searchText:
          "how do i take a test my teacher assigned test link code shared log in time window results शिक्षक द्वारा दिया गया टेस्ट कोड",
        answer: isHi ? (
          <p>
            अपने शिक्षक द्वारा साझा किया गया टेस्ट लिंक खोलें या 6-अंकीय टेस्ट कोड दर्ज करें, लॉगिन करें और निर्धारित समय-सीमा के भीतर टेस्ट शुरू करें। परिणाम शिक्षक की सेटिंग के अनुसार तुरंत या शिक्षक द्वारा जारी करने के बाद दिखाई देंगे।
          </p>
        ) : (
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
        question: isHi ? "AI पेपर जनरेटर कैसे काम करता है?" : "How does the AI paper generator work?",
        searchText:
          "how does ai paper generator work class subject chapters number of questions drafts mcqs review edit replace remove saving पेपर जनरेटर",
        answer: isHi ? (
          <p>
            कक्षा, विषय, अध्याय और प्रश्नों की संख्या चुनें। MCQGyaan AI हमारे प्रश्न बैंक और AI की मदद से MCQ तैयार करता है। पेपर सेव करने से पहले आप किसी भी प्रश्न की समीक्षा, संपादन (edit), बदलना या हटाना कर सकते हैं।
          </p>
        ) : (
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
        question: isHi ? "क्या मैं AI द्वारा बनाए गए प्रश्नों को संपादित (edit) कर सकता हूँ?" : "Can I edit AI-generated questions?",
        searchText:
          "can i edit ai-generated questions review every question unclear wrong option incorrect answer key final decision संपादित",
        answer: isHi ? (
          <p>
            हाँ, और हम दृढ़ता से सलाह देते हैं कि <strong>छात्रों को देने से पहले प्रत्येक प्रश्न की समीक्षा करें</strong>। AI कभी-कभी अस्पष्ट प्रश्न या गलत उत्तर कुंजी बना सकता है। शिक्षक के रूप में पेपर पर अंतिम निर्णय आपका होता है।
          </p>
        ) : (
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
        question: isHi ? "मैं अपने छात्रों के साथ ऑनलाइन टेस्ट कैसे आयोजित करूँ?" : "How do I conduct an online test with my students?",
        searchText:
          "how do i conduct online test with my students create generate duration schedule share link code checked automatically results ऑनलाइन टेस्ट",
        answer: isHi ? (
          <ol className="list-decimal pl-5 space-y-1">
            <li>टेस्ट बनाएं या AI से जनरेट करें।</li>
            <li>समय अवधि और शेड्यूल सेट करें।</li>
            <li>अपने छात्रों के साथ टेस्ट लिंक या कोड साझा करें।</li>
            <li>छात्र ऑनलाइन टेस्ट देते हैं; MCQ उत्तर अपने आप जांचे जाते हैं।</li>
            <li>परिणाम और प्रश्न-वार प्रदर्शन देखें।</li>
          </ol>
        ) : (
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
        question: isHi ? "क्या परिणाम अपने आप जांचे (auto-grade) जाते हैं?" : "Are results graded automatically?",
        searchText:
          "are results graded automatically mcq responses evaluated instantly answer key correct question review results ऑटो-ग्रेड",
        answer: isHi ? (
          <p>
            हाँ, MCQ उत्तर तुरंत उत्तर कुंजी के आधार पर जांचे जाते हैं। यदि कोई उत्तर कुंजी गलत लगे, तो प्रश्न को ठीक करें और छात्रों या अभिभावकों के साथ साझा करने से पहले परिणामों की समीक्षा करें।
          </p>
        ) : (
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
        question: isHi ? "मेरे द्वारा बनाए गए प्रश्नों और पेपर का स्वामी कौन है?" : "Who owns the questions and papers I create?",
        searchText:
          "who owns questions papers i create rights original content maxbrain tech store display process resold republished intellectual property स्वामित्व",
        answer: isHi ? (
          <p>
            आपके द्वारा लिखी गई मूल सामग्री के अधिकार आपके पास रहते हैं। इसे अपलोड करके आप MaxBrain Tech को सेवा चलाने के लिए इसे संग्रहीत और प्रदर्शित करने की अनुमति देते हैं। हमारे प्रश्न बैंक या टूल से बनाए गए प्रश्न आपके शिक्षण के लिए हैं, लेकिन इन्हें अलग प्रश्न बैंक के रूप में बेचा या पुनः प्रकाशित नहीं किया जा सकता (देखें{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("ip")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              कानूनी: बौद्धिक संपदा
            </button>
            )।
          </p>
        ) : (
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
        question: isHi ? "क्या हमारा स्कूल सभी कक्षाओं के लिए MCQGyaan AI का उपयोग कर सकता है?" : "Can our school use MCQGyaan AI for all classes?",
        searchText:
          "can our school use mcqgyaan ai all classes coaching institutes onboard teachers students classes vi-x bulk accounts pricing contact स्कूल",
        answer: isHi ? (
          <p>
            हाँ। स्कूल और कोचिंग संस्थान अपने शिक्षकों और छात्रों को जोड़ सकते हैं और कक्षा 6 से 10 तक मूल्यांकन चला सकते हैं। स्कूल ऑनबोर्डिंग, थोक खातों और मूल्य निर्धारण के लिए{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            पर संपर्क करें।
          </p>
        ) : (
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
        question: isHi ? "क्या हम इसका उपयोग अपने स्कूल की आंतरिक परीक्षाओं के लिए कर सकते हैं?" : "Can we use it for our school's internal exams?",
        searchText:
          "can we use it for school internal exams practice assessments responsible selection invigilation fairness supervise certify आंतरिक परीक्षा",
        answer: isHi ? (
          <p>
            आप आंतरिक टेस्ट और अभ्यास मूल्यांकन के लिए MCQGyaan AI का उपयोग कर सकते हैं। परीक्षा की पूरी जिम्मेदारी — प्रश्न चयन, निगरानी, निष्पक्षता और परिणामों का उपयोग — स्कूल की होती है। MCQGyaan AI किसी परीक्षा का संचालन या प्रमाणन नहीं करता।
          </p>
        ) : (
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
        question: isHi ? "क्या प्लेटफ़ॉर्म नकल (cheating) को रोकता है?" : "Does the platform prevent cheating?",
        searchText:
          "does platform prevent cheating time limits question shuffling copying cheat-proof supervision integrity नकल",
        answer: isHi ? (
          <p>
            समय-सीमा और प्रश्न शफलिंग जैसी सुविधाएँ नकल कम करने में मदद करती हैं, लेकिन बिना निगरानी के लिए गए ऑनलाइन टेस्ट पूरी तरह नकल-मुक्त नहीं हो सकते। जहाँ परिणाम महत्वपूर्ण हों, वहाँ स्कूल को निगरानी की व्यवस्था करनी चाहिए।
          </p>
        ) : (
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
        question: isHi ? "हमारे छात्रों का डेटा कैसे संभाला जाता है?" : "How is our students' data handled?",
        searchText:
          "how is students data handled service running tests showing results consent parents guardians privacy children data छात्रों का डेटा",
        answer: isHi ? (
          <p>
            छात्रों के डेटा का उपयोग केवल आपके स्कूल को सेवा देने (जैसे टेस्ट चलाना और परिणाम दिखाना) के लिए किया जाता है। छात्रों को जोड़ने से पहले माता-पिता या अभिभावक की आवश्यक सहमति प्राप्त करना स्कूल की जिम्मेदारी है। देखें{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("privacy")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              गोपनीयता
            </button>{" "}
            और{" "}
            <button
              type="button"
              onClick={() => openFaqByHash("children-data")}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              बच्चों का डेटा
            </button>
            ।
          </p>
        ) : (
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
        question: isHi ? "AI द्वारा प्रश्न कैसे बनाए जाते हैं?" : "How are questions generated by AI?",
        searchText:
          "how are questions generated by ai syllabus topics chapter content curated question bank drafts reviewed AI प्रश्न",
        answer: isHi ? (
          <p>
            हमारे AI टूल पाठ्यक्रम के विषयों और अध्याय सामग्री से MCQ बनाते हैं, साथ ही हमारे प्रश्न बैंक में संकलित प्रश्न भी शामिल होते हैं। बनाए गए प्रश्न समीक्षा के लिए ड्राफ्ट होते हैं, अंतिम सत्यापित सामग्री नहीं।
          </p>
        ) : (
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
        question: isHi ? "क्या AI द्वारा बनाए गए प्रश्न और व्याख्याएँ हमेशा सही होती हैं?" : "Are AI-generated questions and explanations always correct?",
        searchText:
          "are ai-generated questions explanations always correct accurate mistakes wrong answer key ambiguous option ncert textbook report सटीकता",
        answer: isHi ? (
          <p>
            कोई भी प्रणाली 100% त्रुटिहीन नहीं है। हम सामग्री को सटीक रखने का प्रयास करते हैं, लेकिन AI गलतियाँ कर सकता है। हमेशा अपनी NCERT पाठ्यपुस्तक या शिक्षक से जाँच करें, और त्रुटियों की रिपोर्ट करें ताकि हम उन्हें ठीक कर सकें।
          </p>
        ) : (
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
        question: isHi ? "गलत प्रश्न या उत्तर की रिपोर्ट कैसे करें?" : "How do I report a wrong question or answer?",
        searchText:
          "how do i report wrong question or answer report option email class subject chapter screenshot verified errors रिपोर्ट",
        answer: isHi ? (
          <p>
            प्रश्न के पास दिए गए रिपोर्ट विकल्प का उपयोग करें, या कक्षा, विषय, अध्याय और स्क्रीनशॉट के साथ{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            पर ईमेल करें। हम रिपोर्ट की समीक्षा करके सत्यापित त्रुटियों को सुधारते हैं।
          </p>
        ) : (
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
        question: isHi ? "क्या मुझे खाते (Account) की आवश्यकता है?" : "Do I need an account?",
        searchText:
          "do i need an account save tests results progress teachers assign login details private personal खाता",
        answer: isHi ? (
          <p>
            हाँ। खाता होने से आप अपने टेस्ट, परिणाम और प्रगति सेव कर सकते हैं, और शिक्षक आपको टेस्ट दे सकते हैं। अपने लॉगिन विवरण निजी रखें — खाते व्यक्तिगत हैं और साझा नहीं किए जाने चाहिए।
          </p>
        ) : (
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
        question: isHi ? "मैं अपना पासवर्ड भूल गया हूँ। क्या करूँ?" : "I forgot my password. What should I do?",
        searchText:
          "forgot my password what should i do login page contact registered email address पासवर्ड भूल गया",
        answer: isHi ? (
          <p>
            लॉगिन पेज पर <em>Forgot password</em> विकल्प का उपयोग करें। यदि फिर भी लॉगिन न हो पाए, तो अपने पंजीकृत ईमेल से{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            पर संपर्क करें।
          </p>
        ) : (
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
        question: isHi ? "मैं अपना खाता और डेटा कैसे डिलीट कर सकता हूँ?" : "How can I delete my account and data?",
        searchText:
          "how can i delete my account and data email registered deletion anonymise personal data school-managed खाता डिलीट",
        answer: isHi ? (
          <p>
            अपने पंजीकृत ईमेल से{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            पर डेटा हटाने का अनुरोध भेजें। कानून द्वारा आवश्यक रिकॉर्ड को छोड़कर हम आपका व्यक्तिगत डेटा हटा देंगे या गुमनाम (anonymise) कर देंगे। स्कूल-प्रबंधित खातों के लिए अनुरोध आपके स्कूल के माध्यम से आना हो सकता है।
          </p>
        ) : (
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
        question: isHi ? "मैं सपोर्ट से कैसे संपर्क करूँ?" : "How do I contact support?",
        searchText:
          "how do i contact support email registered phone number role student teacher school description screenshot issue संपर्क सपोर्ट",
        answer: isHi ? (
          <p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            पर ईमेल करें। कृपया अपना पंजीकृत ईमेल या फ़ोन नंबर, अपनी भूमिका (छात्र / शिक्षक / स्कूल), और समस्या का संक्षिप्त विवरण या स्क्रीनशॉट शामिल करें।
          </p>
        ) : (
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
        question: isHi
          ? "MCQGyaan AI केवल एक मॉक टेस्ट प्लेटफ़ॉर्म है। इसका क्या अर्थ है?"
          : "MCQGyaan AI is a mock test platform only. What does that mean?",
        searchText:
          "mock test platform only practice self-assessment teaching-support not examination body board school competitive entrance scores reports not official certificates मॉक टेस्ट",
        answer: isHi ? (
          <p>
            MCQGyaan AI एक <strong>अभ्यास, स्व-मूल्यांकन और शिक्षण-सहायता टूल</strong> है। यह कोई परीक्षा संस्था <strong>नहीं</strong> है। यह बोर्ड, स्कूल या प्रतियोगी परीक्षाएँ आयोजित नहीं करता, और इसके स्कोर व रिपोर्ट <strong>आधिकारिक परिणाम या प्रमाणपत्र नहीं हैं</strong>।
          </p>
        ) : (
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
        question: isHi
          ? "क्या आप गारंटी देते हैं कि मैं परीक्षा में पास होऊँगा या अच्छे अंक लाऊँगा?"
          : "Do you guarantee that I will pass or score well in my exams?",
        searchText:
          "guarantee pass score well exams no guarantee warranty promise passing failing marks grades percentages ranks admissions scholarships गारंटी",
        answer: isHi ? (
          <div className="space-y-2.5">
            <p>
              <strong>नहीं।</strong> MaxBrain Tech किसी भी परीक्षा में पास या फेल होने, अंक, ग्रेड, प्रतिशत, रैंक, प्रवेश या छात्रवृत्ति की <strong>कोई गारंटी या वारंटी नहीं देता</strong>।
            </p>
            <p>
              मॉक टेस्ट में आपका प्रदर्शन वास्तविक परीक्षा के परिणाम की <strong>भविष्यवाणी नहीं</strong> है। वास्तविक परिणाम आपकी तैयारी, वास्तविक प्रश्न पत्र और परीक्षा की परिस्थितियों पर निर्भर करते हैं।
            </p>
          </div>
        ) : (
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
        question: isHi
          ? "क्या MCQGyaan AI CBSE, NCERT या सरकार से संबद्ध है?"
          : "Is MCQGyaan AI affiliated with CBSE, NCERT or the Government?",
        searchText:
          "affiliated with cbse ncert government central board secondary education state board independent trademarks संबद्ध",
        answer: isHi ? (
          <p>
            नहीं। MCQGyaan AI और MaxBrain Tech स्वतंत्र हैं और <strong>CBSE, NCERT, किसी राज्य बोर्ड या किसी सरकारी प्राधिकरण से संबद्ध, अधिकृत या समर्थित नहीं हैं</strong>। CBSE और NCERT नामों का उपयोग केवल पाठ्यक्रम संदर्भ बताने के लिए किया गया है।
          </p>
        ) : (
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
        question: isHi ? "क्या सामग्री के त्रुटि-मुक्त होने की गारंटी है?" : "Is the content guaranteed to be error-free?",
        searchText:
          "content guaranteed error-free as is as available educational practice errors syllabus changes verify official textbooks त्रुटि",
        answer: isHi ? (
          <p>
            नहीं। प्रश्न बैंक, AI-जनित प्रश्न, उत्तर कुंजी और व्याख्या सहित सभी सामग्री शैक्षिक अभ्यास के लिए <strong>&quot;जैसी है&quot; (as is)</strong> प्रदान की जाती है। महत्वपूर्ण जानकारी को हमेशा आधिकारिक पाठ्यपुस्तकों या अपने शिक्षकों से सत्यापित करें।
          </p>
        ) : (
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
        question: isHi ? "MaxBrain Tech का दायित्व (Liability) क्या है?" : "What is MaxBrain Tech's liability?",
        searchText:
          "maxbrain tech liability applicable law direct indirect incidental consequential loss examination results service interruptions terms of use दायित्व",
        answer: isHi ? (
          <div className="space-y-2.5">
            <p>
              लागू कानून द्वारा अनुमत अधिकतम सीमा तक, MaxBrain Tech और उसकी टीम किसी भी प्रत्यक्ष, अप्रत्यक्ष या परिणामी नुकसान के लिए उत्तरदायी नहीं होगी जो इनसे उत्पन्न हो:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>परीक्षा परिणाम या शैक्षणिक निर्णय;</li>
              <li>प्लेटफ़ॉर्म पर किसी प्रश्न, उत्तर, व्याख्या या मूल्यांकन पर निर्भरता;</li>
              <li>कोई शिक्षक या स्कूल टेस्ट या उसके परिणामों का उपयोग कैसे करता है;</li>
              <li>सेवा में रुकावट, तकनीकी त्रुटियाँ या डेटा हानि।</li>
            </ul>
            <p>जहाँ कानून द्वारा दायित्व समाप्त नहीं किया जा सकता, वहाँ यह हमारी उपयोग की शर्तों के अनुसार सीमित है।</p>
          </div>
        ) : (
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
        question: isHi
          ? "जब कोई शिक्षक या स्कूल टेस्ट आयोजित करता है तो जिम्मेदार कौन होता है?"
          : "Who is responsible when a teacher or school conducts a test?",
        searchText:
          "who is responsible when teacher school conducts test content fairness supervision results software tool जिम्मेदारी",
        answer: isHi ? (
          <p>
            जो शिक्षक या स्कूल टेस्ट बनाता और संचालित करता है, वह उसकी सामग्री, निष्पक्षता, निगरानी, परिणामों के उपयोग और छात्रों/अभिभावकों से संवाद के लिए जिम्मेदार होता है। MCQGyaan AI केवल सॉफ़्टवेयर टूल प्रदान करता है।
          </p>
        ) : (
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
        question: isHi ? "आप कौन सा व्यक्तिगत डेटा एकत्र करते हैं और इसका उपयोग कैसे होता है?" : "What personal data do you collect and how is it used?",
        searchText:
          "personal data collect how used name email phone number class school test responses scores privacy policy information technology act dpdp 2023 गोपनीयता",
        answer: isHi ? (
          <p>
            हम आपका नाम, ईमेल या फ़ोन नंबर, कक्षा, स्कूल, टेस्ट उत्तर, स्कोर और बुनियादी डिवाइस जानकारी एकत्र कर सकते हैं। हम इसका उपयोग सेवा देने, परिणाम दिखाने और सहायता प्रदान करने के लिए करते हैं। हम व्यक्तिगत डेटा <strong>नहीं</strong> बेचते। डेटा हमारी गोपनीयता नीति और भारतीय कानून (IT Act 2000 व DPDP Act 2023) के अनुसार संभाला जाता है।
          </p>
        ) : (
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
        question: isHi ? "18 वर्ष से कम आयु के छात्रों का डेटा कैसे संभाला जाता है?" : "How do you handle data of students under 18?",
        searchText:
          "handle data students under 18 children consent supervision parent legal guardian verifiable parental targeted advertising delete बच्चों का डेटा",
        answer: isHi ? (
          <p>
            हमारे अधिकांश उपयोगकर्ता बच्चे हैं। 18 वर्ष से कम आयु के छात्रों को <strong>माता-पिता या कानूनी अभिभावक की सहमति और निगरानी में</strong> MCQGyaan AI का उपयोग करना चाहिए। हम लक्षित विज्ञापन या व्यवहार ट्रैकिंग के लिए बच्चों के डेटा का उपयोग नहीं करते। माता-पिता अपने बच्चे के डेटा की समीक्षा या हटाने के लिए हमसे संपर्क कर सकते हैं।
          </p>
        ) : (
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
        question: isHi ? "क्या मैं प्रश्न बैंक को कॉपी या पुनः उपयोग कर सकता हूँ?" : "Can I copy or reuse the question bank?",
        searchText:
          "copy reuse question bank intellectual property owned licensed maxbrain tech personal non-commercial scrape download bulk resell republish कॉपी",
        answer: isHi ? (
          <p>
            प्लेटफ़ॉर्म, सॉफ़्टवेयर, डिज़ाइन और प्रश्न बैंक MaxBrain Tech के स्वामित्व या लाइसेंस में हैं। आप इनका उपयोग <strong>व्यक्तिगत, गैर-व्यावसायिक शैक्षिक उद्देश्यों</strong> के लिए कर सकते हैं। लिखित अनुमति के बिना सामग्री को कॉपी, स्क्रैप, थोक में डाउनलोड, पुनः बेचना या प्रतिस्पर्धी उत्पाद बनाना वर्जित है।
          </p>
        ) : (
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
        question: isHi ? "प्लेटफ़ॉर्म पर क्या अनुमति नहीं है?" : "What is not allowed on the platform?",
        searchText:
          "what is not allowed platform sharing accounts abusive copyrighted hack disrupt scrape reverse-engineer cheating suspend terminate अनुमति नहीं",
        answer: isHi ? (
          <div className="space-y-2.5">
            <ul className="list-disc pl-5 space-y-1">
              <li>खाता साझा करना या किसी और की ओर से टेस्ट देना;</li>
              <li>अवैध, अपमानजनक, कॉपीराइट या भ्रामक सामग्री अपलोड करना;</li>
              <li>प्लेटफ़ॉर्म को हैक, बाधित, स्क्रैप या रिवर्स-इंजीनियर करने का प्रयास करना;</li>
              <li>किसी भी आधिकारिक परीक्षा में नकल कराने के लिए प्लेटफ़ॉर्म का उपयोग करना।</li>
            </ul>
            <p>इन नियमों का उल्लंघन करने वाले खातों को हम निलंबित या समाप्त कर सकते हैं।</p>
          </div>
        ) : (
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
        question: isHi ? "क्या निःशुल्क प्रश्न बैंक हमेशा निःशुल्क रहेगा?" : "Will the free question bank always stay free?",
        searchText:
          "will free question bank always stay free mission withdraw features optional paid plans material changes honoured purchase हमेशा मुफ्त",
        answer: isHi ? (
          <p>
            छात्रों के लिए निःशुल्क अभ्यास हमारे मिशन का हिस्सा है। हालांकि, हम किसी भी समय सुविधाएँ और सामग्री जोड़, बदल या वापस ले सकते हैं, या वैकल्पिक पेड प्लान शुरू कर सकते हैं। आपके द्वारा पहले से खरीदा गया कोई भी पेड प्लान खरीद के समय लागू शर्तों के अनुसार मान्य रहेगा।
          </p>
        ) : (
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
        question: isHi ? "पेड प्लान के लिए रिफंड नीति क्या है?" : "What is the refund policy for paid plans?",
        searchText:
          "refund policy paid plans teacher school plans governed at time of purchase free features no refund रिफंड नीति",
        answer: isHi ? (
          <p>
            जहाँ कोई पेड प्लान लागू होता है, वहाँ रिफंड खरीद के समय दिखाई गई हमारी रिफंड नीति द्वारा शासित होता है। निःशुल्क सुविधाओं में कोई भुगतान शामिल नहीं है, इसलिए उन पर कोई रिफंड लागू नहीं होता।
          </p>
        ) : (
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
        question: isHi ? "क्या आप गारंटी देते हैं कि प्लेटफ़ॉर्म हमेशा उपलब्ध रहेगा?" : "Do you guarantee the platform will always be available?",
        searchText:
          "guarantee platform always available uninterrupted error-free maintenance internet outages technical issues connectivity उपलब्धता",
        answer: isHi ? (
          <p>
            हम विश्वसनीय सेवा के लिए प्रयास करते हैं लेकिन निर्बाध या त्रुटि-मुक्त उपलब्धता की गारंटी नहीं दे सकते। रखरखाव, इंटरनेट बाधा या तकनीकी समस्याओं से कभी-कभी टेस्ट बाधित हो सकता है। उपयोगकर्ता की ओर से कनेक्टिविटी या डिवाइस समस्या के कारण छूटे प्रयासों के लिए हम जिम्मेदार नहीं हैं।
          </p>
        ) : (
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
        question: isHi ? "क्या कोई शिकायत अधिकारी (Grievance Officer) है?" : "Is there a grievance officer?",
        searchText:
          "grievance officer information technology act 2000 complaints content personal data शिकायत अधिकारी",
        answer: isHi ? (
          <p>
            हाँ। सूचना प्रौद्योगिकी अधिनियम, 2000 और इसके तहत बने नियमों के अनुसार, सामग्री या व्यक्तिगत डेटा के उपयोग से संबंधित शिकायतें हमारे शिकायत अधिकारी को{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {SUPPORT_EMAIL}
            </a>{" "}
            पर भेजी जा सकती हैं।
          </p>
        ) : (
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
        question: isHi ? "कौन सा कानून लागू होता है और विवाद कहाँ सुने जाएंगे?" : "Which law applies, and where will disputes be heard?",
        searchText:
          "which law applies disputes heard laws of india exclusive jurisdiction courts कानून विवाद जयपुर",
        answer: isHi ? (
          <p>
            ये शर्तें भारत के कानूनों द्वारा शासित हैं। कोई भी विवाद जयपुर, राजस्थान, भारत के सक्षम न्यायालयों के अनन्य क्षेत्राधिकार के अधीन होगा।
          </p>
        ) : (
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
        question: isHi ? "क्या ये FAQs या शर्तें बदल सकती हैं?" : "Can these FAQs or terms change?",
        searchText:
          "can these faqs terms change update terms of use privacy policy last updated revision conflict prevail बदलाव",
        answer: isHi ? (
          <p>
            हाँ। हम समय-समय पर इन FAQs, उपयोग की शर्तों और गोपनीयता नीति को अपडेट कर सकते हैं। शीर्ष पर &quot;अंतिम अपडेट&quot; तिथि नवीनतम संशोधन दर्शाती है। किसी भी विरोधाभास की स्थिति में उपयोग की शर्तें और गोपनीयता नीति मान्य होंगी।
          </p>
        ) : (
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
    [isHi],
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
