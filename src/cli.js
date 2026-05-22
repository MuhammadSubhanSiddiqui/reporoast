#!/usr/bin/env node
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { analyzeRepository, GitHubAuthError, RepositoryInputError, RepositoryNotFoundError } from './github.js';

async function main() {
  const repositoryInput = process.argv[2] ?? (await promptForRepository());
  if (!repositoryInput) {
    printUsageAndExit();
  }

  const token = process.env.GITHUB_TOKEN ?? '';
  try {
    const report = await analyzeRepository(repositoryInput, {
      token,
      onProgress: renderProgress,
    });
    clearProgressLine();
    printReport(report);
  } catch (error) {
    clearProgressLine();
    await handleError(error, repositoryInput);
  }
}

async function handleError(error, repositoryInput) {
  if (error instanceof RepositoryInputError) {
    console.error(`Invalid repository input: ${error.message}`);
    printUsageAndExit(1);
    return;
  }

  if (error instanceof RepositoryNotFoundError) {
    console.error(`Repository not found: ${repositoryInput}`);
    process.exitCode = 1;
    return;
  }

  if (error instanceof GitHubAuthError || error?.status === 403) {
    const token = await promptForToken();
    if (!token) {
      console.error('GitHub API returned 403. Re-run with a personal access token in GITHUB_TOKEN or paste one when prompted.');
      process.exitCode = 1;
      return;
    }

    try {
      const report = await analyzeRepository(repositoryInput, {
        token,
        onProgress: renderProgress,
      });
      clearProgressLine();
      printReport(report);
      return;
    } catch (retryError) {
      clearProgressLine();
      console.error(formatError(retryError));
      process.exitCode = 1;
      return;
    }
  }

  console.error(formatError(error));
  process.exitCode = 1;
}

async function promptForRepository() {
  const rl = readline.createInterface({ input, output });
  try {
    return await rl.question('GitHub repository URL: ');
  } finally {
    rl.close();
  }
}

async function promptForToken() {
  const rl = readline.createInterface({ input, output });
  try {
    return await rl.question('Optional GitHub personal access token (press Enter to skip): ');
  } finally {
    rl.close();
  }
}

function renderProgress(progress) {
  const parts = [progress.message];
  if (typeof progress.collected === 'number' && typeof progress.target === 'number') {
    parts.push(`${progress.collected}/${progress.target}`);
  }

  if (process.stdout.isTTY) {
    process.stdout.write(`\r${parts.join(' | ')}`.padEnd(120));
    return;
  }

  console.log(parts.join(' | '));
}

function clearProgressLine() {
  if (process.stdout.isTTY) {
    process.stdout.write('\r' + ' '.repeat(120) + '\r');
  }
}

function printReport(report) {
  const repoName = report.repository.full_name ?? `${report.repository.owner?.login ?? 'unknown'}/${report.repository.name ?? 'unknown'}`;
  console.log(`RepoRoast report for ${repoName}`);
  console.log(`Grade: ${report.grade} (${report.overallScore}/100)`);
  console.log(report.roast);
  console.log('');
  console.log(`Merged PRs analyzed: ${report.prStats.count}`);
  console.log(`Average merge time: ${formatDuration(report.prStats.averageHours)}`);
  console.log(`Closed issues analyzed: ${report.issueStats.count}`);
  console.log(`Average close time: ${formatDuration(report.issueStats.averageHours)}`);
}

function formatDuration(hours) {
  if (!Number.isFinite(hours)) {
    return 'n/a';
  }

  if (hours < 24) {
    return `${hours.toFixed(1)} hours`;
  }

  return `${(hours / 24).toFixed(1)} days`;
}

function formatError(error) {
  if (error?.message) {
    return error.message;
  }
  return 'An unexpected error occurred.';
}

function printUsageAndExit(exitCode = 0) {
  console.log('Usage: repo-roast <github-repository-url>');
  process.exit(exitCode);
}

await main();
