import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Check,
  CircleAlert,
  Clock3,
  Languages,
  Mic,
  MicOff,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { authFetch } from "@/lib/authSession";

type Language = "german" | "french" | "italian" | "english";
type TutorStatus =
  | "ready"
  | "connecting"
  | "live"
  | "reconnecting"
  | "reviewing"
  | "finished"
  | "error";
type TranscriptLine = {
  id: string;
  speaker: "you" | "tutor";
  text: string;
};

const languageMeta: Record<
  Language,
  {
    name: string;
    label: string;
    subtitle: string;
    greeting: string;
    dotClass: string;
  }
> = {
  german: {
    name: "German",
    label: "German",
    subtitle: "Learn via English",
    greeting: "“Hallo! Wie geht es dir?”",
    dotClass: "bg-emerald-500",
  },
  french: {
    name: "French",
    label: "French",
    subtitle: "Learn via English",
    greeting: "“Bonjour ! Comment ça va ?”",
    dotClass: "bg-blue-500",
  },
  italian: {
    name: "Italian",
    label: "Italian",
    subtitle: "Learn via English",
    greeting: "“Ciao! Come stai?”",
    dotClass: "bg-amber-500",
  },
  english: {
    name: "English",
    label: "English (Learn in Hindi / हिंदी में सीखें)",
    subtitle: "Hindi-speaking coach helps you practise spoken English",
    greeting: "“नमस्ते! आज हम आसान अंग्रेज़ी बोलने का अभ्यास करेंगे।”",
    dotClass: "bg-indigo-500",
  },
};

function clampStudentClass(value?: number): 6 | 7 | 8 | 9 | 10 {
  const num = Number(value);
  if (num >= 6 && num <= 10) return Math.round(num) as 6 | 7 | 8 | 9 | 10;
  return 8;
}

function formatCountdown(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export default function LanguageTutor({
  initialClassLevel,
  profileBoard,
}: {
  initialClassLevel?: number;
  profileBoard?: string | null;
} = {}) {
  const [language, setLanguage] = useState<Language>("german");
  const resolvedBoard = (profileBoard || "CBSE").trim().toUpperCase();
  const [studentClass, setStudentClass] = useState<6 | 7 | 8 | 9 | 10>(() =>
    clampStudentClass(initialClassLevel),
  );
  const [duration, setDuration] = useState<number>(5);

  useEffect(() => {
    if (
      typeof initialClassLevel === "number" &&
      initialClassLevel >= 6 &&
      initialClassLevel <= 10
    ) {
      setStudentClass(clampStudentClass(initialClassLevel));
    }
  }, [initialClassLevel]);
  const [status, setStatus] = useState<TutorStatus>("ready");
  const [remaining, setRemaining] = useState(0);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [review, setReview] = useState("");
  const [reviewReady, setReviewReady] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState<{
    plan: string;
    remainingDailyMinutes: number;
    remainingMonthlyMinutes: number;
  } | null>(null);

  const peerRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const channelRef = useRef<RTCDataChannel | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const statusRef = useRef<TutorStatus>("ready");
  const finishRequestedRef = useRef(false);
  const finalizedRef = useRef(false);
  const lineIdRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const deadlineRef = useRef<number | null>(null);
  const greetingRequestedRef = useRef(false);
  const responseInProgressRef = useRef(false);
  const responseCreatePendingRef = useRef(false);
  const waitForResponseBeforeReviewRef = useRef(false);
  const reviewResponseStartedRef = useRef(false);
  const sessionIdRef = useRef<string | null>(null);
  const sessionStartedAtRef = useRef<number | null>(null);
  const turnCountRef = useRef(0);
  const lastResponseCreatedAtRef = useRef<number | null>(null);
  const sessionEndedSentRef = useRef(false);

  const updateStatus = useCallback((next: TutorStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const releaseResources = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    channelRef.current?.close();
    channelRef.current = null;
    const peer = peerRef.current;
    if (peer) {
      peer.ontrack = null;
      peer.onconnectionstatechange = null;
      peer.close();
    }
    peerRef.current = null;
    if (audioRef.current) audioRef.current.srcObject = null;
    responseInProgressRef.current = false;
    responseCreatePendingRef.current = false;
  }, []);

  const refreshQuota = useCallback(() => {
    void authFetch("/api/language-tutor/quota")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.remainingDailyMinutes === "number") {
          setQuotaInfo({
            plan: String(data.plan || "free"),
            remainingDailyMinutes: data.remainingDailyMinutes,
            remainingMonthlyMinutes: data.remainingMonthlyMinutes,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshQuota();
  }, [refreshQuota]);

  const finalizeRemoteSession = useCallback(
    (
      endStatus: "completed" | "abandoned" | "error",
      disconnectReason?: string,
      keepalive = false,
    ) => {
      const sid = sessionIdRef.current;
      if (!sid || sessionEndedSentRef.current) return;
      sessionEndedSentRef.current = true;
      const durationSeconds = sessionStartedAtRef.current
        ? Math.max(
            0,
            Math.round((Date.now() - sessionStartedAtRef.current) / 1000),
          )
        : 0;

      void authFetch("/api/language-tutor/session/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive,
        body: JSON.stringify({
          sessionId: sid,
          status: endStatus,
          durationSeconds,
          ...(disconnectReason ? { disconnectReason } : {}),
        }),
      })
        .then(() => {
          if (!keepalive) refreshQuota();
        })
        .catch(() => {});
    },
    [refreshQuota],
  );

  const completeReview = useCallback(() => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    finalizeRemoteSession("completed");
    releaseResources();
    updateStatus("finished");
  }, [finalizeRemoteSession, releaseResources, updateStatus]);

  const sendReviewResponse = useCallback(() => {
    if (reviewResponseStartedRef.current || finalizedRef.current) return;
    const channel = channelRef.current;
    if (channel?.readyState === "open") {
      reviewResponseStartedRef.current = true;
      responseCreatePendingRef.current = true;
      channel.send(
        JSON.stringify({
          type: "response.create",
          response: {
            instructions:
              language === "english"
                ? "हमारा अभ्यास समय पूरा हो गया है। कृपया सरल हिंदी में एक छोटा और उत्साहवर्धक spoken review दें: एक अच्छी बात, एक सुधार का सुझाव, और दो आसान English वाक्य उनके हिंदी अर्थ के साथ। कोई score न दें।"
                : "Our practice time is over. Give me a short, warm spoken review in English: mention one specific strength, one simple correction or area to practise, and two short phrases in the target language with English meanings. Keep it encouraging and do not assign a precise score.",
          },
        }),
      );
      window.setTimeout(() => {
        if (!finalizedRef.current) completeReview();
      }, 30000);
    } else {
      setError("The connection closed before your spoken review could begin.");
      completeReview();
    }
  }, [completeReview, language]);

  const requestReview = useCallback(() => {
    if (finishRequestedRef.current) return;
    finishRequestedRef.current = true;
    deadlineRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setMuted(false);
    updateStatus("reviewing");
    const channel = channelRef.current;
    if (channel?.readyState !== "open") {
      setError("The connection closed before your spoken review could begin.");
      completeReview();
      return;
    }

    if (responseInProgressRef.current || responseCreatePendingRef.current) {
      waitForResponseBeforeReviewRef.current = true;
      channel.send(JSON.stringify({ type: "response.cancel" }));
      window.setTimeout(() => {
        if (waitForResponseBeforeReviewRef.current && !finalizedRef.current) {
          waitForResponseBeforeReviewRef.current = false;
          responseInProgressRef.current = false;
          responseCreatePendingRef.current = false;
          sendReviewResponse();
        }
      }, 4000);
      return;
    }

    sendReviewResponse();
  }, [completeReview, sendReviewResponse, updateStatus]);

  const maxAvailableMinutes = quotaInfo
    ? Math.max(
        0,
        Math.min(
          quotaInfo.remainingDailyMinutes,
          quotaInfo.remainingMonthlyMinutes,
        ),
      )
    : 10;
  const effectiveDuration = quotaInfo
    ? Math.max(0, Math.min(duration, maxAvailableMinutes))
    : duration;

  const beginPracticeClock = useCallback(() => {
    const activeMinutes = effectiveDuration > 0 ? effectiveDuration : duration;
    if (deadlineRef.current === null) {
      deadlineRef.current = Date.now() + activeMinutes * 60_000;
      setRemaining(activeMinutes * 60);
    }
    if (
      statusRef.current === "connecting" ||
      statusRef.current === "reconnecting"
    ) {
      updateStatus("live");
    }
  }, [duration, effectiveDuration, updateStatus]);

  useEffect(() => {
    if (status !== "live" && status !== "reconnecting") return;
    const updateCountdown = () => {
      if (deadlineRef.current === null) return;
      const secondsLeft = Math.max(
        0,
        Math.ceil((deadlineRef.current - Date.now()) / 1000),
      );
      setRemaining(secondsLeft);
      if (secondsLeft === 0) requestReview();
    };
    updateCountdown();
    const interval = window.setInterval(updateCountdown, 250);
    window.addEventListener("visibilitychange", updateCountdown);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("visibilitychange", updateCountdown);
    };
  }, [status, requestReview]);

  useEffect(() => {
    const handlePageHide = () => {
      if (sessionIdRef.current && !finalizedRef.current) {
        finalizeRemoteSession("abandoned", "page_unloaded", true);
      }
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      if (sessionIdRef.current && !finalizedRef.current) {
        finalizeRemoteSession("abandoned", "component_unmounted", true);
      }
      releaseResources();
    };
  }, [finalizeRemoteSession, releaseResources]);

  function handleRealtimeEvent(event: MessageEvent<string>) {
    let payload: {
      type?: string;
      transcript?: string;
      response?: {
        id?: string;
        status?: string;
        usage?: Record<string, unknown>;
      };
    };
    try {
      payload = JSON.parse(event.data) as typeof payload;
    } catch {
      return;
    }
    const transcript = payload.transcript?.trim();
    if (
      transcript &&
      payload.type === "conversation.item.input_audio_transcription.completed"
    ) {
      setLines((current) => [
        ...current,
        { id: `line-${++lineIdRef.current}`, speaker: "you", text: transcript },
      ]);
    }
    if (
      transcript &&
      (payload.type === "response.audio_transcript.done" ||
        payload.type === "response.output_audio_transcript.done")
    ) {
      setLines((current) => [
        ...current,
        {
          id: `line-${++lineIdRef.current}`,
          speaker: "tutor",
          text: transcript,
        },
      ]);
      if (finishRequestedRef.current) {
        setReview((current) => `${current}${current ? "\n" : ""}${transcript}`);
      }
    }
    if (payload.type === "response.created") {
      responseCreatePendingRef.current = false;
      responseInProgressRef.current = true;
      lastResponseCreatedAtRef.current = Date.now();
    }
    if (payload.type === "response.done") {
      const sid = sessionIdRef.current;
      const usage =
        payload.response?.usage ??
        (payload as { usage?: Record<string, unknown> }).usage;
      if (sid && usage) {
        const turnIndex = ++turnCountRef.current;
        const responseId =
          payload.response?.id || `turn-${turnIndex}-${Date.now()}`;
        const latencyMs = lastResponseCreatedAtRef.current
          ? Math.max(0, Date.now() - lastResponseCreatedAtRef.current)
          : 0;
        void authFetch("/api/language-tutor/usage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: sid,
            responseId,
            turnIndex,
            latencyMs,
            usage,
          }),
        })
          .then(async (res) => {
            if (!res.ok) {
              console.warn(
                "[LanguageTutor] Usage metering returned",
                res.status,
              );
            }
          })
          .catch((err) => {
            console.warn("[LanguageTutor] Usage metering failed", err);
          });
      }
    }
    if (payload.type === "response.done" && finishRequestedRef.current) {
      responseCreatePendingRef.current = false;
      responseInProgressRef.current = false;
      if (waitForResponseBeforeReviewRef.current) {
        waitForResponseBeforeReviewRef.current = false;
        sendReviewResponse();
      } else if (reviewResponseStartedRef.current) {
        setReviewReady(true);
        completeReview();
      }
    } else if (payload.type === "response.done") {
      responseCreatePendingRef.current = false;
      responseInProgressRef.current = false;
    }
    if (payload.type === "error" && statusRef.current !== "finished") {
      setError(
        "The tutor had a temporary connection issue. Try speaking again, or end the session for a review.",
      );
    }
  }

  async function startSession() {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      setError(
        "Live audio is not supported in this browser. Try a recent version of Chrome, Safari, or Firefox.",
      );
      updateStatus("error");
      return;
    }

    setError("");
    setReview("");
    setReviewReady(false);
    setLines([]);
    finishRequestedRef.current = false;
    finalizedRef.current = false;
    deadlineRef.current = null;
    greetingRequestedRef.current = false;
    responseInProgressRef.current = false;
    responseCreatePendingRef.current = false;
    waitForResponseBeforeReviewRef.current = false;
    reviewResponseStartedRef.current = false;
    const requestedMinutes =
      quotaInfo && maxAvailableMinutes > 0
        ? Math.min(duration, maxAvailableMinutes)
        : duration;
    setRemaining(requestedMinutes * 60);
    updateStatus("connecting");

    let localStream: MediaStream | null = null;
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = localStream;

      const peer = new RTCPeerConnection();
      peerRef.current = peer;
      const channel = peer.createDataChannel("oai-events");
      channelRef.current = channel;

      channel.onmessage = handleRealtimeEvent;
      channel.onopen = () => {
        beginPracticeClock();
        if (!greetingRequestedRef.current) {
          greetingRequestedRef.current = true;
          responseCreatePendingRef.current = true;
          channel.send(JSON.stringify({ type: "response.create" }));
        }
      };
      channel.onclose = () => {
        if (statusRef.current === "live") {
          setError(
            "The tutor connection closed unexpectedly. Your microphone has been released.",
          );
          releaseResources();
          updateStatus("error");
        }
      };

      peer.ontrack = (event) => {
        if (audioRef.current) {
          audioRef.current.srcObject = event.streams[0];
          void audioRef.current.play().catch(() => {
            setError(
              "Audio playback was blocked. Check your device volume and try again.",
            );
          });
        }
      };

      peer.onconnectionstatechange = () => {
        if (peer.connectionState === "connected") {
          if (reconnectTimerRef.current !== null) {
            window.clearTimeout(reconnectTimerRef.current);
            reconnectTimerRef.current = null;
          }
          beginPracticeClock();
        } else if (
          peer.connectionState === "disconnected" &&
          statusRef.current === "live"
        ) {
          updateStatus("reconnecting");
          reconnectTimerRef.current = window.setTimeout(() => {
            if (statusRef.current !== "reconnecting") return;
            setError(
              "The tutor connection could not be restored. Your microphone has been released.",
            );
            updateStatus("error");
            releaseResources();
          }, 15000);
        } else if (peer.connectionState === "failed") {
          setError(
            "We lost the tutor connection. Your microphone has been released.",
          );
          updateStatus("error");
          releaseResources();
        } else if (
          peer.connectionState === "closed" &&
          !finalizedRef.current &&
          ["connecting", "live", "reconnecting"].includes(statusRef.current)
        ) {
          setError(
            "The tutor connection closed unexpectedly. Your microphone has been released.",
          );
          updateStatus("error");
          releaseResources();
        }
      };

      localStream
        .getAudioTracks()
        .forEach((track) => peer.addTrack(track, localStream as MediaStream));

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);

      if (peer.iceGatheringState !== "complete") {
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(
            () =>
              reject(
                new Error(
                  "The secure audio connection took too long to prepare.",
                ),
              ),
            12000,
          );
          const checkGathering = () => {
            if (peer.iceGatheringState === "complete") {
              window.clearTimeout(timeout);
              peer.removeEventListener(
                "icegatheringstatechange",
                checkGathering,
              );
              resolve();
            }
          };
          peer.addEventListener("icegatheringstatechange", checkGathering);
          checkGathering();
        });
      }

      const sdpOffer = peer.localDescription?.sdp;
      if (!sdpOffer) {
        throw new Error("Could not prepare the secure audio connection.");
      }

      const sessionRes = await authFetch("/api/language-tutor/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          durationMinutes: requestedMinutes,
          studentClass,
        }),
      });

      const sessionJson = (await sessionRes.json().catch(() => ({}))) as {
        clientSecret?: string;
        sessionId?: string;
        durationMinutes?: number;
        remainingDailyMinutes?: number;
        remainingMonthlyMinutes?: number;
        error?: string;
      };

      if (!sessionRes.ok || !sessionJson.clientSecret) {
        throw new Error(
          sessionJson.error ||
            "Could not start live language tutor session. Please try again.",
        );
      }

      if (typeof sessionJson.durationMinutes === "number") {
        setRemaining(sessionJson.durationMinutes * 60);
      }

      sessionIdRef.current = sessionJson.sessionId || null;
      sessionStartedAtRef.current = Date.now();
      turnCountRef.current = 0;
      lastResponseCreatedAtRef.current = null;
      sessionEndedSentRef.current = false;
      if (typeof sessionJson.remainingDailyMinutes === "number") {
        setQuotaInfo((prev) => ({
          plan: prev?.plan || "free",
          remainingDailyMinutes: sessionJson.remainingDailyMinutes!,
          remainingMonthlyMinutes:
            sessionJson.remainingMonthlyMinutes ??
            prev?.remainingMonthlyMinutes ??
            0,
        }));
      }

      const response = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionJson.clientSecret}`,
          "Content-Type": "application/sdp",
        },
        body: sdpOffer,
      });

      if (!response.ok) {
        throw new Error(
          `The live audio service could not connect (HTTP ${response.status}). Please try again.`,
        );
      }

      const answerSdp = await response.text();
      if (!answerSdp.startsWith("v=0") || !/^m=audio /m.test(answerSdp)) {
        throw new Error(
          "The live audio service returned an invalid connection response. Please try again.",
        );
      }

      try {
        await peer.setRemoteDescription({ type: "answer", sdp: answerSdp });
      } catch (caught) {
        const errorName = caught instanceof Error ? caught.name : "Error";
        throw new Error(
          `The browser rejected the audio connection response (${errorName}). Please refresh and try again.`,
        );
      }
    } catch (caught) {
      deadlineRef.current = null;
      localStream?.getTracks().forEach((track) => track.stop());
      setError(
        caught instanceof Error && caught.name === "NotAllowedError"
          ? "Microphone access was not allowed. You can enable it in your browser settings and try again."
          : caught instanceof Error
            ? caught.message
            : "We could not connect to your tutor. Please try again.",
      );
      finalizeRemoteSession(
        "error",
        caught instanceof Error ? caught.message : "connection_failed",
      );
      releaseResources();
      updateStatus("error");
    }
  }

  function endSession() {
    if (status === "live" || status === "reconnecting") {
      requestReview();
    }
  }

  function toggleMute() {
    const nextMuted = !muted;
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMuted(nextMuted);
  }

  const statusCopy: Record<TutorStatus, string> = {
    ready: "Ready when you are",
    connecting: "Setting up a private audio connection…",
    live: "You’re speaking with your tutor",
    reconnecting: "Reconnecting to your tutor…",
    reviewing: "Your tutor is preparing a short review",
    finished: "Practice complete — nice work showing up",
    error: "We couldn’t start this practice",
  };

  return (
    <Card
      className="rounded-2xl border-2 border-primary/20 bg-card shadow-sm"
      aria-labelledby="tutor-title"
    >
      <audio ref={audioRef} autoPlay aria-label="Tutor audio" />

      <CardHeader className="space-y-2 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge
            variant="secondary"
            className="gap-1.5 px-3 py-1 text-xs font-semibold"
          >
            <Languages className="h-3.5 w-3.5 text-primary" />
            LIVE VOICE PRACTICE · BEGINNER
          </Badge>
          <Badge variant="outline" className="text-xs">
            German · French · Italian · English (Hindi)
          </Badge>
          {quotaInfo && (
            <Badge variant="outline" className="text-xs font-medium">
              {quotaInfo.plan.toUpperCase()} · {quotaInfo.remainingDailyMinutes}
              m today / {quotaInfo.remainingMonthlyMinutes}m month left
            </Badge>
          )}
        </div>
        <CardTitle id="tutor-title" className="text-xl sm:text-2xl font-bold">
          AI Language Tutor — Live Speaking Practice
        </CardTitle>
        <CardDescription className="text-sm sm:text-base">
          Talk naturally with an AI voice tutor, practise beginner sentences,
          and get a short spoken review at the end.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {status === "ready" || status === "error" ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Choose a language
                </p>
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  role="group"
                  aria-label="Choose a language"
                >
                  {(["german", "french", "italian", "english"] as const).map(
                    (option) => {
                      const selected = language === option;
                      return (
                        <Button
                          key={option}
                          type="button"
                          variant={selected ? "default" : "outline"}
                          className="justify-between rounded-xl h-auto py-2.5 px-3.5 text-left"
                          aria-pressed={selected}
                          onClick={() => setLanguage(option)}
                          data-testid={`tutor-language-${option}`}
                        >
                          <span className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`h-2.5 w-2.5 rounded-full shrink-0 mt-1.5 ${languageMeta[option].dotClass}`}
                              aria-hidden="true"
                            />
                            <span className="min-w-0">
                              <span
                                className="block font-semibold text-sm leading-snug truncate"
                                style={{
                                  fontFamily:
                                    "'Noto Sans Devanagari', 'Hind', 'Inter', sans-serif",
                                }}
                              >
                                {languageMeta[option].label}
                              </span>
                              <span
                                className={`block text-[11px] font-normal leading-snug ${
                                  selected
                                    ? "text-primary-foreground/80"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {languageMeta[option].subtitle}
                              </span>
                            </span>
                          </span>
                          {selected && (
                            <Check className="h-4 w-4 shrink-0 ml-2" />
                          )}
                        </Button>
                      );
                    },
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Your class (Class 6–10)
                </p>
                <div
                  className="grid grid-cols-5 gap-2 max-w-md"
                  role="group"
                  aria-label="Choose your class"
                >
                  {([6, 7, 8, 9, 10] as const).map((cls) => {
                    const selected = studentClass === cls;
                    return (
                      <Button
                        key={cls}
                        type="button"
                        variant={selected ? "default" : "outline"}
                        className="rounded-xl h-10 text-xs sm:text-sm font-semibold"
                        aria-pressed={selected}
                        onClick={() => setStudentClass(cls)}
                        data-testid={`tutor-class-${cls}`}
                      >
                        Class {cls}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Practice duration
                </p>
                <div
                  className="grid grid-cols-2 gap-2.5 max-w-xs"
                  role="group"
                  aria-label="Choose practice duration"
                >
                  {([5, 10] as const).map((minutes) => {
                    const selected = duration === minutes;
                    return (
                      <Button
                        key={minutes}
                        type="button"
                        variant={selected ? "default" : "outline"}
                        className="rounded-xl h-11 gap-1.5"
                        aria-pressed={selected}
                        onClick={() => setDuration(minutes)}
                        data-testid={`tutor-duration-${minutes}`}
                      >
                        <Clock3 className="h-4 w-4" />
                        <span>{minutes} mins</span>
                      </Button>
                    );
                  })}
                </div>
                {quotaInfo &&
                  maxAvailableMinutes > 0 &&
                  maxAvailableMinutes < duration && (
                    <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                      You have {maxAvailableMinutes}m left — this session will
                      automatically use your remaining {maxAvailableMinutes}m.
                    </p>
                  )}
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3 text-xs sm:text-sm text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>
                  Audio is streamed to OpenAI for this live session. MCQ-Gyaan
                  does not save recordings or transcripts.
                </span>
              </div>

              {error && (
                <div
                  className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                  role="alert"
                  data-testid="tutor-error"
                >
                  <CircleAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="button"
                size="lg"
                className="w-full sm:w-auto rounded-xl gap-2"
                onClick={startSession}
                disabled={quotaInfo !== null && maxAvailableMinutes < 1}
                data-testid="tutor-start"
              >
                <Mic className="h-4 w-4" />
                <span>
                  {quotaInfo !== null && maxAvailableMinutes < 1
                    ? "Daily / Monthly voice quota reached"
                    : quotaInfo && maxAvailableMinutes < duration
                      ? `Start ${maxAvailableMinutes}m speaking · Allow microphone`
                      : "Start speaking · Allow microphone"}
                </span>
                <AudioLines className="h-4 w-4" />
              </Button>
            </div>

            <div className="rounded-2xl border border-border bg-muted/30 p-4 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h3 className="font-bold text-base">No tests. Just talking.</h3>
                <p className="text-sm text-muted-foreground">
                  Your tutor uses simple target-language prompts and gentle
                  English coaching. Mistakes are part of learning.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3 space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                  First Hello
                </span>
                <p
                  className="font-semibold text-sm text-foreground"
                  style={{
                    fontFamily:
                      "'Noto Sans Devanagari', 'Hind', 'Inter', sans-serif",
                  }}
                >
                  {languageMeta[language].greeting}
                </p>
                <p className="text-xs text-muted-foreground">
                  {language === "english"
                    ? "Hello! Today we will practise easy spoken English."
                    : "Hello! How are you?"}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4" data-testid="tutor-session">
            <div
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-4"
              role="status"
              aria-live="polite"
              data-testid="tutor-status"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Volume2 className="h-5 w-5" />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                    {languageMeta[language].name} · CLASS {studentClass}
                  </span>
                  <p className="font-bold text-sm sm:text-base text-foreground">
                    {statusCopy[status]}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {status === "live"
                      ? "Speak at your own pace. Your tutor is listening."
                      : status === "reviewing"
                        ? "One strength, a useful correction, and phrases to practise."
                        : status === "finished"
                          ? "You can read your spoken review below."
                          : status === "reconnecting"
                            ? "Reconnecting now; your practice timer continues."
                            : "This may take a few moments."}
                  </p>
                </div>
              </div>

              <Badge
                variant="secondary"
                className="gap-1.5 px-3 py-1.5 text-sm font-mono font-bold"
                role="timer"
                aria-label={`${formatCountdown(remaining)} practice time remaining`}
                data-testid="tutor-timer"
              >
                <Clock3 className="h-4 w-4 text-primary" />
                {formatCountdown(remaining)}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant={muted ? "secondary" : "outline"}
                className="rounded-xl gap-2"
                onClick={toggleMute}
                disabled={status !== "live" && status !== "reconnecting"}
                aria-label={muted ? "Unmute microphone" : "Mute microphone"}
                data-testid="tutor-mute"
              >
                {muted ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
                {muted ? "Unmute" : "Mute"}
              </Button>

              {(status === "live" || status === "reconnecting") && (
                <Button
                  type="button"
                  variant="destructive"
                  className="rounded-xl gap-2"
                  onClick={endSession}
                  data-testid="tutor-end"
                >
                  <X className="h-4 w-4" />
                  End and hear review
                </Button>
              )}
            </div>

            {error && (
              <div
                className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
                data-testid="tutor-session-error"
              >
                <CircleAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {lines.length > 0 && (
              <div
                className="rounded-2xl border border-border bg-muted/30 p-4 space-y-2.5"
                aria-label="Live conversation transcript"
                data-testid="tutor-transcript"
                style={{
                  fontFamily:
                    "'Noto Sans Devanagari', 'Hind', 'Inter', sans-serif",
                }}
              >
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <span>Your Conversation</span>
                  <span className="font-normal normal-case">
                    Only visible during this session
                  </span>
                </div>
                <div className="space-y-2">
                  {lines.slice(-6).map((line) => (
                    <div
                      key={line.id}
                      className={`rounded-xl px-3 py-2 text-sm ${
                        line.speaker === "you"
                          ? "bg-primary/10 text-foreground ml-4"
                          : "bg-background border border-border text-foreground mr-4"
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mr-2">
                        {line.speaker === "you" ? "YOU" : "TUTOR"}
                      </span>
                      {line.text}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {status === "reviewing" && !review && (
              <div
                className="rounded-xl border border-border bg-muted/30 p-3 text-sm text-muted-foreground flex items-center gap-2"
                role="status"
                data-testid="tutor-review-pending"
              >
                <AudioLines className="h-4 w-4 text-primary animate-pulse" />
                Listening for your review…
              </div>
            )}

            {review && (
              <div
                className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-2"
                role="status"
                data-testid="tutor-review"
                style={{
                  fontFamily:
                    "'Noto Sans Devanagari', 'Hind', 'Inter', sans-serif",
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                  <AudioLines className="h-3.5 w-3.5" />
                  Your Spoken Review
                </div>
                <p className="text-sm text-foreground whitespace-pre-line">
                  {review}
                </p>
                {reviewReady && (
                  <p className="text-xs text-muted-foreground">
                    Session ended. Your microphone and connection are closed.
                  </p>
                )}
              </div>
            )}

            {status === "finished" && !review && (
              <div
                className="rounded-2xl border border-border bg-muted/30 p-4 space-y-1.5"
                role="status"
                data-testid="tutor-review-unavailable"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Session Ended
                </div>
                <p className="text-sm text-muted-foreground">
                  Your session has ended. The spoken review transcript wasn’t
                  available this time.
                </p>
              </div>
            )}

            {status === "finished" && (
              <Button
                type="button"
                variant="default"
                className="rounded-xl"
                onClick={() => {
                  setError("");
                  setRemaining(0);
                  setReview("");
                  setReviewReady(false);
                  setLines([]);
                  updateStatus("ready");
                }}
                data-testid="tutor-again"
              >
                Start another practice
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
