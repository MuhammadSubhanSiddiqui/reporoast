import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeRepository,
  gradeFromScore,
  parseRepositoryInput,
  roastFromScore,
  scoreResponsiveness,
} from '../src/github.js';

test('parses HTTPS and SSH GitHub repository inputs', () => {
  assert.deepEqual(parseRepositoryInput('https://github.com/octo/hello-world'), {
    owner: 'octo',
    name: 'hello-world',
  });

  assert.deepEqual(parseRepositoryInput('git@github.com:octo/hello-world.git'), {
    owner: 'octo',
    name: 'hello-world',
  });
});

test('rejects malformed repository input', () => {
  assert.throws(() => parseRepositoryInput('not a repo'), /Expected a GitHub repository URL/);
});

test('scores faster repositories more highly', () => {
  const fastScore = scoreResponsiveness(12, 18);
  const slowScore = scoreResponsiveness(400, 700);

  assert.equal(gradeFromScore(fastScore), 'A+');
  assert.equal(gradeFromScore(slowScore), 'F');
  assert.match(roastFromScore(slowScore), /sleepy help desk|haunted house/i);
});

test('paginates and summarizes merged PRs and issues', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    const parsed = new URL(url);
    calls.push(parsed.pathname + parsed.search);

    if (parsed.pathname === '/repos/octo/hello-world') {
      return jsonResponse({ full_name: 'octo/hello-world' });
    }

    if (parsed.pathname === '/repos/octo/hello-world/pulls') {
      const page = Number(parsed.searchParams.get('page'));
      if (page === 1) {
        return jsonResponse([
          { created_at: '2026-01-01T00:00:00Z', merged_at: '2026-01-02T00:00:00Z' },
          { created_at: '2026-01-01T00:00:00Z', merged_at: null },
        ]);
      }
      if (page === 2) {
        return jsonResponse([
          { created_at: '2026-01-03T00:00:00Z', merged_at: '2026-01-04T12:00:00Z' },
        ]);
      }
      return jsonResponse([]);
    }

    if (parsed.pathname === '/repos/octo/hello-world/issues') {
      const page = Number(parsed.searchParams.get('page'));
      if (page === 1) {
        return jsonResponse([
          { created_at: '2026-01-01T00:00:00Z', closed_at: '2026-01-03T00:00:00Z' },
          { pull_request: {}, created_at: '2026-01-01T00:00:00Z', closed_at: '2026-01-03T00:00:00Z' },
        ]);
      }
      return jsonResponse([]);
    }

    throw new Error(`Unexpected fetch path: ${parsed.pathname}`);
  };

  const progress = [];
  const report = await analyzeRepository('https://github.com/octo/hello-world', {
    fetchImpl,
    onProgress: (event) => progress.push(event.message),
  });

  assert.equal(report.repository.full_name, 'octo/hello-world');
  assert.equal(report.mergedPullRequests.length, 2);
  assert.equal(report.closedIssues.length, 1);
  assert.equal(report.prStats.count, 2);
  assert.equal(report.issueStats.count, 1);
  assert.ok(report.prStats.averageHours > 24);
  assert.ok(progress.some((message) => /Fetching merged pull requests page 1/.test(message)));
  assert.ok(calls.some((path) => path.includes('page=2')));
});

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
