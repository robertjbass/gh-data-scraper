# GitHub Data Scraper

A Node.js/TypeScript tool to analyze language statistics across all your GitHub repositories (both public and private) to identify repos with high JavaScript percentages.

## Purpose

This tool helps identify which repositories might have committed `node_modules` or other JavaScript files that are inflating your GitHub language statistics.

## Setup

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Create a GitHub Personal Access Token:**
   - Go to https://github.com/settings/tokens
   - Click "Generate new token (classic)"
   - Give it a descriptive name (e.g., "GitHub Stats Analyzer")
   - Select the `repo` scope (this gives full access to your public and private repositories)
   - Click "Generate token"
   - Copy the token

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```

   Edit the `.env` file and add your token:
   ```
   GITHUB_TOKEN=your_actual_token_here
   ```

## Usage

Run the analyzer:

```bash
pnpm start
```

## What It Does

The tool will:
1. Fetch all your repositories (public and private)
2. Get language statistics for each repository
3. Calculate JavaScript percentages
4. Display results sorted by JavaScript percentage
5. Show repositories with >50% JavaScript (likely suspects)
6. Calculate your overall language distribution across all repos

## Output

The tool provides:
- **Repository list**: All repos with JavaScript, sorted by JS percentage
- **Detailed stats**: For each repo, shows all languages and their percentages
- **Suspects**: Highlights repos with >50% JavaScript
- **Overall distribution**: Your actual language breakdown across all repos

## Example Output

```
📊 REPOSITORIES WITH JAVASCRIPT (sorted by JS percentage)
================================================================================

username/suspect-repo (🔒 PRIVATE)
  URL: https://github.com/username/suspect-repo
  Repo Size: 245,832 KB | Language Stats: 234.56 MB
  JavaScript: 98.45%
  All languages:
    - JavaScript: 98.45% (230.91 MB)
    - TypeScript: 1.55% (3.65 MB)

...

⚠️  SUSPECTS (>50% JavaScript):
  - username/suspect-repo (98.45% JS)
    https://github.com/username/suspect-repo
```

## Tips

After identifying the problem repositories:
1. Check if `node_modules` was committed
2. Remove it with:
   ```bash
   git rm -r node_modules
   git commit -m "Remove committed node_modules"
   git push
   ```
3. Ensure `.gitignore` includes `node_modules`
4. Consider using `.gitattributes` to exclude certain files from language statistics

## License

ISC
