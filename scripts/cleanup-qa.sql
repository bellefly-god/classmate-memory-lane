-- Remove everything the regression scripts created. QA accounts all use
-- @example.com, which is a reserved documentation domain.
DELETE FROM comments WHERE memory_id IN (
  SELECT m.id FROM memories m JOIN classes c ON c.id = m.class_id
  WHERE c.created_by IN (SELECT id FROM users WHERE email LIKE '%@example.com')
);
DELETE FROM stories WHERE memory_id IN (
  SELECT m.id FROM memories m JOIN classes c ON c.id = m.class_id
  WHERE c.created_by IN (SELECT id FROM users WHERE email LIKE '%@example.com')
);
DELETE FROM memories WHERE class_id IN (
  SELECT id FROM classes WHERE created_by IN (SELECT id FROM users WHERE email LIKE '%@example.com')
);
DELETE FROM letters WHERE class_id IN (
  SELECT id FROM classes WHERE created_by IN (SELECT id FROM users WHERE email LIKE '%@example.com')
) OR from_id IN (SELECT id FROM users WHERE email LIKE '%@example.com')
  OR to_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM memberships WHERE class_id IN (
  SELECT id FROM classes WHERE created_by IN (SELECT id FROM users WHERE email LIKE '%@example.com')
) OR user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM classes WHERE created_by IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM photos WHERE owner_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM prefs WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM reports WHERE reporter_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM upload_quota WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@example.com');
DELETE FROM users WHERE email LIKE '%@example.com';
DELETE FROM rate_limits;
