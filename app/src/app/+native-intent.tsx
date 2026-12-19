/**
 * Normalizes incoming OAuth callback deep links (`exp://.../--/auth/callback?...`,
 * `saaradhi://auth/callback?...`, `saaradhi:///auth/callback?...`) into `/auth/callback?...`
 * before Expo Router matches routes, preventing Unmatched Route screens in both Expo Go and APKs.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const match = /auth\/callback([?#].*)?$/i.exec(path);
  if (match) {
    const suffix = match[1] ?? '';
    return `/auth/callback${suffix.startsWith('#') ? `?${suffix.slice(1)}` : suffix}`;
  }
  return path;
}
