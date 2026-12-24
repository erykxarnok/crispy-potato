import * as SecureStore from 'expo-secure-store';

import { secureStorage } from './secureStorage';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    store,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});
const { store } = SecureStore as unknown as { store: Map<string, string> };
beforeEach(() => store.clear());

it('stores a long session in pieces that each fit, and reads it back', async () => {
  const session = JSON.stringify({ token: 'x'.repeat(5000), name: 'Zoë 空手' });
  await secureStorage.setItem('session', session);
  expect(Math.max(...[...store.values()].map((value) => value.length))).toBeLessThanOrEqual(2048);
  expect(await secureStorage.getItem('session')).toBe(session);
});

it('leaves nothing behind after a shorter save or a sign-out', async () => {
  await secureStorage.setItem('session', 'a'.repeat(5000));
  await secureStorage.setItem('session', 'short');
  expect([...store.keys()].sort()).toEqual(['session.0', 'session.count']);
  await secureStorage.removeItem('session');
  expect(store.size).toBe(0);
});

it('treats an interrupted save as signed out', async () => {
  jest.mocked(SecureStore.setItemAsync).mockImplementationOnce(async (key, value) => void store.set(key, value)).mockRejectedValueOnce(new Error('killed'));
  await expect(secureStorage.setItem('session', 'a'.repeat(5000))).rejects.toThrow('killed');
  expect(await secureStorage.getItem('session')).toBeNull();
});
