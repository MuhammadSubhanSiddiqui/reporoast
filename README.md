# RepoRoast

RepoRoast is a small Node.js CLI that grades a GitHub repository's maintainer responsiveness. It fetches recent closed pull requests and closed issues, computes average merge and close times, and prints a blunt letter grade with a short roast.

## Usage

```bash
npm install
npm start -- https://github.com/owner/repo
```

If GitHub returns a 403 due to rate limiting, rerun with a personal access token in `GITHUB_TOKEN` or paste one when prompted.

## What it checks

- Validates GitHub repository URLs, including HTTPS, SSH, and shorthand forms.
- Paginates GitHub API results and shows progressive loading output while it works.
- Handles 404 repositories and malformed input cleanly.
- Calculates average merge time for merged pull requests and average close time for closed issues.

## Test

```bash
npm test
```
