import * as Application from 'expo-application';

/** "1.0.0 (3.1)": the store version and the build number; null where the app has neither (web, tests). */
export function appVersion(): string | null {
  const version = Application.nativeApplicationVersion;
  const build = Application.nativeBuildVersion;
  if (!version) return null;
  return build ? `${version} (${build})` : version;
}
