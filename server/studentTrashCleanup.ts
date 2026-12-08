import pool from "./db";
import { getSchoolTableNames } from "./schoolProvisioning";

/** Permanently removes expired student profiles only; historical submissions/results are retained. */
export async function cleanupExpiredSchoolStudentTrash() {
  const schools = await pool.query(
    "SELECT table_prefix FROM schools WHERE table_prefix IS NOT NULL AND is_approved = TRUE",
  );
  let deletedProfiles = 0;
  for (const school of schools.rows) {
    try {
      const tables = getSchoolTableNames(school.table_prefix);

      // Existing school databases may predate the Trash feature. Ensure the
      // timestamp column exists before any cleanup query references it.
      await pool.query(`
        ALTER TABLE ${tables.students}
          ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
      `);

      // Start the 30-day retention window for legacy deleted students when
      // this migration is first applied. New deletions set deleted_at directly.
      await pool.query(`
        UPDATE ${tables.students}
           SET deleted_at = NOW()
         WHERE status = 'deleted' AND deleted_at IS NULL;
      `);

      const result = await pool.query(
        `DELETE FROM ${tables.students}
          WHERE status = 'deleted'
            AND deleted_at IS NOT NULL
            AND deleted_at <= NOW() - INTERVAL '30 days'`,
      );
      deletedProfiles += result.rowCount || 0;
    } catch (error) {
      console.error(
        `[STUDENT TRASH CLEANUP] Failed for ${school.table_prefix}:`,
        error,
      );
    }
  }
  if (deletedProfiles) {
    console.log(
      `[STUDENT TRASH CLEANUP] Permanently removed ${deletedProfiles} expired student profile(s); historical submissions were retained.`,
    );
  }
}

export function startStudentTrashCleanup() {
  const run = () =>
    cleanupExpiredSchoolStudentTrash().catch((error) =>
      console.error("[STUDENT TRASH CLEANUP] Scheduled run failed:", error),
    );
  void run();
  const timer = setInterval(run, 60 * 60 * 1000);
  timer.unref?.();
}
