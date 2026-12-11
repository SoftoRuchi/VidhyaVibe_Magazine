import type { NextFunction, Response } from 'express';
import { query } from '../db';
import { assertCanReadSubject, BookAccessError, subjectIdForChapter } from '../services/bookAccess';
import { demoSampleCount } from '../services/demoAccounts';
import { compareChapters } from '../utils/courseChapters';
import { requireAuth, type AuthRequest } from './auth';

function sendAccessError(res: Response, e: unknown) {
  if (e instanceof BookAccessError) {
    return res.status(e.status).json({ error: e.code, message: e.message });
  }
  console.error('[courseAccess]', e);
  return res.status(500).json({ error: 'access_check_failed' });
}

/** Logged-in user may open a book only with a valid license (or while the book is still open). */
export function requireCourseAuth(req: AuthRequest, res: Response, next: NextFunction) {
  return requireAuth(req, res, next);
}

export function requireSubjectAccess(req: AuthRequest, res: Response, next: NextFunction) {
  return requireAuth(req, res, async () => {
    const subjectId = Number(req.params.id);
    if (!subjectId) return res.status(400).json({ error: 'invalid_id' });
    try {
      res.locals.bookEntitlement = await assertCanReadSubject(
        Number(req.user!.id),
        subjectId,
        req.user?.isAdmin,
      );
      next();
    } catch (e) {
      sendAccessError(res, e);
    }
  });
}

export function requireChapterAccess(req: AuthRequest, res: Response, next: NextFunction) {
  return requireAuth(req, res, async () => {
    const chapterId = Number(req.params.id);
    if (!chapterId) return res.status(400).json({ error: 'invalid_id' });
    try {
      const subjectId = await subjectIdForChapter(chapterId);
      if (!subjectId) return res.status(404).json({ error: 'not_found' });
      const entitlement = await assertCanReadSubject(
        Number(req.user!.id),
        subjectId,
        req.user?.isAdmin,
      );
      if (entitlement.accessModel === 'DEMO') {
        const [chapters]: any = await query(
          'SELECT id, title, sort_order AS sortOrder FROM course_chapters WHERE subject_id = ? ORDER BY sort_order, id',
          [subjectId],
        );
        const sample = chapters
          .sort(compareChapters)
          .slice(0, demoSampleCount(entitlement.sampleChapters ?? 0, chapters.length));
        if (!sample.some((chapter: any) => Number(chapter.id) === chapterId)) {
          throw new BookAccessError(
            'chapter_locked',
            'Purchase the complete book to read this chapter.',
          );
        }
      }
      res.locals.bookEntitlement = entitlement;
      next();
    } catch (e) {
      sendAccessError(res, e);
    }
  });
}
