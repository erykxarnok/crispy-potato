// A learner's whole journey in a real browser, against the real local backend.
import assert from 'node:assert/strict';
import { after, before, test as nodeTest } from 'node:test';

import { emailedCode, shot, sql, startApp } from './harness.mjs';

const email = `learner-${Date.now()}@example.com`;
const firstPassword = 'first long password';
const newPassword = 'second long password';
let app;
let page;
let failed = false;
// Each step continues from the one before, so after a failure the rest fail at once instead of timing out.
const test = (name, run) =>
  nodeTest(name, async () => {
    assert.ok(!failed, 'an earlier step failed');
    try {
      await run();
    } catch (error) {
      failed = true;
      await shot(page, 'failure');
      throw error;
    }
  });
const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
// Screens left behind in the navigation stack stay in the page, hidden. Look only at what a person can see.
const link = (name) => page.getByRole('link', { name, exact: true }).filter({ visible: true });
const visible = (locator) => locator.first().waitFor({ state: 'visible' });
const field = (name) => page.getByRole('textbox', { name, exact: true }).filter({ visible: true });
const go = (path) => page.goto(app.url + path);

before(async () => {
  app = await startApp();
  page = await app.open();
});
after(() => app.stop());

test('registers and confirms the email address', async () => {
  await visible(button('Create account'));
  await shot(page, '01-welcome');
  await button('Create account').click();
  await visible(field('Name'));
  await button('Create account').click();
  await visible(page.getByText('Enter a valid email address.'));
  await field('Name').fill('Sam');
  await field('Email').fill(email);
  await field('Password').fill(firstPassword);
  await shot(page, '02-sign-up');
  await button('Create account').click();
  await visible(page.getByText('Check your email'));
  await field('Code').fill('000000');
  await button('Confirm').click();
  await visible(page.getByText('That code is wrong or has expired.'));
  await field('Code').fill(await emailedCode(email));
  await button('Confirm').click();
});

test('answers onboarding, skipping one question', async () => {
  await page.getByRole('radio', { name: 'Beginner' }).click();
  await shot(page, '03-onboarding');
  await button('Continue').click();
  await button('Skip').click();
  await page.getByRole('checkbox', { name: 'Boxing', exact: true }).click();
  await button('Continue').click();
  await page.getByRole('radio', { name: '20 minutes' }).click();
  await button('Continue').click();
  await page.getByRole('radio', { name: '3 days' }).click();
  await button('Finish').click();
  await visible(page.getByText('Sam', { exact: false }));
  const [saved] = await sql(
    `select experience_level, objective, minutes_per_day, time_zone from public.profiles p join public.user_preferences u on u.user_id = p.id
     join auth.users a on a.id = p.id where a.email = $1`, [email]);
  assert.deepEqual(saved, { experience_level: 'beginner', objective: null, minutes_per_day: 20, time_zone: 'Europe/Berlin' });
});

test("starts with an honest zero and a plan that matches the learner's choices", async () => {
  await visible(page.getByText('0-day streak'));
  await visible(page.getByText('0 of 3 days this week'));
  await visible(link('Stance and guard, 10 min'));
  await shot(page, '04-home');
});

test('browses a category and opens a course', async () => {
  await page.getByRole('tab', { name: 'Explore' }).click();
  await visible(link('Karate'));
  await shot(page, '05-explore');
  await link('Boxing').click();
  await visible(page.getByText("What you'll work on"));
  await shot(page, '06-category');
  await link('Sample: Boxing foundations').click();
  await visible(button('Start course'));
  await visible(page.getByText('Sample content'));
  await visible(page.getByText('No instructor has been assigned yet.'));
  await shot(page, '07-course');
});

test('starts, times, saves and completes a lesson', async () => {
  await button('Start course').click();
  await visible(page.getByText('No video for this lesson yet'));
  await visible(page.getByText('Set your feet'));
  await button('Start timer').click();
  await page.waitForTimeout(2300);
  await button('Pause timer').click();
  await button('Save lesson').click();
  await visible(button('Remove from saved lessons'));
  await shot(page, '08-lesson');
  await button('Complete lesson').click();
  await visible(page.getByText('Lesson complete'));
  await visible(page.getByText('New achievement: First step.'));
  await shot(page, '09-completed');
  const [session] = await sql(`select practice_seconds from public.training_sessions s join auth.users a on a.id = s.user_id where a.email = $1`, [email]);
  assert.ok(session.practice_seconds >= 2 && session.practice_seconds <= 4, `practised ${session.practice_seconds}s`);
  await button('Next: Basic footwork').click();
  await visible(page.getByText('Step in four directions', { exact: false }));
});

test('keeps Premium lessons locked, but opens the free preview', async () => {
  await go('/course/sample-karate-stances');
  await link('Front stance, 10 min, solo practice, Premium').click();
  await visible(page.getByText('This is a Premium lesson'));
  assert.equal(await page.getByText('Bend the front knee').count(), 0);
  await shot(page, '10-locked');
  await go('/course/sample-kickboxing-balance');
  await button('Try the free lesson').click();
  await visible(button('Complete lesson'));
});

test('unlocks Premium only when the server says so', async () => {
  await sql(`insert into public.subscription_entitlements (user_id, status, provider, current_period_ends_at)
             select id, 'active', 'revenuecat', now() + interval '30 days' from auth.users where email = $1`, [email]);
  await go('/course/sample-karate-stances');
  await link('Front stance, 10 min, solo practice').click();
  await visible(page.getByText('Bend the front knee'));
  await go('/settings/subscription');
  await visible(page.getByText('Active', { exact: true }));
});

test('shows real progress on Home and in My training', async () => {
  await go('/');
  await visible(page.getByText('1-day streak'));
  await visible(page.getByText('Continue learning'));
  await shot(page, '11-home-progress');
  await go('/training');
  await visible(page.getByText('First step'));
  await visible(page.getByText('Saved lessons'));
  await visible(link('Stance and guard, Sample: Boxing foundations'));
  await shot(page, '12-training');
});

test('asks for help and edits the profile', async () => {
  await go('/settings/help');
  await field('Subject').fill('A question');
  await field('Message').fill('How do I change my plan?');
  await button('Send').click();
  await visible(page.getByText('We received your message.'));
  await go('/profile');
  await visible(button('Change name'));
  await shot(page, '13-profile');
  await button('Change name').click();
  await field('Name').fill('Samira');
  await button('Save').click();
  await visible(page.getByText('Samira'));
});

test('resets a forgotten password', async () => {
  await button('Sign out').click();
  await visible(button('Sign in'));
  await button('Sign in').click();
  await button('Forgot your password?').click();
  await field('Password').waitFor({ state: 'hidden' });
  const asked = new Date();
  await field('Email').fill(email);
  await button('Send code').click();
  await visible(field('New password'));
  await field('Code').fill(await emailedCode(email, asked));
  await field('New password').fill(newPassword);
  await button('Set new password').click();
  await visible(page.getByText('Samira', { exact: false }));
});

test('refuses the old password, accepts the new one', async () => {
  await go('/profile');
  await button('Sign out').click();
  await button('Sign in').click();
  await field('Email').fill(email);
  await field('Password').fill(firstPassword);
  await button('Sign in').click();
  await visible(page.getByText('That email and password do not match.'));
  await field('Password').fill(newPassword);
  await button('Sign in').click();
  await visible(page.getByText('Samira', { exact: false }));
});

test('shows a suspended learner a way to get help, and nothing else', async () => {
  await sql(`update public.profiles set account_status = 'suspended' where id = (select id from auth.users where email = $1)`, [email]);
  await go('/explore');
  await visible(page.getByText('Account suspended'));
  assert.equal(await page.getByText('Karate').count(), 0);
  await shot(page, '14-suspended');
  await sql(`update public.profiles set account_status = 'active' where id = (select id from auth.users where email = $1)`, [email]);
});

test('deletes the account and everything in it', async () => {
  await go('/settings/delete-account');
  await field('Your password').fill('wrong password');
  await button('Delete my account').click();
  await visible(page.getByText('That email and password do not match.'));
  await field('Your password').fill(newPassword);
  await button('Delete my account').click();
  await visible(button('Create account'));
  assert.deepEqual(await sql('select id from auth.users where email = $1', [email]), []);
});

test('raised no unexpected errors on the way', () => {
  // The browser logs every refused request; the wrong codes and passwords above are meant to be refused.
  const unexpected = page.problems.filter((text) => !/status of 40[03]/.test(text));
  assert.deepEqual(unexpected, []);
});
