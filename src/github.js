const GITHUB_API_BASE = 'https://api.github.com';

export function parseRepositoryInput(rawInput) {
  if (typeof rawInput !== 'string') {
    throw new RepositoryInputError('Repository URL must be a string.');
  }

  const input = rawInput.trim();
  if (!input) {
    throw new RepositoryInputError('Repository URL is required.');
  }

  const normalized = input.replace(/\.git$/i, '');
  const httpsMatch = normalized.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)$/i);
  if (httpsMatch) {
    return buildRepoInfo(httpsMatch[1], httpsMatch[2]);
  }

  const sshMatch = normalized.match(/^git@github\.com:([^/]+)\/([^/]+)$/i);
  if (sshMatch) {
    return buildRepoInfo(sshMatch[1], sshMatch[2]);
  }

  const shorthandMatch = normalized.match(/^github\.com\/([^/]+)\/([^/]+)$/i) || normalized.match(/^([^/]+)\/([^/]+)$/);
  if (shorthandMatch) {
    return buildRepoInfo(shorthandMatch[1], shorthandMatch[2]);
  }

  throw new RepositoryInputError('Expected a GitHub repository URL such as https://github.com/owner/repo.');
}

export async function analyzeRepository(rawInput, options = {}) {
  const repo = parseRepositoryInput(rawInput);
  const fetchImpl = options.fetchImpl ?? fetch;
  const token = options.token ?? '';
  const onProgress = options.onProgress ?? (() => {});

  onProgress({ phase: 'validate', message: `Checking ${repo.owner}/${repo.name}...` });
  const repository = await githubRequest({
    fetchImpl,
    token,
    path: `/repos/${repo.owner}/${repo.name}`,
  });

  const mergedPullRequests = await fetchMergedPullRequests(repo, {
    fetchImpl,
    token,
    onProgress,
    desiredCount: 100,
  });

  const closedIssues = await fetchClosedIssues(repo, {
    fetchImpl,
    token,
    onProgress,
    desiredCount: 100,
  });

  const prDurations = mergedPullRequests
    .map((pullRequest) => durationHours(pullRequest.created_at, pullRequest.merged_at))
    .filter(isFiniteNumber);
  const issueDurations = closedIssues
    .map((issue) => durationHours(issue.created_at, issue.closed_at))
    .filter(isFiniteNumber);

  const prStats = summarizeDurations(prDurations);
  const issueStats = summarizeDurations(issueDurations);
  const overallScore = scoreResponsiveness(prStats.averageHours, issueStats.averageHours);

  return {
    repository,
    mergedPullRequests,
    closedIssues,
    prStats,
    issueStats,
    overallScore,
    grade: gradeFromScore(overallScore),
    roast: roastFromScore(overallScore),
  };
}

async function fetchMergedPullRequests(repo, options) {
  return fetchPaginatedCollection({
    fetchImpl: options.fetchImpl,
    token: options.token,
    onProgress: options.onProgress,
    desiredCount: options.desiredCount,
    collectionLabel: 'merged pull requests',
    path: `/repos/${repo.owner}/${repo.name}/pulls`,
    params: {
      state: 'closed',
      sort: 'updated',
      direction: 'desc',
      per_page: '100',
    },
    filterItem: (item) => item.merged_at,
  });
}

async function fetchClosedIssues(repo, options) {
  return fetchPaginatedCollection({
    fetchImpl: options.fetchImpl,
    token: options.token,
    onProgress: options.onProgress,
    desiredCount: options.desiredCount,
    collectionLabel: 'closed issues',
    path: `/repos/${repo.owner}/${repo.name}/issues`,
    params: {
      state: 'closed',
      sort: 'updated',
      direction: 'desc',
      per_page: '100',
    },
    filterItem: (item) => !item.pull_request,
  });
}

async function fetchPaginatedCollection({
  fetchImpl,
  token,
  onProgress,
  desiredCount,
  collectionLabel,
  path,
  params,
  filterItem,
}) {
  const items = [];
  let page = 1;

  while (items.length < desiredCount) {
    const url = new URL(`${GITHUB_API_BASE}${path}`);
    Object.entries({ ...params, page: String(page) }).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });

    onProgress({
      phase: collectionLabel,
      message: `Fetching ${collectionLabel} page ${page}...`,
      collected: items.length,
      target: desiredCount,
    });

    const response = await githubFetch(url, { fetchImpl, token });
    const pageItems = await response.json();
    if (!Array.isArray(pageItems)) {
      throw new GitHubApiError('GitHub returned an unexpected payload.', response.status);
    }

    const filteredItems = pageItems.filter(filterItem);
    items.push(...filteredItems);

    onProgress({
      phase: collectionLabel,
      message: `Collected ${Math.min(items.length, desiredCount)} ${collectionLabel}.`,
      collected: Math.min(items.length, desiredCount),
      target: desiredCount,
    });

    if (pageItems.length === 0) {
      break;
    }

    page += 1;
  }

  return items.slice(0, desiredCount);
}

async function githubRequest({ fetchImpl, token, path }) {
  const url = new URL(`${GITHUB_API_BASE}${path}`);
  const response = await githubFetch(url, { fetchImpl, token });
  return response.json();
}

async function githubFetch(url, { fetchImpl, token }) {
  const response = await fetchImpl(url, {
    headers: buildHeaders(token),
  });

  if (response.ok) {
    return response;
  }

  const errorBody = await safeJson(response);
  const message = typeof errorBody?.message === 'string' ? errorBody.message : `GitHub API request failed with status ${response.status}.`;

  if (response.status === 404) {
    throw new RepositoryNotFoundError(message);
  }

  if (response.status === 403) {
    throw new GitHubAuthError(message, response.status);
  }

  throw new GitHubApiError(message, response.status);
}

function buildHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'RepoRoast',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

async function safeJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function buildRepoInfo(owner, name) {
  const cleanOwner = sanitizeSegment(owner, 'owner');
  const cleanName = sanitizeSegment(name, 'repository name');
  return { owner: cleanOwner, name: cleanName };
}

function sanitizeSegment(value, label) {
  const trimmed = String(value).trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new RepositoryInputError(`Repository ${label} is missing.`);
  }
  return trimmed.replace(/\.git$/i, '');
}

function durationHours(start, end) {
  const startTime = Date.parse(start);
  const endTime = Date.parse(end);
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime < startTime) {
    return Number.NaN;
  }

  return (endTime - startTime) / (1000 * 60 * 60);
}

function summarizeDurations(durations) {
  if (durations.length === 0) {
    return {
      count: 0,
      averageHours: Number.NaN,
      averageDays: Number.NaN,
    };
  }

  const totalHours = durations.reduce((sum, value) => sum + value, 0);
  const averageHours = totalHours / durations.length;
  return {
    count: durations.length,
    averageHours,
    averageDays: averageHours / 24,
  };
}

function scoreResponsiveness(prAverageHours, issueAverageHours) {
  const prScore = scoreAverageHours(prAverageHours);
  const issueScore = scoreAverageHours(issueAverageHours);

  if (Number.isNaN(prScore) && Number.isNaN(issueScore)) {
    return 0;
  }

  if (Number.isNaN(prScore)) {
    return issueScore;
  }

  if (Number.isNaN(issueScore)) {
    return prScore;
  }

  return Math.round(prScore * 0.6 + issueScore * 0.4);
}

function scoreAverageHours(averageHours) {
  if (!Number.isFinite(averageHours)) {
    return Number.NaN;
  }

  if (averageHours <= 24) {
    return 98;
  }
  if (averageHours <= 72) {
    return 90;
  }
  if (averageHours <= 168) {
    return 78;
  }
  if (averageHours <= 336) {
    return 62;
  }
  if (averageHours <= 720) {
    return 40;
  }
  return 18;
}

function gradeFromScore(score) {
  if (score >= 95) return 'A+';
  if (score >= 90) return 'A';
  if (score >= 85) return 'A-';
  if (score >= 80) return 'B+';
  if (score >= 75) return 'B';
  if (score >= 70) return 'B-';
  if (score >= 65) return 'C+';
  if (score >= 60) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}

function roastFromScore(score) {
  if (score >= 90) return 'The maintainers are fast, disciplined, and suspiciously competent.';
  if (score >= 75) return 'Solid response times. Not dazzling, but nobody is rotting in issue limbo.';
  if (score >= 60) return 'Functional, but every response feels like it had to clear calendar availability first.';
  if (score >= 40) return 'The repo responds the way a sleepy help desk does on a Friday afternoon.';
  return 'This maintenance queue is a haunted house with a GitHub badge.';
}

function isFiniteNumber(value) {
  return Number.isFinite(value);
}

export class RepositoryInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RepositoryInputError';
    this.code = 'REPOSITORY_INPUT_ERROR';
  }
}

export class RepositoryNotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RepositoryNotFoundError';
    this.code = 'REPOSITORY_NOT_FOUND';
  }
}

export class GitHubApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.code = 'GITHUB_API_ERROR';
  }
}

export class GitHubAuthError extends GitHubApiError {
  constructor(message, status = 403) {
    super(message, status);
    this.name = 'GitHubAuthError';
    this.code = 'GITHUB_AUTH_ERROR';
  }
}

export {
  scoreResponsiveness,
  gradeFromScore,
  roastFromScore,
  summarizeDurations,
  durationHours,
};
