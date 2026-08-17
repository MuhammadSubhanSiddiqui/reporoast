# Repository Roast Architecture

## System Overview
RepoRoast is a command-line interface (CLI) tool that analyzes GitHub repository maintainer responsiveness by examining merged pull requests and closed issues. It calculates a responsiveness score and assigns a letter grade based on average response times.

## Tech Stack
- **Runtime**: Node.js (v22+)
- **Language**: JavaScript (ES modules)
- **API**: GitHub REST API v3
- **Package Manager**: npm
- **Testing**: Node.js built-in test runner

## Core Design Patterns
1. **Modular Separation**: 
   - `cli.js`: Handles user interaction, input parsing, and orchestration
   - `github.js`: Encapsulates all GitHub API interactions and business logic

2. **Error Handling**: 
   - Custom error classes for specific failure modes (input, not found, auth, API)
   - Graceful degradation with token retry on 403 errors

3. **Progress Reporting**: 
   - Streaming progress updates during API pagination
   - TTY-aware output for clean terminal experience

4. **Functional Data Processing**: 
   - Pure functions for duration calculation, summarization, scoring, and grading
   - Immutable data transformations

## Directory Structure
```
.
├── src/
│   ├── cli.js          # Entry point and user interface
│   └── github.js       # GitHub API client and analysis logic
├── tests/
│   └── github.test.js  # Unit tests for github.js
├── package.json        # Project configuration and scripts
├── README.md           # User documentation
└── ARCHITECTURE.md     # This file
```

## Component Responsibilities

### cli.js
- Parses command-line arguments and environment variables
- Prompts for missing repository URL or GitHub token
- Orchestrates the analysis workflow
- Handles error cases and user feedback
- Renders progress indicators and final report

### github.js
- Parses and normalizes repository inputs (URLs, shorthand)
- Makes authenticated requests to GitHub API
- Fetches merged PRs and closed issues with pagination
- Calculates response time durations
- Computes responsiveness scores and assigns grades
- Generates descriptive roast messages based on scores

## Data Flow
```mermaid
graph TD
    A[Start] --> B{Repository Input}
    B -->|CLI Arg| C[Parse Input]
    B -->|Prompt| C
    C --> D{Valid Input?}
    D -->|No| E[Error: Invalid Input]
    D -->|Yes| F[Fetch Repository Info]
    F --> G{Repo Exists?}
    G -->|No| H[Error: Not Found]
    G -->|Yes| I[Fetch Merged PRs]
    I --> J[Fetch Closed Issues]
    J --> K[Calculate Durations]
    K --> L[Summarize Stats]
    L --> M[Compute Overall Score]
    M --> N[Assign Grade & Roast]
    N --> O[Print Report]
    O --> P[End]
    
    style F fill:#e3f2fd,stroke:#1565c0
    style I fill:#fff3e0,stroke:#ef6c00
    style J fill:#fff3e0,stroke:#ef6c00
```

## Key Design Decisions

### 1. API Pagination Strategy
- **Decision**: Fetch up to 100 items each for PRs and issues
- **Trade-off**: Balances API rate limits with statistical significance
- **Alternative**: Configurable limits via CLI flags (not implemented for simplicity)

### 2. Scoring Algorithm
- **Decision**: Weighted average (60% PRs, 40% issues) with tiered scoring
- **Trade-off**: Prioritizes PR responsiveness as more critical contributor metric
- **Alternative**: Equal weighting or configurable weights

### 3. Error Handling Approach
- **Decision**: Retry with user-provided token on 403 errors
- **Trade-off**: Improves usability for rate-limited scenarios
- **Alternative**: Immediate failure with instruction to set GITHUB_TOKEN

### 4. State Management
- **Decision**: Functional programming with minimal state
- **Trade-off**: Avoids complex state management for predictable data flow
- **State Location**: 
  - Transient: API response data in memory during processing
  - Persistent: None (stateless between runs)

## Component Interaction Diagram
```mermaid
sequenceDiagram
    participant User
    participant CLI as cli.js
    participant GitHub as github.js
    participant API as GitHub API
    
    User->>CLI: Run command with repo URL
    CLI->>GitHub: analyzeRepository()
    GitHub->>API: Fetch repository info
    API-->>GitHub: Repository data
    GitHub->>API: Fetch merged PRs (paginated)
    API-->>GitHub: PR data
    GitHub->>API: Fetch closed issues (paginated)
    API-->>GitHub: Issue data
    GitHub->>GitHub: Calculate scores & grade
    GitHub-->>CLI: Report object
    CLI->>User: Print formatted report
    
    alt Rate limit (403)
        GitHub->>CLI: GitHubAuthError
        CLI->>User: Prompt for token
        User->>CLI: Provide token
        CLI->>GitHub: Retry with token
    end
```

## Scalability Considerations
- **Horizontal**: Independent runs for different repositories (no shared state)
- **Vertical**: Limited by GitHub API rate limits (mitigated by token support)
- **Memory**: O(n) where n is number of PRs/issues analyzed (capped at 100 each)
- **Network**: Minimized through efficient pagination and field filtering

## Security Considerations
- Token handling: Only stored in memory during execution
- No logging of sensitive data
- User-agent identification for API requests
- Input validation to prevent injection attacks