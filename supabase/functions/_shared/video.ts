// Video providers behind one interface. Each returns a short-lived signed URL, so a copied link stops
// working. Uses only Web APIs: the same file runs in Supabase Edge Functions (Deno) and in Node tests.

export type Env = Record<string, string | undefined>;
export type VideoProviderName = 'mux' | 'cloudflare_stream';

export interface VideoProvider {
  signedPlaybackUrl(playbackId: string, expiresAt: number): Promise<string>;
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const encodeJson = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

function derLength(length: number): number[] {
  if (length < 128) return [length];
  const bytes: number[] = [];
  for (let rest = length; rest > 0; rest >>= 8) bytes.unshift(rest & 0xff);
  return [0x80 | bytes.length, ...bytes];
}

/** Mux issues PKCS#1 keys, but Web Crypto only reads PKCS#8, which is the same key in a small wrapper. */
function toPkcs8(pem: string): Uint8Array<ArrayBuffer> {
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, '')), (char) => char.charCodeAt(0));
  if (!pem.includes('RSA PRIVATE KEY')) return der;
  const rsaAlgorithm = [0x02, 0x01, 0x00, 0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  const key = [0x04, ...derLength(der.length), ...der];
  return Uint8Array.from([0x30, ...derLength(rsaAlgorithm.length + key.length), ...rsaAlgorithm, ...key]);
}

async function signRs256(keyId: string, base64Pem: string, claims: Record<string, unknown>): Promise<string> {
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('pkcs8', toPkcs8(atob(base64Pem)), algorithm, false, ['sign']);
  const body = `${encodeJson({ alg: 'RS256', typ: 'JWT', kid: keyId })}.${encodeJson({ ...claims, kid: keyId })}`;
  const signature = await crypto.subtle.sign(algorithm, key, new TextEncoder().encode(body));
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

/** Returns null when the provider's settings are missing, so callers can report "not configured". */
export function createVideoProvider(name: VideoProviderName, env: Env): VideoProvider | null {
  if (name === 'mux') {
    const { MUX_SIGNING_KEY_ID: keyId, MUX_SIGNING_PRIVATE_KEY: privateKey } = env;
    if (!keyId || !privateKey) return null;
    return {
      async signedPlaybackUrl(playbackId, expiresAt) {
        const token = await signRs256(keyId, privateKey, { sub: playbackId, aud: 'v', exp: expiresAt });
        return `https://stream.mux.com/${encodeURIComponent(playbackId)}.m3u8?token=${token}`;
      },
    };
  }
  const { CLOUDFLARE_STREAM_KEY_ID: keyId, CLOUDFLARE_STREAM_PRIVATE_KEY: privateKey, CLOUDFLARE_STREAM_CUSTOMER_CODE: customer } = env;
  if (!keyId || !privateKey || !customer) return null;
  return {
    async signedPlaybackUrl(playbackId, expiresAt) {
      const token = await signRs256(keyId, privateKey, { sub: playbackId, exp: expiresAt });
      return `https://customer-${customer}.cloudflarestream.com/${token}/manifest/video.m3u8`;
    },
  };
}
