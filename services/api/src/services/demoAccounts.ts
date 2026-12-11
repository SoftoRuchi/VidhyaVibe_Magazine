import { query } from '../db';

export const demoEmailDomain = '@demo.vidhyavibe.invalid';

export function isDemoEmail(email?: string | null) {
  return Boolean(email?.toLowerCase().endsWith(demoEmailDomain));
}

export function demoSampleCount(configured: number, chapterCount: number) {
  return Math.min(configured, Math.max(0, chapterCount - 1));
}

export async function demoBookAccess(userId: number, subjectId: number) {
  const [rows]: any = await query(
    `SELECT b.sample_chapters AS sampleChapters
     FROM demo_accounts a
     LEFT JOIN demo_account_books b ON b.user_id = a.user_id AND b.subject_id = ?
     WHERE a.user_id = ? AND EXISTS (
       SELECT 1 FROM course_subjects s
       JOIN course_semesters sem ON sem.id = s.semester_id
       JOIN courses c ON c.id = sem.course_id
       WHERE s.id = b.subject_id AND s.status = 'PUBLISHED' AND s.published_at <= NOW()
         AND c.status = 'PUBLISHED' AND c.published_at <= NOW()
     )`,
    [subjectId, userId],
  );
  return rows[0] as { sampleChapters: number | null } | undefined;
}
