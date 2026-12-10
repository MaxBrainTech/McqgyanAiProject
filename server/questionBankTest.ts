import type { Express, Request, Response } from "express";
import { validateCurriculumSelection, type CurriculumSelection } from "@shared/curriculum";
import { getQuestionBankAvailability } from "./services/questionBankSelector";

export function registerQuestionBankTestRoutes(app: Express) {
  app.post("/api/question-bank/availability", async (req: Request, res: Response) => {
    try {
      const classLevel = Number(req.body?.classLevel);
      const subject = String(req.body?.subject ?? "").trim();
      if (!Number.isInteger(classLevel) || classLevel < 1 || classLevel > 12 || !subject) {
        return res.status(400).json({ error: "Valid classLevel and subject are required." });
      }

      let validatedCurriculumSelection: CurriculumSelection | null = null;
      if (req.body?.curriculumSelection) {
        const check = validateCurriculumSelection(req.body.curriculumSelection);
        if (check.valid) {
          validatedCurriculumSelection = check.data;
        }
      }

      const customTopics = Array.isArray(req.body?.customTopics)
        ? req.body.customTopics.map((t: unknown) => String(t).trim()).filter(Boolean)
        : [];

      const availability = await getQuestionBankAvailability({
        classLevel,
        subject,
        curriculumSelection: validatedCurriculumSelection,
        customTopics,
      });

      return res.json(availability);
    } catch (error: any) {
      console.error("[QB AVAILABILITY ERROR]", error);
      return res.status(500).json({ error: error?.message || "Failed to check availability" });
    }
  });
}
