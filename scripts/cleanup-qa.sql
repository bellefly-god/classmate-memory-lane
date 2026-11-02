-- Remove everything the regression scripts (and manual testing) created.
-- "Real" accounts are any user with a password; the eight sample profiles in
-- the Riverside book have no password and are left alone.
DELETE FROM comments WHERE memory_id IN (
  SELECT m.id FROM memories m JOIN classes c ON c.id = m.class_id
  WHERE c.created_by IN (SELECT id FROM users WHERE password_hash IS NOT NULL)
);
DELETE FROM stories WHERE memory_id IN (
  SELECT m.id FROM memories m JOIN classes c ON c.id = m.class_id
  WHERE c.created_by IN (SELECT id FROM users WHERE password_hash IS NOT NULL)
);
DELETE FROM memories WHERE class_id IN (
  SELECT id FROM classes WHERE created_by IN (SELECT id FROM users WHERE password_hash IS NOT NULL)
);
DELETE FROM letters WHERE class_id IN (
  SELECT id FROM classes WHERE created_by IN (SELECT id FROM users WHERE password_hash IS NOT NULL)
) OR from_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL)
  OR to_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM memberships WHERE class_id IN (
  SELECT id FROM classes WHERE created_by IN (SELECT id FROM users WHERE password_hash IS NOT NULL)
) OR user_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM classes WHERE created_by IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM photos WHERE owner_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM prefs WHERE user_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM reports WHERE reporter_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM upload_quota WHERE user_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM password_resets WHERE user_id IN (SELECT id FROM users WHERE password_hash IS NOT NULL);
DELETE FROM users WHERE password_hash IS NOT NULL;
DELETE FROM email_outbox;
DELETE FROM rate_limits;
