import * as SecureStore from 'expo-secure-store';

// Keeps the session in the Android Keystore / iOS Keychain. A single entry can be limited to 2048
// bytes, which a session exceeds, so it is split. The count is written last: a save that is cut
// short reads as "signed out" instead of as a broken session.
const CHUNK = 1800;
const countKey = (key: string) => `${key}.count`;
const partKey = (key: string, index: number) => `${key}.${index}`;

async function readCount(key: string): Promise<number> {
  return Number((await SecureStore.getItemAsync(countKey(key))) ?? 0);
}

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = await readCount(key);
    if (!count) return null;
    const parts = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(partKey(key, i))));
    return parts.some((part) => part === null) ? null : decodeURIComponent(parts.join(''));
  },
  async setItem(key: string, value: string): Promise<void> {
    await secureStorage.removeItem(key);
    // Encoded so that one character is always one byte.
    const encoded = encodeURIComponent(value);
    const count = Math.ceil(encoded.length / CHUNK);
    for (let i = 0; i < count; i += 1) await SecureStore.setItemAsync(partKey(key, i), encoded.slice(i * CHUNK, (i + 1) * CHUNK));
    await SecureStore.setItemAsync(countKey(key), String(count));
  },
  async removeItem(key: string): Promise<void> {
    const count = await readCount(key);
    await SecureStore.deleteItemAsync(countKey(key));
    for (let i = 0; i < count; i += 1) await SecureStore.deleteItemAsync(partKey(key, i));
  },
};
