# RepoRoast Answers

## 1. How to run

Install Node.js 22 or newer. From the repository root, run:

```bash
npm start -- https://github.com/owner/repo
```

No separate install step is required because this project has no runtime dependencies. If GitHub rate-limits you with a 403, set `GITHUB_TOKEN` and rerun the same command.

## 2. Stack choice

I chose Node.js with native ESM, the built-in `fetch`, and the built-in `node:test` runner because the task is a CLI that mostly does HTTP and text output. That keeps the submission lightweight, portable, and easy to run on a fresh machine.

A worse choice would have been a full MERN-style app or a browser UI. That would add database, frontend, and deployment overhead without improving the core job, which is to fetch GitHub data, score it, and print a report.

## 3. One real edge case

The CLI handles GitHub 403 responses in [src/cli.js](src/cli.js#L39-L60). If the unauthenticated rate limit is hit, it prompts for an optional token and retries instead of immediately failing. Without that handling, the tool would just stop on the first rate-limit response and never complete the analysis.

## 4. AI usage

- `create_new_workspace`: I asked for a Node.js CLI that analyzes a GitHub repo's maintainer responsiveness. It produced the initial project scaffold and source layout.
- `apply_patch`: I asked to refine the scaffold into the final implementation and later to tighten the README and progress-line behavior. I changed one generated test expectation from `D` to `F` because the scoring bands made that the correct outcome for very slow repos.
- `run_in_terminal`: I asked to validate the project with `npm test`. It surfaced a bad test script path, which I then corrected.
- `read_file` and line-number inspection: I used them to locate exact source lines for documentation and validation.
- `git init` and commit creation: I used the terminal to create a progress commit history after the scaffold was in place.

## 5. Honest gap

The weakest part of this submission is that it still relies on mocked tests rather than a live GitHub integration test. With one more day, I would add recorded HTTP tests or a small integration suite that exercises pagination and 403 handling against realistic API responses.