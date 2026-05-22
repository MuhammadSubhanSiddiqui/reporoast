# RepoRoast

RepoRoast grades a GitHub repository's maintainer responsiveness.

## Run

1. Install Node.js 22 or newer.
2. From the repository root, run `npm start -- https://github.com/owner/repo`.

If GitHub returns a 403 because of rate limits, set `GITHUB_TOKEN` and run the same command again.
