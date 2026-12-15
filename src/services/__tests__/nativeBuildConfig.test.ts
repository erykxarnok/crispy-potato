/**
 * Native build configuration guards.
 *
 * Expo SDK 58 links many modules from prebuilt AARs in their `local-maven-repo`. A prebuilt AAR does
 * not contain patch-package edits to the module's Kotlin source, so a patched module must be built
 * from source (`expo.autolinking.android.buildFromSource` in package.json). These tests mirror the
 * decision Expo's Gradle settings plugin makes (SettingsManager.configurePublication) using the real
 * autolinking output, and fail if a patched module would be taken prebuilt.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(__dirname, '../../..');

type Publication = { repository: string };
type GradleProject = {
  name: string;
  sourceDir: string;
  publication?: Publication;
  shouldUsePublicationScriptPath?: string;
};
type AutolinkingModule = { packageName: string; packageVersion: string; projects?: GradleProject[] };
type AutolinkingResult = { modules: AutolinkingModule[]; configuration?: { buildFromSource?: string[] } };

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(join(ROOT, path), 'utf8')) as T;
}

/** `expo-notifications+58.1.11.patch` → name and version (scoped names use `+` for `/`). */
function patchedPackages() {
  return readdirSync(join(ROOT, 'patches'))
    .filter((file) => file.endsWith('.patch'))
    .map((file) => {
      const parts = file.replace(/\.patch$/, '').split('+');
      const version = parts.pop() as string;
      return { file, name: parts.join('/'), version };
    });
}

let autolinking: AutolinkingResult;

beforeAll(() => {
  const bin = join(ROOT, 'node_modules/expo-modules-autolinking/bin/expo-modules-autolinking.js');
  const out = execFileSync(process.execPath, [bin, 'resolve', '--platform', 'android', '--json'], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  autolinking = JSON.parse(out) as AutolinkingResult;
}, 60_000);

describe('patched native modules', () => {
  it('has at least the expo-notifications patch', () => {
    expect(patchedPackages().map((p) => p.name)).toContain('expo-notifications');
  });

  it('patches match the installed versions', () => {
    for (const patch of patchedPackages()) {
      const installed = readJson<{ version: string }>(`node_modules/${patch.name}/package.json`).version;
      expect(`${patch.name}@${installed}`).toBe(`${patch.name}@${patch.version}`);
    }
  });

  it('are built from source on Android, never taken from a prebuilt AAR', () => {
    const forced = (autolinking.configuration?.buildFromSource ?? []).map((pattern) => new RegExp(`^(?:${pattern})$`));
    const patched = new Set(patchedPackages().map((p) => p.name));

    const prebuilt = autolinking.modules
      .filter((module) => patched.has(module.packageName))
      .flatMap((module) => module.projects ?? [])
      .filter((project) => {
        if (!project.publication) return false;
        const repository = project.publication.repository;
        const hasRepository = repository === 'mavenLocal' || existsSync(join(project.sourceDir, '..', repository));
        const forceSource = forced.some((re) => re.test(project.name));
        // A shouldUsePublication script can still pick the AAR, so only buildFromSource counts here.
        return hasRepository && !forceSource;
      })
      .map((project) => project.name);

    expect(prebuilt).toEqual([]);
  });

  it('the expo-notifications patch is applied and uses the key the app sends', () => {
    const kotlin = readFileSync(
      join(
        ROOT,
        'node_modules/expo-notifications/android/src/main/java/expo/modules/notifications/service/delegates/ExpoSchedulingDelegate.kt',
      ),
      'utf8',
    );
    expect(kotlin).toContain('const val INEXACT_ALARM_DATA_KEY = "inexactAlarm"');
    expect(kotlin).toContain('optBoolean(INEXACT_ALARM_DATA_KEY, false)');

    const notifications = readFileSync(join(ROOT, 'src/services/notifications.ts'), 'utf8');
    expect(notifications).toContain('inexactAlarm: true');
  });
});

describe('Android permissions in app.json', () => {
  const android = readJson<{
    expo: { android: { permissions?: string[]; blockedPermissions?: string[] } };
  }>('app.json').expo.android;

  it('declares SCHEDULE_EXACT_ALARM and never USE_EXACT_ALARM', () => {
    expect(android.permissions).toContain('android.permission.SCHEDULE_EXACT_ALARM');
    expect(android.permissions).not.toContain('android.permission.USE_EXACT_ALARM');
    expect(android.blockedPermissions).toContain('android.permission.USE_EXACT_ALARM');
  });

  it('removes the template’s SYSTEM_ALERT_WINDOW (doFirst never draws over other apps)', () => {
    expect(android.permissions).not.toContain('android.permission.SYSTEM_ALERT_WINDOW');
    expect(android.blockedPermissions).toContain('android.permission.SYSTEM_ALERT_WINDOW');
  });
});
