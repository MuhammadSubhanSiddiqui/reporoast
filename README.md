# RepoRoast

RepoRoast grades a GitHub repository's maintainer responsiveness by analyzing merged pull requests and closed issues.

## Features

- Calculates responsiveness score based on average response times for PRs and issues
- Assigns letter grades (A+ to F) with descriptive roast messages
- Handles GitHub API authentication via personal access token
- Provides real-time progress feedback during analysis
- Works with full repository URLs, shorthand (`owner/repo`), and SSH formats

## Prerequisites

- Node.js 22 or newer
- GitHub account (for token generation if hitting rate limits)

## Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/GitRoast.git
   cd GitRoast
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

## Usage

### Quick Start

Analyze a repository:
```bash
npm start -- https://github.com/owner/repo
```

### With GitHub Token (Recommended for heavy usage)

Set your token as an environment variable:
```bash
export GITHUB_TOKEN=your_token_here
npm start -- https://github.com/owner/repo
```

Or provide it when prompted:
```bash
npm start -- https://github.com/owner/repo
# When prompted: Optional GitHub personal access token (press Enter to skip): your_token_here
```

### Command Line Interface

```
Usage: repo-roast <github-repository-url>

Examples:
  repo-roast https://github.com/facebook/react
  repo-roast facebook/react
  repo-roast git@github.com:facebook/react.git
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `GITHUB_TOKEN` | GitHub personal access token for API authentication | Empty string (unauthenticated requests) |

## How It Works

1. Fetches up to 100 merged pull requests and 100 closed issues from the repository
2. Calculates average response time for each (time between creation and merge/close)
3. Converts average hours to a responsiveness score (0-100) using tiered thresholds
4. Combines PR (60%) and issue (40%) scores for overall score
5. Maps score to letter grade and generates a descriptive roast message

## Running Tests

```bash
npm test
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

Please ensure your code follows the existing style and includes appropriate tests.

## License

This project is licensed under the MIT License - see the LICENSE file for details.