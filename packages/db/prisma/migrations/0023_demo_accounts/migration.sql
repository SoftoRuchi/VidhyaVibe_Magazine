CREATE TABLE IF NOT EXISTS demo_accounts (
  user_id BIGINT NOT NULL PRIMARY KEY,
  CONSTRAINT demo_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS demo_account_books (
  user_id BIGINT NOT NULL,
  subject_id BIGINT NOT NULL,
  sample_chapters INT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, subject_id),
  INDEX demo_account_books_subject_id_idx (subject_id),
  CONSTRAINT demo_account_books_user_id_fkey FOREIGN KEY (user_id) REFERENCES demo_accounts(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT demo_account_books_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES course_subjects(id) ON DELETE CASCADE ON UPDATE CASCADE
);
