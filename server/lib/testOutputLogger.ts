import fs from "fs";
import path from "path";

export interface GeneratedTestLogPayload {
  source: "student-batch" | "teacher-custom" | "student-custom";
  testId?: string;
  shareCode?: string;
  subject?: string;
  classLevel?: number | string;
  difficulty?: string;
  language?: string;
  questionCount: number;
  modelRequested: string;
  modelUsed: string;
  generationTimeMs: number;
  tokenUsage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  input: any;
  rawModelOutput: any;
  parsedResult: any;
}

const LOG_DIR = path.resolve(process.cwd(), "generated-test-logs");

export function saveGeneratedTestOutput(payload: GeneratedTestLogPayload): string | null {
  try {
    // File logging to generated-test-logs/ is disabled by default
    if (String(process.env.ENABLE_TEST_OUTPUT_FILE_LOGS || "").toLowerCase() !== "true") {
      return null;
    }

    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }

    const now = new Date();
    const istTime = now.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "medium",
    });
    const fileStamp = now.toISOString().replace(/[:.]/g, "-");

    const record = {
      generatedAtIST: istTime,
      source: payload.source,
      testId: payload.testId ?? null,
      shareCode: payload.shareCode ?? null,
      subject: payload.subject ?? null,
      classLevel: payload.classLevel ?? null,
      difficulty: payload.difficulty ?? null,
      language: payload.language ?? null,
      questionCount: payload.questionCount,
      modelRequested: payload.modelRequested,
      modelUsed: payload.modelUsed,
      generationTimeMs: payload.generationTimeMs,
      generationTimeSeconds: `${(payload.generationTimeMs / 1000).toFixed(2)}s`,
      tokenUsage: {
        promptTokens: payload.tokenUsage?.promptTokens ?? 0,
        completionTokens: payload.tokenUsage?.completionTokens ?? 0,
        totalTokens: payload.tokenUsage?.totalTokens ?? 0,
      },
      input: payload.input,
      rawModelOutput: payload.rawModelOutput,
      parsedResult: payload.parsedResult,
    };

    const jsonString = JSON.stringify(record, null, 2);

    const latestPath = path.join(LOG_DIR, "latest-test-output.json");
    const archivePath = path.join(LOG_DIR, `test-${fileStamp}-${payload.source}.json`);

    fs.writeFileSync(latestPath, jsonString, "utf-8");
    fs.writeFileSync(archivePath, jsonString, "utf-8");

    console.log(`\n==================== [GENERATED TEST LOG (${payload.source})] ====================`);
    console.log(`🕒 Time: ${record.generatedAtIST} | Duration: ${record.generationTimeSeconds} (${record.generationTimeMs}ms)`);
    console.log(`🤖 Model Requested: ${record.modelRequested} | Real Model Used: ${record.modelUsed}`);
    console.log(`📊 Tokens -> Input: ${record.tokenUsage.promptTokens} | Output: ${record.tokenUsage.completionTokens} | Total: ${record.tokenUsage.totalTokens}`);
    console.log(`\n--- [FULL OPENAI INPUT] ---`);
    console.log(JSON.stringify(record.input, null, 2));
    console.log(`\n--- [FULL OPENAI RAW OUTPUT] ---`);
    console.log(
      typeof record.rawModelOutput === "string"
        ? record.rawModelOutput
        : JSON.stringify(record.rawModelOutput, null, 2),
    );
    console.log(`========================================================================\n`);
    console.log(`📝 [TEST LOG SAVED] ${latestPath} & ${archivePath}`);
    return latestPath;
  } catch (err: any) {
    console.warn("⚠️ [TEST LOG ERROR] Failed to save generated test log:", err?.message || err);
    return null;
  }
}
