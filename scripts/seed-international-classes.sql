-- Seed international-school / multicultural demo content for the launch.
-- Replaces the earlier Chinese seed (scripts/seed-chinese-classes.sql).
-- Applies with: bunx wrangler d1 execute ouryearbook-db --remote --file=scripts/seed-international-classes.sql
-- Destructive reseed: replaces fictional content for these two demo classes. Do not use for image updates/publication.
-- For publication without deleting content, apply scripts/publish-international-classes.sql instead.
-- After reseeding, reapply publish-international-classes.sql to normalize fictional author references.

-- 1) Clean out the previous demo content for the two classes.
DELETE FROM stories WHERE memory_id IN (SELECT id FROM memories WHERE class_id IN ('class-545ea639','class-d41ef556'));
DELETE FROM comments WHERE memory_id IN (SELECT id FROM memories WHERE class_id IN ('class-545ea639','class-d41ef556'));
DELETE FROM memories WHERE class_id IN ('class-545ea639','class-d41ef556');
DELETE FROM memberships WHERE class_id IN ('class-545ea639','class-d41ef556');
DELETE FROM users WHERE id IN (
  'xz_linxiao','xz_chenyu','xz_wangzihan','xz_zhangzixuan','xz_liusiqi','xz_zhaomingxuan',
  'zy_liuyang','zy_zhaoqi','zy_sunmin','zy_wanghao','zy_chenjing','zy_zhoulei',
  'aisha_okonkwo','mateo_silva','hana_kim','liam_oconnor','priya_nair','felix_bauer',
  'daniel_reyes','yuki_tanaka','amara_diallo','sofia_rossi','omar_haddad','grace_bennett'
);

-- 2) Fictional international / multicultural demo classmates (password_hash NULL = demo accounts, cannot log in).
INSERT INTO users (id, email, name, tone, headline, bio, city, joined_at, show_in_directory, quote, password_hash, is_guest) VALUES
-- Lakeside International School, Class of 2024
('aisha_okonkwo','aisha_okonkwo@yearbook.demo','Aisha Okonkwo',1,'Lakeside Int''l · Head Prefect','Born in Lagos, raised between two continents. Kept everyone grounded and somehow always knew where the lost uniforms were.','Lagos / London','2018-09-03',1,'We were a whole world in one classroom.',NULL,0),
('mateo_silva','mateo_silva@yearbook.demo','Mateo Silva',2,'Lakeside Int''l · Football Captain','Came from São Paulo and brought the samba energy to every PE class. Still claims he''d go pro if his knee agreed.','São Paulo','2018-09-03',1,'Best team I ever played for was this class.',NULL,0),
('hana_kim','hana_kim@yearbook.demo','Hana Kim',5,'Lakeside Int''l · Art Club','Quietly drew everyone in her sketchbook. Her mural is still on the library wall.','Seoul','2018-09-03',1,'Some things are worth slowing down for.',NULL,0),
('liam_oconnor','liam_oconnor@yearbook.demo','Liam O''Connor',4,'Lakeside Int''l · Band','Class clown with a guitar. Could turn any dull assembly into a singalong.','Dublin','2018-09-03',1,NULL,NULL,0),
('priya_nair','priya_nair@yearbook.demo','Priya Nair',3,'Lakeside Int''l · Debate Captain','Won every argument and every exam. The reason our debate team had a trophy case.','Bengaluru','2018-09-03',1,'We don''t have to agree to stay friends.',NULL,0),
('felix_bauer','felix_bauer@yearbook.demo','Felix Bauer',2,'Lakeside Int''l · Robotics','Built a robot that could sort the recycling. Always had a spare pen and a spare idea.','Berlin','2018-09-03',1,NULL,NULL,0),
-- Kingsbridge International Academy, Class of 2014
('daniel_reyes','daniel_reyes@yearbook.demo','Daniel Reyes',2,'Kingsbridge Int''l · Class of 2014','The one who organised everything and never took credit. Runs a café back home now.','Manila','2011-09-05',1,'Ten years on, still the same idiots I love.',NULL,0),
('yuki_tanaka','yuki_tanaka@yearbook.demo','Yuki Tanaka',1,'Kingsbridge Int''l · Class of 2014','Quiet, precise, kind. Became an architect and still sketches for fun.','Osaka','2011-09-05',1,'Good bones last a lifetime.',NULL,0),
('amara_diallo','amara_diallo@yearbook.demo','Amara Diallo',3,'Kingsbridge Int''l · Class of 2014','Debate captain turned doctor. The calm in every storm.','Dakar','2011-09-05',1,NULL,NULL,0),
('sofia_rossi','sofia_rossi@yearbook.demo','Sofia Rossi',5,'Kingsbridge Int''l · Class of 2014','Art and mischief in equal measure. Designs book covers in Milan.','Milan','2011-09-05',1,'Some friendships are masterpieces.',NULL,0),
('omar_haddad','omar_haddad@yearbook.demo','Omar Haddad',4,'Kingsbridge Int''l · Class of 2014','Class joker, now a teacher. Still sends the best memes in the group chat.','Amman','2011-09-05',1,NULL,NULL,0),
('grace_bennett','grace_bennett@yearbook.demo','Grace Bennett',1,'Kingsbridge Int''l · Class of 2014','Head girl, honest to a fault, now a lawyer in London.','London','2011-09-05',1,'We were lucky to find each other.',NULL,0);

-- 3) Memberships for the fictional classmates (class owners already hold their own membership).
INSERT INTO memberships (id, class_id, user_id, joined_at, role) VALUES
('lsms_aisha','class-545ea639','aisha_okonkwo','2018-09-03','member'),
('lsms_mateo','class-545ea639','mateo_silva','2018-09-03','member'),
('lsms_hana','class-545ea639','hana_kim','2018-09-03','member'),
('lsms_liam','class-545ea639','liam_oconnor','2018-09-03','member'),
('lsms_priya','class-545ea639','priya_nair','2018-09-03','member'),
('lsms_felix','class-545ea639','felix_bauer','2018-09-03','member'),
('kbms_daniel','class-d41ef556','daniel_reyes','2011-09-05','member'),
('kbms_yuki','class-d41ef556','yuki_tanaka','2011-09-05','member'),
('kbms_amara','class-d41ef556','amara_diallo','2011-09-05','member'),
('kbms_sofia','class-d41ef556','sofia_rossi','2011-09-05','member'),
('kbms_omar','class-d41ef556','omar_haddad','2011-09-05','member'),
('kbms_grace','class-d41ef556','grace_bennett','2011-09-05','member');

-- 4) Memories.
INSERT INTO memories (id, class_id, title, event_date, event_date_end, created_at, created_by, year, location, cover, tags, participant_ids, quote, updated_at) VALUES
-- Lakeside International School, Class of 2024
('ls-m-firstday','class-545ea639','First Day, New Faces','2018-09-03',NULL,'2026-11-02T09:00:00Z','user-e0dc1c87',2018,'Lakeside school gates','/media/demo/ls-firstday.jpg','["First Day","Friends","School"]','["aisha_okonkwo","mateo_silva","hana_kim","user-e0dc1c87"]',NULL,NULL),
('ls-m-festival','class-545ea639','International Food Festival','2021-03-20',NULL,'2026-11-02T09:00:00Z','user-e0dc1c87',2021,'School quad','/media/demo/ls-festival.jpg','["Food","Culture","Spring"]','["hana_kim","priya_nair","felix_bauer","mateo_silva","liam_oconnor"]',NULL,NULL),
('ls-m-trip','class-545ea639','Senior Trip to the Coast','2023-05-12',NULL,'2026-11-02T09:00:00Z','user-e0dc1c87',2023,'Praia Verde','/media/demo/ls-trip.jpg','["Trip","Senior","Summer"]','["aisha_okonkwo","mateo_silva","hana_kim","liam_oconnor","priya_nair","felix_bauer"]',NULL,NULL),
('ls-m-talent','class-545ea639','Talent Show Night','2023-11-15',NULL,'2026-11-02T09:00:00Z','user-e0dc1c87',2023,'School hall','/media/demo/ls-talent.jpg','["Show","Music","Friends"]','["liam_oconnor","hana_kim","user-e0dc1c87"]',NULL,NULL),
('ls-m-graduation','class-545ea639','Graduation Day','2024-06-08',NULL,'2026-11-02T09:00:00Z','user-e0dc1c87',2024,'Lakeside lawns','/media/demo/ls-graduation.jpg','["Graduation","Goodbye","Class of 2024"]','["aisha_okonkwo","mateo_silva","hana_kim","liam_oconnor","priya_nair","felix_bauer"]',NULL,NULL),
-- Kingsbridge International Academy, Class of 2014
('kb-m-exams','class-d41ef556','The Night Before Our Last Exam','2014-06-05',NULL,'2026-11-02T09:00:00Z','user-789a838c',2014,'Common room','/media/demo/kb-exams.jpg','["Exams","Goodbye","School"]','["daniel_reyes","yuki_tanaka","amara_diallo","user-789a838c"]',NULL,NULL),
('kb-m-trip','class-d41ef556','Graduation Trip to the Coast','2014-07-02',NULL,'2026-11-02T09:00:00Z','user-789a838c',2014,'Costa Azul','/media/demo/kb-trip.jpg','["Trip","Graduation","Summer"]','["sofia_rossi","omar_haddad","grace_bennett","daniel_reyes"]',NULL,NULL),
('kb-m-reunion1','class-d41ef556','First Reunion','2019-05-25',NULL,'2026-11-02T09:00:00Z','user-789a838c',2019,'Near the old school','/media/demo/kb-reunion1.jpg','["Reunion","Catch-up"]','["yuki_tanaka","amara_diallo","sofia_rossi"]',NULL,NULL),
('kb-m-reunion10','class-d41ef556','10-Year Reunion','2024-06-15',NULL,'2026-11-02T09:00:00Z','user-789a838c',2024,'A hotel in the city','/media/demo/kb-reunion10.jpg','["Reunion","10 Years","Class of 2014"]','["daniel_reyes","yuki_tanaka","amara_diallo","sofia_rossi","omar_haddad","grace_bennett","user-789a838c"]',NULL,NULL),
('kb-m-now','class-d41ef556','Where We Are Now','2024-06-16',NULL,'2026-11-02T09:00:00Z','user-789a838c',2024,'Our cities','/media/demo/kb-now.jpg','["Today","Friends"]','["daniel_reyes","omar_haddad"]',NULL,NULL);

-- 5) Stories (2 per memory).
INSERT INTO stories (id, memory_id, author_id, shared_at, text, photos) VALUES
-- Lakeside
('ls-s-firstday-1','ls-m-firstday','aisha_okonkwo','2026-11-02T09:05:00Z','First day, I stood at the gate not knowing a soul. Mateo walked me to the locker block and that was that — suddenly I had a whole crew.','[{"src":"/media/demo/ls-firstday.jpg","alt":"First day at the school gate"}]'),
('ls-s-firstday-2','ls-m-firstday','hana_kim','2026-11-02T09:06:00Z','We took our first photo in our own clothes because the uniforms hadn''t arrived yet, under the old oak that''s in every year''s pictures.','[{"src":"/media/demo/ls-firstday.jpg","alt":"First-day photo under the old oak"}]'),
('ls-s-festival-1','ls-m-festival','priya_nair','2026-11-02T09:07:00Z','I brought my grandmother''s sambar and people lined up twice. Watching the quad fill with smells from twenty countries is my favourite memory.','[{"src":"/media/demo/ls-festival.jpg","alt":"International food festival in the quad"}]'),
('ls-s-festival-2','ls-m-festival','felix_bauer','2026-11-02T09:08:00Z','Mateo''s brigadeiro stall ran out in ten minutes. We renamed the festival ''who-can-eat-the-most'' after that.','[{"src":"/media/demo/ls-festival.jpg","alt":"Brigadeiro stall at the festival"}]'),
('ls-s-trip-1','ls-m-trip','liam_oconnor','2026-11-02T09:09:00Z','We hired bikes and got hopelessly lost, then found a beach no one knew existed. Best wrong turn of my life.','[{"src":"/media/demo/ls-trip.jpg","alt":"Cycling on the coastal trip"}]'),
('ls-s-trip-2','ls-m-trip','aisha_okonkwo','2026-11-02T09:10:00Z','We watched the sunset wrapped in the same blanket, none of us wanting to go back to exams.','[{"src":"/media/demo/ls-trip.jpg","alt":"Sunset on the senior trip"}]'),
('ls-s-talent-1','ls-m-talent','hana_kim','2026-11-02T09:11:00Z','Liam played a song he wrote about our class. Half of us were crying before the chorus.','[{"src":"/media/demo/ls-talent.jpg","alt":"Talent show performance"}]'),
('ls-s-talent-2','ls-m-talent','user-e0dc1c87','2026-11-02T09:12:00Z','Standing backstage, I realised these were the people I''d measure every other friendship against.','[{"src":"/media/demo/ls-talent.jpg","alt":"Backstage at the talent show"}]'),
('ls-s-graduation-1','ls-m-graduation','priya_nair','2026-11-02T09:13:00Z','We threw our caps and promised to meet in ten years. I''m holding us to it.','[{"src":"/media/demo/ls-graduation.jpg","alt":"Caps in the air on graduation day"}]'),
('ls-s-graduation-2','ls-m-graduation','felix_bauer','2026-11-02T09:14:00Z','Six countries on one stage. That was the whole point of Lakeside, wasn''t it?','[{"src":"/media/demo/ls-graduation.jpg","alt":"Graduation group on the lawns"}]'),
-- Kingsbridge
('kb-s-exams-1','kb-m-exams','daniel_reyes','2026-11-02T09:15:00Z','We stacked our books and just talked till lights-out. Nobody studied. Nobody needed to. That quiet is something I still chase.','[{"src":"/media/demo/kb-exams.jpg","alt":"Books stacked in the common room"}]'),
('kb-s-exams-2','kb-m-exams','yuki_tanaka','2026-11-02T09:16:00Z','Omar wrote everyone''s name on a scrap of paper and said no matter where we land, don''t lose touch. I kept that paper.','[{"src":"/media/demo/kb-exams.jpg","alt":"Names written on a scrap of paper"}]'),
('kb-s-trip-1','kb-m-trip','sofia_rossi','2026-11-02T09:17:00Z','Three nights by the sea. We wandered all day and talked all night, like we were cramming a lifetime into one week.','[{"src":"/media/demo/kb-trip.jpg","alt":"By the sea on the graduation trip"}]'),
('kb-s-trip-2','kb-m-trip','grace_bennett','2026-11-02T09:18:00Z','The alley to the pier twisted for ages and we got lost three times, but took the most photos there.','[{"src":"/media/demo/kb-trip.jpg","alt":"Alley near the pier"}]'),
('kb-s-reunion1-1','kb-m-reunion1','amara_diallo','2026-11-02T09:19:00Z','First time seeing everyone in five years. Awkward for five minutes, then it was 2014 again.','[{"src":"/media/demo/kb-reunion1.jpg","alt":"First reunion dinner"}]'),
('kb-s-reunion1-2','kb-m-reunion1','sofia_rossi','2026-11-02T09:20:00Z','Everyone had changed jobs, cities, haircuts — but the rhythm of us was exactly the same.','[{"src":"/media/demo/kb-reunion1.jpg","alt":"Reunion group photo"}]'),
('kb-s-reunion10-1','kb-m-reunion10','daniel_reyes','2026-11-02T09:21:00Z','Ten years. Some of us greyer, all of us softer. One sentence in and we were the same idiots.','[{"src":"/media/demo/kb-reunion10.jpg","alt":"Ten-year reunion group"}]'),
('kb-s-reunion10-2','kb-m-reunion10','yuki_tanaka','2026-11-02T09:22:00Z','We made a little book. Page one read: Kingsbridge 2014 — the world we built together.','[{"src":"/media/demo/kb-reunion10.jpg","alt":"The reunion memory book"}]'),
('kb-s-now-1','kb-m-now','daniel_reyes','2026-11-02T09:23:00Z','After the reunion, Omar and I walked the river for hours. Work, kids, old dreams. All of it.','[{"src":"/media/demo/kb-now.jpg","alt":"Walking by the river"}]'),
('kb-s-now-2','kb-m-now','omar_haddad','2026-11-02T09:24:00Z','Turns out everyone''s doing alright. That''s all I needed to know.','[{"src":"/media/demo/kb-now.jpg","alt":"Where we are now"}]');

-- 6) Comments (1 per memory).
INSERT INTO comments (id, memory_id, author_id, at, text) VALUES
('ls-c-firstday','ls-m-firstday','mateo_silva','2026-11-02T10:00:00Z','The sun was ridiculous that day. Perfect first impression.'),
('ls-c-festival','ls-m-festival','hana_kim','2026-11-02T10:01:00Z','Still have the recipe book we made from that day.'),
('ls-c-trip','ls-m-trip','mateo_silva','2026-11-02T10:02:00Z','That sunset photo is my laptop wallpaper.'),
('ls-c-talent','ls-m-talent','aisha_okonkwo','2026-11-02T10:03:00Z','You wrote that song?? I cry every time.'),
('ls-c-graduation','ls-m-graduation','liam_oconnor','2026-11-02T10:04:00Z','Class of 2024. Never sounded so good.'),
('kb-c-exams','kb-m-exams','omar_haddad','2026-11-02T10:05:00Z','A decade later and that paper''s still in my wallet.'),
('kb-c-trip','kb-m-trip','grace_bennett','2026-11-02T10:06:00Z','The jumping photo became my wallpaper for years.'),
('kb-c-reunion1','kb-m-reunion1','daniel_reyes','2026-11-02T10:07:00Z','We said we''d meet every year. The first one''s always the hardest.'),
('kb-c-reunion10','kb-m-reunion10','omar_haddad','2026-11-02T10:08:00Z','Next time, nobody''s allowed to be late.'),
('kb-c-now','kb-m-now','daniel_reyes','2026-11-02T10:09:00Z','Kingsbridge 2014. Always.');

-- 7) Freshen the class title / school / cover so the class hero reads as an international school.
UPDATE classes SET title = 'The World in One Classroom', school = 'Lakeside International School', class_of = 2024, cover = '/media/demo/ls-graduation.jpg' WHERE id = 'class-545ea639';
UPDATE classes SET title = 'Ten Years On', school = 'Kingsbridge International Academy', class_of = 2014, cover = '/media/demo/kb-reunion10.jpg' WHERE id = 'class-d41ef556';
