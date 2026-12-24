import { errorMessage } from './errors';

it('explains known problems and never shows technical details', () => {
  expect(errorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe('That email and password do not match.');
  expect(errorMessage(new TypeError('Network request failed'))).toMatch('No connection');
  expect(errorMessage({ code: '42501', message: 'This lesson needs Premium' })).toBe('This lesson needs Premium.');
  expect(errorMessage({ code: '42501', message: 'permission denied for table profiles' })).toBe('Something went wrong. Please try again.');
  expect(errorMessage({ code: '23505', message: 'duplicate key value violates unique constraint' })).toBe('Something went wrong. Please try again.');
  expect(errorMessage(null)).toBe('Something went wrong. Please try again.');
});
