import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';

import { handlePlayback } from './handler.ts';

const lessonId = '7b0c8c1e-8a4e-4c43-9f0a-5b0f4b1f6a11';
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = (type: 'pkcs1' | 'pkcs8') => Buffer.from(privateKey.export({ type, format: 'pem' })).toString('base64');
const env = {
  SUPABASE_URL: 'http://api.test',
  SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service',
  MUX_SIGNING_KEY_ID: 'mux-key',
  MUX_SIGNING_PRIVATE_KEY: pem('pkcs1'),
  CLOUDFLARE_STREAM_KEY_ID: 'cf-key',
  CLOUDFLARE_STREAM_PRIVATE_KEY: pem('pkcs8'),
  CLOUDFLARE_STREAM_CUSTOMER_CODE: 'abc',
};
const request = (body: unknown = { lessonId }, headers: Record<string, string> = { authorization: 'Bearer learner' }) =>
  new Request('http://fn.test', { method: 'POST', headers, body: JSON.stringify(body) });

function api(allowed: boolean, video?: object) {
  return jest.fn(async (url: string | URL | Request) =>
    String(url).includes('/rpc/can_open_lesson') ? Response.json(allowed) : Response.json(video ? [video] : []),
  );
}
const ready = (provider: string) => ({ status: 'ready', lesson_video_sources: { provider, playback_id: 'play-1' } });

function readToken(token: string) {
  const [header, claims, signature] = token.split('.') as [string, string, string];
  const valid = verify('sha256', Buffer.from(`${header}.${claims}`), createPublicKey(privateKey), Buffer.from(signature, 'base64url'));
  return { valid, claims: JSON.parse(Buffer.from(claims, 'base64url').toString()) };
}

it('signs a Mux URL that expires', async () => {
  const response = await handlePlayback(request(), env, api(true, ready('mux')));
  const { url, expiresAt } = await response.json();
  const parsed = new URL(url);
  expect(`${parsed.origin}${parsed.pathname}`).toBe('https://stream.mux.com/play-1.m3u8');
  const token = readToken(parsed.searchParams.get('token')!);
  expect(token).toMatchObject({ valid: true, claims: { sub: 'play-1', aud: 'v', kid: 'mux-key', exp: expiresAt } });
  expect(expiresAt).toBeGreaterThan(Date.now() / 1000);
});

it('signs a Cloudflare Stream URL', async () => {
  const response = await handlePlayback(request(), env, api(true, ready('cloudflare_stream')));
  const { url } = await response.json();
  const [, token] = new URL(url).pathname.split('/');
  expect(new URL(url).host).toBe('customer-abc.cloudflarestream.com');
  expect(readToken(token!)).toMatchObject({ valid: true, claims: { sub: 'play-1', kid: 'cf-key' } });
});

it("asks the database with the learner's token and never looks up the video on a no", async () => {
  const http = api(false, ready('mux'));
  const response = await handlePlayback(request(), env, http);
  expect(response.status).toBe(403);
  expect(http).toHaveBeenCalledTimes(1);
  expect(http.mock.calls[0]).toEqual([expect.any(String), expect.objectContaining({ headers: expect.objectContaining({ authorization: 'Bearer learner' }) })]);
});

it.each([
  ['no token', request({ lessonId }, {}), env, api(true), 401, 'not_signed_in'],
  ['a malformed id', request({ lessonId: 'x' }), env, api(true), 400, 'invalid_lesson'],
  ['no video', request(), env, api(true), 404, 'video_not_available'],
  ['a video still processing', request(), env, api(true, { ...ready('mux'), status: 'processing' }), 404, 'video_not_available'],
  ['a provider without keys', request(), { ...env, MUX_SIGNING_KEY_ID: undefined }, api(true, ready('mux')), 503, 'video_not_configured'],
])('refuses %s', async (_name, req, settings, http, status, error) => {
  const response = await handlePlayback(req, settings, http);
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error });
});
