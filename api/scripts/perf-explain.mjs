import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API_ROOT = path.resolve(__dirname, '..');
const SLA_MS = Number(process.env.PERF_SLA_MS ?? 8_000);
const ITERATIONS = Number(process.env.PERF_ITERATIONS ?? 20);
const EXTERNAL_URL = (process.env.API_URL ?? '').trim().replace(/\/+$/, '');
const BENCH_PORT = Number(process.env.PERF_PORT ?? 3917);

const EXPLAIN_CASES = [
  {
    name: 'apspdcl_te',
    body: {
      language: 'te',
      fields: {
        department: 'APSPDCL',
        category: 'financial_utility',
        notice_type: 'bill_overdue_disconnection',
        required_documents: ['aadhaar', 'electricity_bill'],
      },
    },
  },
  {
    name: 'health_hi',
    body: {
      language: 'hi',
      fields: {
        department: 'Health department',
        category: 'health_insurance',
        notice_type: 'insurance_renewal',
        required_documents: ['health_card'],
      },
    },
  },
  {
    name: 'community_en',
    body: {
      language: 'en',
      fields: {
        department: 'Revenue department',
        category: 'community_service',
        notice_type: 'income_certificate',
        required_documents: ['ration_card', 'aadhaar'],
      },
    },
  },
  {
    name: 'no_answer_te',
    body: {
      language: 'te',
      fields: {
        urls: [],
        required_documents: [],
      },
    },
  },
];

const PIPELINE_NOTICE = Buffer.from(
  'APSPDCL Electricity Bill Overdue\nAmount: Rs. 1,850\nDue date: 30/11/2026\nhttps://apspdcl.in/pay',
).toString('base64');

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, value) => acc + value, 0);
  const round = (n) => Math.round(n * 100) / 100;
  return {
    count: sorted.length,
    minMs: round(sorted[0] ?? 0),
    avgMs: round(sum / (sorted.length || 1)),
    p50Ms: round(percentile(sorted, 50)),
    p95Ms: round(percentile(sorted, 95)),
    maxMs: round(sorted[sorted.length - 1] ?? 0),
  };
}

async function waitForHealth(baseUrl, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return;
    } catch {
      // retry until deadline
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`API did not become healthy at ${baseUrl}/health within ${timeoutMs}ms`);
}

async function postJson(baseUrl, endpoint, body) {
  const start = performance.now();
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  const elapsedMs = performance.now() - start;
  if (!res.ok) {
    throw new Error(`${endpoint} returned HTTP ${res.status}: ${JSON.stringify(data)}`);
  }
  return { data, elapsedMs };
}

function startLocalServer() {
  const entry = path.join(API_ROOT, 'dist', 'main.js');
  if (!existsSync(entry)) {
    throw new Error('api/dist/main.js not found. Run `npm run build` in api/ first.');
  }
  const child = spawn(process.execPath, [entry], {
    cwd: API_ROOT,
    env: {
      ...process.env,
      PORT: String(BENCH_PORT),
      HOST: '127.0.0.1',
      RATE_LIMIT_MAX: '1000',
      RATE_LIMIT_EXTRACT_MAX: '1000',
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });
  return {
    child,
    baseUrl: `http://127.0.0.1:${BENCH_PORT}`,
    getStderr: () => stderr,
  };
}

async function main() {
  let server = null;
  let baseUrl = EXTERNAL_URL;

  try {
    if (!baseUrl) {
      server = startLocalServer();
      baseUrl = server.baseUrl;
    }
    await waitForHealth(baseUrl);
    await postJson(baseUrl, '/explain', EXPLAIN_CASES[0].body);

    const explainTimes = [];
    for (let i = 0; i < ITERATIONS; i += 1) {
      const sample = EXPLAIN_CASES[i % EXPLAIN_CASES.length];
      const { elapsedMs } = await postJson(baseUrl, '/explain', sample.body);
      explainTimes.push(elapsedMs);
    }

    const pipelineTimes = [];
    const pipelineRuns = Math.min(ITERATIONS, 10);
    for (let i = 0; i < pipelineRuns; i += 1) {
      const totalStart = performance.now();
      const { data: extracted } = await postJson(baseUrl, '/extract', {
        fileName: 'notice.txt',
        mimeType: 'text/plain',
        dataBase64: PIPELINE_NOTICE,
      });
      await postJson(baseUrl, '/scam/check', { fields: extracted.fields });
      await postJson(baseUrl, '/explain', {
        language: 'te',
        fields: {
          ...extracted.fields,
          category: 'financial_utility',
          notice_type: 'bill_overdue_disconnection',
        },
      });
      pipelineTimes.push(performance.now() - totalStart);
    }

    const explainStats = summarize(explainTimes);
    const pipelineStats = summarize(pipelineTimes);
    const passExplain = explainStats.maxMs < SLA_MS && explainStats.p95Ms < SLA_MS;
    const passPipeline = pipelineStats.maxMs < SLA_MS && pipelineStats.p95Ms < SLA_MS;

    console.log(`\nExplain perf @ ${baseUrl} (SLA < ${SLA_MS} ms)`);
    console.table([
      { flow: 'POST /explain', ...explainStats, pass: passExplain },
      { flow: 'extract + scam + explain', ...pipelineStats, pass: passPipeline },
    ]);

    if (!passExplain || !passPipeline) {
      console.error(`FAIL: exceeded ${SLA_MS} ms SLA.`);
      process.exitCode = 1;
    }
  } finally {
    if (server) {
      server.child.kill('SIGTERM');
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
