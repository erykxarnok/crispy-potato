// Runs a real Supabase backend locally: Postgres, Auth and the REST API in Docker, plus a small
// gateway that gives them the same URLs as a hosted project. For development and tests only.
//
//   up      start the containers, apply migrations and the sample seed
//   reset   rebuild the database from the migrations and seed
//   serve   run the gateway on http://127.0.0.1:54321 (needed by the app and the API tests)
//   down    remove the containers and their data
import { execFileSync, spawnSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const secretsFile = join(root, 'supabase/.local-secrets.json');
const network = 'strikecode-local';
const images = {
  db: 'supabase/postgres:17.6.1.054',
  auth: 'supabase/gotrue:v2.183.0',
  rest: 'postgrest/postgrest:v14.1',
  mail: 'axllent/mailpit:v1.27',
};
const ports = { gateway: 54321, db: 54322, auth: 54323, mail: 54324, rest: 54325 };
const container = (name) => `strikecode-${name}`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function signKey(secret, role) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ role, iss: 'supabase', exp: 4102444800 })}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

// Generated on this machine and ignored by Git.
function secrets() {
  if (!existsSync(secretsFile)) {
    const jwtSecret = randomBytes(32).toString('hex');
    writeFileSync(
      secretsFile,
      JSON.stringify(
        {
          jwtSecret,
          dbPassword: randomBytes(16).toString('hex'),
          anonKey: signKey(jwtSecret, 'anon'),
          serviceRoleKey: signKey(jwtSecret, 'service_role'),
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  }
  return JSON.parse(readFileSync(secretsFile, 'utf8'));
}

async function waitFor(label, check) {
  for (let i = 0; i < 90; i += 1) {
    try {
      if (await check()) return;
    } catch {
      // Not up yet.
    }
    await sleep(500);
  }
  throw new Error(`${label} did not start. See: docker logs ${container(label)}`);
}

async function withDb(user, run) {
  const client = new pg.Client({ host: '127.0.0.1', port: ports.db, user, password: secrets().dbPassword, database: 'postgres' });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

const answers = async (url) => (await fetch(url)).status < 500;

function down() {
  spawnSync('docker', ['rm', '-f', '-v', ...Object.keys(images).map(container)], { stdio: 'ignore' });
  spawnSync('docker', ['network', 'rm', network], { stdio: 'ignore' });
}

async function up() {
  down();
  const { jwtSecret, dbPassword } = secrets();
  docker('network', 'create', network);
  const run = (name, port, inner, env = {}) =>
    docker(
      'run', '-d', '--name', container(name), '--network', network, '-p', `127.0.0.1:${port}:${inner}`,
      ...Object.entries(env).flatMap(([key, value]) => ['-e', `${key}=${value}`]),
      images[name],
    );

  run('mail', ports.mail, 8025);
  run('db', ports.db, 5432, { POSTGRES_PASSWORD: dbPassword });
  // The image restarts Postgres once while it initialises, so ask for two good answers in a row.
  await waitFor('db', async () => {
    await withDb('supabase_admin', (db) => db.query('select 1'));
    await sleep(1500);
    await withDb('supabase_admin', (db) => db.query('select 1'));
    return true;
  });
  await withDb('supabase_admin', async (db) => {
    for (const role of ['supabase_auth_admin', 'authenticator']) {
      await db.query(`alter role ${role} with login password '${dbPassword}'`);
    }
  });

  const database = (user) => `postgres://${user}:${dbPassword}@${container('db')}:5432/postgres`;
  run('auth', ports.auth, 9999, {
    GOTRUE_API_HOST: '0.0.0.0',
    GOTRUE_API_PORT: 9999,
    API_EXTERNAL_URL: `http://127.0.0.1:${ports.gateway}/auth/v1`,
    GOTRUE_DB_DRIVER: 'postgres',
    GOTRUE_DB_DATABASE_URL: database('supabase_auth_admin'),
    GOTRUE_SITE_URL: 'strikecode://',
    GOTRUE_JWT_SECRET: jwtSecret,
    GOTRUE_JWT_EXP: 3600,
    GOTRUE_JWT_AUD: 'authenticated',
    GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated',
    GOTRUE_JWT_ADMIN_ROLES: 'service_role',
    GOTRUE_EXTERNAL_EMAIL_ENABLED: true,
    GOTRUE_MAILER_AUTOCONFIRM: false,
    GOTRUE_MAILER_OTP_LENGTH: 6,
    GOTRUE_PASSWORD_MIN_LENGTH: 10,
    GOTRUE_SMTP_HOST: container('mail'),
    GOTRUE_SMTP_PORT: 1025,
    GOTRUE_SMTP_ADMIN_EMAIL: 'no-reply@example.com',
    GOTRUE_SMTP_MAX_FREQUENCY: '1s',
    GOTRUE_RATE_LIMIT_EMAIL_SENT: 1000,
  });
  await waitFor('auth', () => answers(`http://127.0.0.1:${ports.auth}/health`));
  await migrate();
  run('rest', ports.rest, 3000, {
    PGRST_DB_URI: database('authenticator'),
    PGRST_DB_SCHEMAS: 'public',
    PGRST_DB_ANON_ROLE: 'anon',
    PGRST_JWT_SECRET: jwtSecret,
    PGRST_DB_MAX_ROWS: 1000,
  });
  await waitFor('rest', () => answers(`http://127.0.0.1:${ports.rest}/`));
  console.log(`Local backend is ready. Mail inbox: http://127.0.0.1:${ports.mail}`);
}

// Runs as "postgres", the same non-superuser role that applies migrations on a hosted project.
async function migrate() {
  const folder = join(root, 'supabase/migrations');
  const files = readdirSync(folder).filter((name) => name.endsWith('.sql')).sort().map((name) => join(folder, name));
  await withDb('postgres', async (db) => {
    for (const file of [...files, join(root, 'supabase/seed.sql')]) {
      try {
        await db.query(`begin;\n${readFileSync(file, 'utf8')}\n;commit;`);
      } catch (error) {
        throw new Error(`${file}: ${error.message} (position ${error.position ?? '?'}) ${error.where ?? ''}`);
      }
    }
  });
  console.log(`Applied ${files.length} migrations and the sample seed.`);
}

async function serve() {
  const { anonKey, serviceRoleKey } = secrets();
  process.env.SUPABASE_URL = `http://127.0.0.1:${ports.gateway}`;
  process.env.SUPABASE_ANON_KEY = anonKey;
  process.env.SUPABASE_SERVICE_ROLE_KEY = serviceRoleKey;
  const { handlePlayback } = await import('../supabase/functions/lesson-playback/handler.ts');

  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, range',
    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,HEAD,OPTIONS',
    'access-control-expose-headers': 'content-range, x-supabase-api-version',
  };
  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([key]) => !['host', 'connection', 'content-length', 'accept-encoding'].includes(key)));
    // The hosted gateway turns the public key into the anon role when nobody is signed in.
    if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`;
    try {
      let response;
      if (req.url.startsWith('/functions/v1/lesson-playback')) {
        response = await handlePlayback(new Request(`http://localhost${req.url}`, { method: req.method, headers, body }), process.env);
      } else {
        const target = req.url.startsWith('/auth/v1/')
          ? `http://127.0.0.1:${ports.auth}${req.url.slice('/auth/v1'.length)}`
          : req.url.startsWith('/rest/v1/')
            ? `http://127.0.0.1:${ports.rest}${req.url.slice('/rest/v1'.length)}`
            : null;
        if (!target) return res.writeHead(404, cors).end();
        response = await fetch(target, { method: req.method, headers, body });
      }
      const out = Object.fromEntries([...response.headers].filter(([key]) => !['content-encoding', 'transfer-encoding', 'content-length', 'connection'].includes(key) && !key.startsWith('access-control')));
      res.writeHead(response.status, { ...out, ...cors }).end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      console.error(error);
      res.writeHead(502, cors).end();
    }
  });
  server.listen(ports.gateway, '127.0.0.1', () => {
    console.log(`Gateway on http://127.0.0.1:${ports.gateway}\nEXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:${ports.gateway}\nEXPO_PUBLIC_SUPABASE_ANON_KEY=${anonKey}`);
  });
}

const commands = { up, down, serve, reset: up };
const command = commands[process.argv[2]];
if (!command) {
  console.error('Usage: node scripts/local-backend.mjs up|down|reset|serve');
  process.exit(1);
}
await command();
