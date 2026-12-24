-- DEMONSTRATION CONTENT for development only. Never run this against production.
-- Every row is a draft marked is_sample. The database refuses to publish it. It has not been reviewed by an
-- instructor, names no instructor and has no video.

update public.app_settings set show_sample_content = true;

create temporary table seed_course (cat text, slug text, title text, summary text, access public.access_tier, safety text, outcomes text[], pos smallint);
insert into seed_course values
  ('real-world-self-defence', 'sample-awareness-basics', 'Sample: Awareness basics', 'Notice, decide, leave: habits that help you avoid trouble.', 'free',
   'This course has no physical contact. No training can guarantee your safety. In an emergency, contact your local emergency services.',
   array['Notice exits and people around you', 'Speak clearly and keep distance', 'Know how you would get help'], 1),
  ('boxing', 'sample-boxing-foundations', 'Sample: Boxing foundations', 'Stance, guard and movement, practised alone and without contact.', 'free',
   'Warm up first and clear the space around you. Stop if you feel pain, dizziness or are injured.',
   array['Stand in balance', 'Keep your guard up while moving'], 1),
  ('kickboxing', 'sample-kickboxing-balance', 'Sample: Balance for kickboxing', 'Slow, low, controlled leg work to build balance.', 'premium',
   'Practise near a wall for support. Keep every movement slow and low. Stop if you feel pain or dizziness.',
   array['Lift and lower the knee with control', 'Return to a steady stance'], 1),
  ('karate', 'sample-karate-stances', 'Sample: Karate stances', 'Posture and stance work at a slow pace.', 'premium',
   'Do not force your knees or hips. Stop if you feel pain or dizziness.',
   array['Hold a stable front stance', 'Move with upright posture'], 1),
  ('grappling-ground-defence', 'sample-ground-movement', 'Sample: Moving on the ground', 'Slow solo movement on a mat.', 'premium',
   'Use a mat. Learn falling and partner work only with a qualified instructor present. Stop if you feel pain or dizziness.',
   array['Move your hips on the ground', 'Stand up with control'], 1);

insert into public.courses (category_id, slug, title, summary, description, access, safety_information, learning_outcomes, position, is_sample)
select c.id, s.slug, s.title, s.summary, 'Demonstration content for testing the app. ' || s.summary, s.access, s.safety, s.outcomes, s.pos, true
from seed_course s join public.categories c on c.slug = s.cat;

insert into public.course_prerequisites (course_id, required_course_id)
select a.id, b.id from public.courses a, public.courses b
where a.slug = 'sample-kickboxing-balance' and b.slug = 'sample-boxing-foundations';

create temporary table seed_lesson (course text, pos smallint, slug text, title text, summary text, mode public.practice_mode, minutes smallint, practice smallint, preview boolean, safety text[], steps text[], mistakes text[]);
insert into seed_lesson values
  ('sample-awareness-basics', 1, 'reading-a-space', 'Reading a space', 'Build the habit of noticing exits and people.', 'solo', 6, 120, false,
   array['Never test this by approaching someone.'],
   array['Pause at the entrance|When you enter a place, stop for a moment and look around.', 'Find two exits|Pick the way you came in and one other way out.', 'Notice what changes|Look up from your phone now and then and see who has arrived or left.'],
   array['Staring at people instead of glancing', 'Keeping both ears covered by headphones']),
  ('sample-awareness-basics', 2, 'voice-and-distance', 'Voice and distance', 'Use calm words and space to lower tension.', 'solo', 8, 180, false,
   array['Leaving is always better than winning an argument.'],
   array['Stand side-on|Keep your hands open and visible at chest height.', 'Use a short sentence|Practise aloud: "I don''t want any trouble. I''m leaving."', 'Step away|Move back towards your exit while you speak.'],
   array['Pointing or insulting', 'Backing into a corner']),
  ('sample-awareness-basics', 3, 'getting-help', 'Leaving and getting help', 'Plan who you would contact and where you would go.', 'solo', 5, null, false,
   array['In real danger, contact your local emergency services.'],
   array['Choose a safe place|Name a staffed, well-lit place on a route you use often.', 'Prepare your phone|Check how your phone''s emergency call feature works, without calling.', 'Tell someone|Agree on a check-in message with a person you trust.'],
   array['Waiting to be certain before leaving']),
  ('sample-boxing-foundations', 1, 'stance-and-guard', 'Stance and guard', 'Find a balanced position you can hold and move from.', 'solo', 10, 180, false,
   array['Clear the space around you.', 'Stop if you feel pain or dizziness.'],
   array['Set your feet|Stand with feet about shoulder-width apart, one foot ahead.', 'Soften your knees|Keep your weight even between both feet.', 'Raise your hands|Bring both hands up near your cheeks and tuck your elbows in.'],
   array['Feet in one line', 'Hands dropping as you tire']),
  ('sample-boxing-foundations', 2, 'basic-footwork', 'Basic footwork', 'Step in four directions without crossing your feet.', 'solo', 12, 240, false,
   array['Use a flat, dry floor.', 'Stop if you feel pain or dizziness.'],
   array['Step forward|Move the front foot first, then bring the back foot the same distance.', 'Step back|Move the back foot first, then the front foot.', 'Step sideways|Move the foot nearest to the direction you are going first.'],
   array['Crossing the feet', 'Bouncing too high']),
  ('sample-kickboxing-balance', 1, 'knee-lift-control', 'Knee lift with control', 'Lift, hold and lower the knee slowly.', 'solo', 10, 180, true,
   array['Stand near a wall for support.', 'Stop if you feel pain or dizziness.'],
   array['Stand tall|Start in your stance with your hands up.', 'Lift slowly|Raise one knee to a comfortable height.', 'Lower slowly|Put the foot back where it started.'],
   array['Leaning back', 'Dropping the foot quickly']),
  ('sample-kickboxing-balance', 2, 'balance-and-return', 'Balance and return to stance', 'Add a short hold and return to guard.', 'solo', 12, 240, false,
   array['Stand near a wall for support.', 'Stop if you feel pain or dizziness.'],
   array['Hold for two breaths|Keep the standing knee soft.', 'Return to stance|Place the foot down and check your guard.'],
   array['Locking the standing knee']),
  ('sample-karate-stances', 1, 'front-stance', 'Front stance', 'Learn a long, stable stance.', 'solo', 10, 180, false,
   array['Do not force your knees or hips.', 'Stop if you feel pain or dizziness.'],
   array['Step forward|Take a comfortable step and keep your hips facing front.', 'Bend the front knee|Keep it in line with your toes.'],
   array['Letting the front knee fall inward']),
  ('sample-ground-movement', 1, 'hip-movement', 'Hip movement on the ground', 'Move your hips to the side while lying on your back.', 'solo', 10, 180, false,
   array['Use a mat.', 'Practise partner work only with a qualified instructor present.', 'Stop if you feel pain or dizziness.'],
   array['Lie on your back|Bend your knees and keep your feet flat.', 'Push and slide|Press through one foot and slide your hips away from it.'],
   array['Lifting the head and straining the neck']);

insert into public.lessons (course_id, slug, title, summary, practice_mode, safety_notes, estimated_minutes, practice_seconds, position, is_free_preview, is_sample)
select c.id, l.slug, l.title, l.summary, l.mode, l.safety, l.minutes, l.practice, l.pos, l.preview, true
from seed_lesson l join public.courses c on c.slug = l.course;

insert into public.lesson_content (lesson_id, description, warm_up, common_mistakes)
select x.id, 'Demonstration content, not reviewed by an instructor. ' || l.summary,
       'Walk on the spot for two minutes, then gently circle your shoulders, hips and ankles.', l.mistakes
from seed_lesson l join public.courses c on c.slug = l.course join public.lessons x on x.course_id = c.id and x.slug = l.slug;

insert into public.lesson_steps (lesson_id, position, title, instruction)
select x.id, s.n, split_part(s.step, '|', 1), split_part(s.step, '|', 2)
from seed_lesson l join public.courses c on c.slug = l.course join public.lessons x on x.course_id = c.id and x.slug = l.slug,
     unnest(l.steps) with ordinality s(step, n);

drop table seed_course, seed_lesson;
