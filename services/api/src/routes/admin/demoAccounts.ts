import { Router, type NextFunction, type Request, type Response } from 'express';
import { hashPassword } from '../../auth/password';
import { getPool, query } from '../../db';
import { requireAdmin } from '../../middleware/admin';
import { requireAuth } from '../../middleware/auth';
import { applyListDiscount, ensureBookAccessTables } from '../../services/bookAccess';
import { demoEmailDomain } from '../../services/demoAccounts';

const router = Router();
router.use(requireAuth, requireAdmin);

const bookCatalog = `
  FROM course_subjects s
  JOIN course_semesters sem ON sem.id = s.semester_id
  JOIN courses c ON c.id = sem.course_id
`;
const publishedBook = `s.status = 'PUBLISHED' AND s.published_at <= NOW()
    AND c.status = 'PUBLISHED' AND c.published_at <= NOW()`;

function digitalPrice(book: { price: unknown; discountPct: number | null }) {
  return applyListDiscount(book.price == null ? null : Number(book.price), book.discountPct) ?? 0;
}

router.get('/', async (_req, res, next) => {
  try {
    await ensureBookAccessTables();
    const [rows]: any = await query(
      `SELECT s.id, s.name, c.name AS courseName, sem.number AS semesterNumber, s.price, s.discount_pct AS discountPct,
              (${publishedBook}) AS isPublished,
              (SELECT COUNT(*) FROM course_chapters ch WHERE ch.subject_id = s.id) AS chapterCount
       ${bookCatalog} ORDER BY c.name, sem.number, s.name`,
    );
    const [accounts] = await query(
      `SELECT u.id, u.name, u.email, b.subject_id AS bookId, s.name AS bookName, b.sample_chapters AS sampleChapters
       FROM demo_accounts a JOIN users u ON u.id = a.user_id
       LEFT JOIN demo_account_books b ON b.user_id = a.user_id
       LEFT JOIN course_subjects s ON s.id = b.subject_id
       ORDER BY u.id DESC, s.name`,
    );
    const books = rows.map(({ price, discountPct, isPublished, ...book }: any) => ({
      ...book,
      unavailableReason: !isPublished
        ? 'Publish this book and its course'
        : Number(book.chapterCount) < 2
          ? 'Add at least two chapters'
          : digitalPrice({ price, discountPct }) <= 0
            ? 'Set a digital price'
            : null,
    }));
    res.json({ books, accounts });
  } catch (error) {
    next(error);
  }
});

async function saveDemoAccount(req: Request, res: Response, next: NextFunction) {
  const id = req.params.id == null ? null : Number(req.params.id);
  if (id !== null && (!Number.isSafeInteger(id) || id <= 0)) {
    return res.status(400).json({ message: 'Invalid demo account.' });
  }
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const books = req.body?.books;
  const validName = /^[a-z0-9][a-z0-9._-]{2,39}$/i.test(name);
  if (id === null && !validName) {
    return res.status(400).json({
      message:
        'Enter a login name of 3–40 letters, numbers, dots, underscores, or hyphens, starting with a letter or number.',
    });
  }
  if (
    (id === null || password) &&
    (!password.trim() || password.length < 8 || Buffer.byteLength(password) > 72)
  ) {
    return res
      .status(400)
      .json({ message: 'Enter a password with at least 8 characters and at most 72 bytes.' });
  }
  if (
    !Array.isArray(books) ||
    !books.length ||
    books.some(
      (book) =>
        !Number.isSafeInteger(book?.id) ||
        book.id <= 0 ||
        !Number.isSafeInteger(book?.sampleChapters) ||
        book.sampleChapters < 1,
    ) ||
    new Set(books.map((book) => book.id)).size !== books.length
  ) {
    return res.status(400).json({
      message: 'Enter an account name and a sample chapter count for each selected book.',
    });
  }

  try {
    await ensureBookAccessTables();
    const email = `${name.toLowerCase()}${demoEmailDomain}`;
    const passwordHash = password ? await hashPassword(password) : null;
    await query(
      'CREATE TABLE IF NOT EXISTS user_auth (id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id BIGINT UNIQUE, password_hash VARCHAR(255), created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)',
    );
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      if (id !== null) {
        const [accounts]: any = await conn.query(
          'SELECT u.name FROM demo_accounts a JOIN users u ON u.id = a.user_id WHERE a.user_id = ? FOR UPDATE',
          [id],
        );
        const account = accounts[0];
        if (!account || (!validName && account.name !== name)) {
          await conn.rollback();
          return account
            ? res.status(400).json({ message: 'Enter a valid demo login name.' })
            : res.status(404).json({ message: 'Demo account not found.' });
        }
        if (name !== account.name) {
          const [matches]: any = await conn.query(
            'SELECT id FROM users WHERE LOWER(TRIM(name)) = LOWER(?) AND id <> ? LIMIT 1',
            [name, id],
          );
          if (matches.length) {
            await conn.rollback();
            return res.status(409).json({ message: 'That login name is already in use.' });
          }
          await conn.query(
            'UPDATE users SET name = ?, email = ?, updatedAt = NOW(3) WHERE id = ?',
            [name, email, id],
          );
        }
      } else {
        const [matches]: any = await conn.query(
          'SELECT id FROM users WHERE LOWER(TRIM(name)) = LOWER(?) LIMIT 1',
          [name],
        );
        if (matches.length) {
          await conn.rollback();
          return res.status(409).json({ message: 'That login name is already in use.' });
        }
      }
      const [subjects]: any = await conn.query(
        `SELECT s.id, s.price, s.discount_pct AS discountPct, (SELECT COUNT(*) FROM course_chapters ch WHERE ch.subject_id = s.id) AS chapterCount
         ${bookCatalog} WHERE ${publishedBook} AND s.id IN (?) FOR UPDATE`,
        [books.map((book) => book.id)],
      );
      const chapterCounts = new Map<number, number>(
        subjects
          .filter((book: any) => digitalPrice(book) > 0)
          .map((book: any) => [Number(book.id), Number(book.chapterCount)]),
      );
      if (books.some((book) => book.sampleChapters >= (chapterCounts.get(book.id) ?? 0))) {
        await conn.rollback();
        return res.status(400).json({
          message:
            'Select published books with a digital price and leave at least one chapter locked in each book.',
        });
      }
      let userId = id;
      if (userId === null) {
        const [user]: any = await conn.query(
          'INSERT INTO users (name, email, updatedAt) VALUES (?, ?, NOW(3))',
          [name, email],
        );
        userId = Number(user.insertId);
        await conn.query('INSERT INTO demo_accounts (user_id) VALUES (?)', [userId]);
      } else {
        await conn.query('DELETE FROM demo_account_books WHERE user_id = ?', [userId]);
      }
      if (passwordHash) {
        await conn.query(
          'INSERT INTO user_auth (user_id, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)',
          [userId, passwordHash],
        );
      }
      await conn.query(
        'INSERT INTO demo_account_books (user_id, subject_id, sample_chapters) VALUES ?',
        [books.map((book) => [userId, book.id, book.sampleChapters])],
      );
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
    res
      .set('Cache-Control', 'no-store')
      .status(id === null ? 201 : 200)
      .json({ name });
  } catch (error) {
    if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'That login name is already in use.' });
    }
    next(error);
  }
}

router.post('/', saveDemoAccount);
router.put('/:id', saveDemoAccount);

export default router;
