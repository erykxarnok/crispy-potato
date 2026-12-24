// POST { "lessonId": "<uuid>" } with the learner's access token → { url, expiresAt }.
// The database decides who may watch, using the learner's own token. Only after a yes does this
// function use the service role to read the provider's identifiers, which clients can never see.
import { createVideoProvider, type Env, type VideoProviderName } from '../_shared/video.ts';

const VALID_FOR_SECONDS = 2 * 60 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const failure = (status: number, code: string) => json(status, { error: code });

interface VideoRow {
  status: string;
  lesson_video_sources: { provider: VideoProviderName; playback_id: string | null } | null;
}

export async function handlePlayback(request: Request, env: Env, http: typeof fetch = fetch): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return failure(405, 'method_not_allowed');

  const { SUPABASE_URL: api, SUPABASE_ANON_KEY: anonKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey } = env;
  if (!api || !anonKey || !serviceKey) return failure(500, 'server_not_configured');

  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return failure(401, 'not_signed_in');

  const body: unknown = await request.json().catch(() => null);
  const lessonId = body && typeof body === 'object' && 'lessonId' in body ? body.lessonId : null;
  if (typeof lessonId !== 'string' || !UUID.test(lessonId)) return failure(400, 'invalid_lesson');

  try {
    const access = await http(`${api}/rest/v1/rpc/can_open_lesson`, {
      method: 'POST',
      headers: { apikey: anonKey, authorization, 'content-type': 'application/json' },
      body: JSON.stringify({ p_lesson_id: lessonId }),
    });
    if (access.status === 401) return failure(401, 'not_signed_in');
    if (!access.ok || (await access.json()) !== true) return failure(403, 'no_access');

    const lookup = await http(
      `${api}/rest/v1/lesson_videos?lesson_id=eq.${lessonId}&select=status,lesson_video_sources(provider,playback_id)`,
      { headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}` } },
    );
    if (!lookup.ok) return failure(502, 'lookup_failed');
    const [video] = (await lookup.json()) as VideoRow[];
    const source = video?.lesson_video_sources;
    if (video?.status !== 'ready' || !source?.playback_id) return failure(404, 'video_not_available');

    const provider = createVideoProvider(source.provider, env);
    if (!provider) return failure(503, 'video_not_configured');
    const expiresAt = Math.floor(Date.now() / 1000) + VALID_FOR_SECONDS;
    return json(200, { url: await provider.signedPlaybackUrl(source.playback_id, expiresAt), expiresAt });
  } catch (error) {
    console.error('lesson-playback failed', error instanceof Error ? error.message : 'unknown error');
    return failure(502, 'playback_failed');
  }
}
