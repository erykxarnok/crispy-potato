-- Product configuration (not sample content): the five categories and the achievement rules.

insert into public.categories (slug, name, overview, learning_objectives, position) values
  ('boxing', 'Boxing', 'Stance, footwork, guard and the basic punches, built up in order.',
   array['Hold a balanced stance and guard', 'Move without crossing your feet', 'Practise the basic punches with control'], 1),
  ('kickboxing', 'Kickboxing', 'Adds kicks and knees to boxing fundamentals, with balance and control first.',
   array['Keep your balance on one leg', 'Return to guard after every technique', 'Combine hands and feet at a steady pace'], 2),
  ('karate', 'Karate', 'Stances, blocks, strikes and forms, with attention to posture and precision.',
   array['Learn the foundation stances', 'Practise basic techniques in the air', 'Build focus and discipline'], 3),
  ('grappling-ground-defence', 'Grappling & Ground Defence', 'Falling safely, protecting yourself on the ground and getting back up.',
   array['Learn how to fall more safely', 'Understand basic ground positions', 'Return to your feet with control'], 4),
  ('real-world-self-defence', 'Real-World Self-Defence', 'Awareness, de-escalation, distance, escape and getting help. Avoiding harm comes first.',
   array['Notice problems early', 'Use words and distance to reduce risk', 'Leave and get help'], 5);

insert into public.achievements (code, title, description, metric, threshold) values
  ('first-lesson', 'First step', 'Complete your first lesson.', 'lessons_completed', 1),
  ('ten-lessons', 'Building the base', 'Complete 10 lessons.', 'lessons_completed', 10),
  ('fifty-lessons', 'Committed student', 'Complete 50 lessons.', 'lessons_completed', 50),
  ('first-course', 'Course complete', 'Complete every lesson in a course.', 'courses_completed', 1),
  ('streak-3', 'Three in a row', 'Train on 3 days in a row.', 'streak_days', 3),
  ('streak-7', 'Full week', 'Train on 7 days in a row.', 'streak_days', 7),
  ('streak-30', 'Discipline', 'Train on 30 days in a row.', 'streak_days', 30);
