import * as Network from 'expo-network';

const PORT = 3000;
const PER_HOST_TIMEOUT_MS = 600;
const BATCH_SIZE = 32;

/** All private /24 hosts around the phone's own IP, e.g. 192.168.1.1..254. */
function hostCandidates(localIp: string): string[] {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/.exec(localIp.trim());
  if (!match) return [];
  const prefix = `${match[1]}.${match[2]}.${match[3]}`;
  const hosts: string[] = [];
  for (let last = 1; last <= 254; last += 1) {
    hosts.push(`http://${prefix}.${last}:${PORT}`);
  }
  return hosts;
}

async function isSaaradhiServer(baseUrl: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PER_HOST_TIMEOUT_MS);
  try {
    const response = await fetch(`${baseUrl}/health`, { signal: controller.signal });
    if (!response.ok) return false;
    const body = (await response.json().catch(() => null)) as { service?: unknown } | null;
    return body?.service === 'saaradhi-api';
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Finds the laptop running the Saaradhi API on the same Wi-Fi by scanning the phone's subnet for
 * a machine answering /health on port 3000. Returns the base URL, or null when nothing is found.
 */
export async function discoverApiUrl(): Promise<string | null> {
  const localIp = await Network.getIpAddressAsync();
  const hosts = hostCandidates(localIp ?? '');
  if (hosts.length === 0) return null;

  for (let start = 0; start < hosts.length; start += BATCH_SIZE) {
    const batch = hosts.slice(start, start + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (baseUrl) => ((await isSaaradhiServer(baseUrl)) ? baseUrl : null)),
    );
    const found = results.find((baseUrl): baseUrl is string => baseUrl !== null);
    if (found) return found;
  }

  return null;
}
