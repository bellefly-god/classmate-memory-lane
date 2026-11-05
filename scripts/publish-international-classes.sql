-- Publish ONLY the two fictional international demo books as read-only samples.
-- Apply with: bunx wrangler d1 execute ouryearbook-db --remote --file=scripts/publish-international-classes.sql
-- Non-destructive and repeatable: no content/accounts/memberships are deleted.
-- Before applying, verify their directory memberships contain only fictional demo users.

-- Replace dangling real-account references in the fictional seeded content.
UPDATE stories SET author_id = 'felix_bauer'
WHERE id = 'ls-s-talent-2' AND memory_id = 'ls-m-talent' AND author_id = 'user-e0dc1c87';
UPDATE memories SET created_by = 'aisha_okonkwo' WHERE class_id = 'class-545ea639' AND created_by = 'user-e0dc1c87';
UPDATE memories SET created_by = 'daniel_reyes' WHERE class_id = 'class-d41ef556' AND created_by = 'user-789a838c';
UPDATE memories SET participant_ids = COALESCE((
  SELECT json_group_array(j.value)
  FROM json_each(memories.participant_ids) j
  JOIN memberships ms ON ms.class_id = memories.class_id AND ms.user_id = j.value
), '[]') WHERE class_id IN ('class-545ea639', 'class-d41ef556');

-- The application uses is_sample for anonymous reads AND server-side write locks.
-- Do not change the privacy value or make other class books public.
UPDATE classes SET is_sample = 1 WHERE id IN ('class-545ea639', 'class-d41ef556');

SELECT c.id, c.school, c.class_of, c.is_sample,
  (SELECT COUNT(*) FROM memberships ms WHERE ms.class_id = c.id) AS members,
  (SELECT COUNT(*) FROM memories m WHERE m.class_id = c.id) AS memories,
  (SELECT COUNT(*) FROM stories s JOIN memories m ON m.id = s.memory_id WHERE m.class_id = c.id) AS stories,
  (SELECT COUNT(*) FROM comments co JOIN memories m ON m.id = co.memory_id WHERE m.class_id = c.id) AS comments
FROM classes c WHERE c.id IN ('class-545ea639', 'class-d41ef556');
