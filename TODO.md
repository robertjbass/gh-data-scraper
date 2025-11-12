## Goal - Remove files that shouldn't be committed such as .env files and node_modules, make more interactive and user-friendly with more user feedback

## Phase 0: Functionality - New features

- [ ] Make repo public
- [ ] Fix repos with accidental files committed
- [ ] Find READMES that are just the repo name and use OpenAI to generate a better README
- [ ] Create a mode to go through each old repo that hasn't had a commit in a while and provide options to rename, archive, delete, or update the readme
- [ ] Create an npm package for this app

## Phase 1: Core Refactoring & Safety ✅

- [x] Allow app to quit elegantly even with sigint/sigterm/sigquit etc
- [x] Allow app to quit when finished
- [x] Save the .gitignore template to a file (src/templates/gitignore-template.txt)
- [x] For each problem repo, give the option to remove the cached git files as seen in the fix.sh example
- [x] Allow the user to select which repos to fix with a checkbox select using inquirer
- [x] Make the script so it appends the gitignore template to the .gitignore file if it already exists (bash script merges them)
- [x] Modularize app with commands (scan vs fix) with flags
- [x] Update package.json to add `pnpm fix` script
- [x] The base function of the app if you just run pnpm start is to generate a report of all the repos in the reports directory
- [x] Refactor code into lib/, commands/, templates/ structure
- [ ] The .gitignore template that is being used, make sure that it is comprehensive and not missing things we may want later
- [ ] Try to make sure we avoid duplicate entries when appending the .gitignore
- [x] Implement repair log system (repair_log.json) to track which repos have been cleaned up
- [x] Add repair log validation (check if log exists, if it's from today)
- [x] Use most recent entry in repair log for fixes
- [x] Prompt user to re-scan if repair log is outdated or missing

## Phase 2: Enhanced Interactivity & Validation ✅

- [x] Before performing any actions, check with the user and be specific, example: "Create/update .gitignore for the `repo` repo?", "Remove the committed node_modules from the `main` branch of the `repo` repo?", etc
- [x] Make fix script show a preview/diff of what will change before committing
- [x] Add dry-run mode that shows what would happen without actually doing it
- [x] Add validation to ensure repos are actually problematic before trying to fix (repair log tracks this)
- [x] Add GitHub CLI validation before PR generation (checks installation and authentication)
- [x] Add re-scan prompt before generating fix script
- [x] Add progress feedback during the fix process (progress bar shows repo-by-repo status)
- [x] Support running fixes directly (not just script generation) with user confirmation per repo

## Phase 3: Multi-branch Support

- [ ] Add support for checking other branches in each repo to check for the same things
- [ ] Allow user to select which branch to fix (main, master, develop, etc.)
- [ ] Scan all branches and report which branches have issues
- [ ] Option to fix issues across multiple branches

## Phase 4: Enhanced UX & Automation

- [x] If no GH TOKEN is found, prompt the user for it and give them this link and these instructions: "Create your token here: https://github.com/settings/tokens/new with the full `repo` scope selected and a descriptive name (e.g., "GitHub Stats Analyzer"). A 90 day expiration is recommended but you may select none if you want it to never expire." After they do this, create the .env file for them, and run the app again
- [x] Add option to automatically create PR instead of pushing directly to main (with auto-merge support)
- [x] Add interactive PR merge confirmation with option to open in browser before merging
- [x] Add test mode to fix a single repository (pnpm test:interactive and pnpm test:interactive:dry-run)
- [x] Add ability to fix specific repository by name, URL, or .git URL (pnpm fix --repo <identifier>)
- [x] Refactor fix commands to require explicit --all or --repo flag (cleaner architecture)
- [x] Optimize specific repo fix to only scan if repo not found (don't scan all repos unnecessarily)
- [ ] Add ability to save/load presets (which repos to always fix, which to skip)
- [x] Add statistics at the end: "Fixed X repos, skipped Y repos, Z errors". Include the list of repos fixed and save it in the reports folder, you can include a list of URLs for the PRs created too
- [x] Make sure this entire process skips repos that are forks of projects that the user did not create
- [x] Remove deprecated bash script generation files (fix-repos.sh now in .gitignore)
- [ ] Continue improving the script syntax to be more user-friendly

## Phase 5: Additional Features

- [ ] Add support for custom .gitignore templates per language/framework
- [ ] Add detection for other problematic patterns (large binary files, etc.)
- [ ] Add option to use .gitattributes to exclude files from language stats
- [ ] Add webhook support to automatically scan new repos
- [ ] Add scheduled scanning (cron-like) with email reports
- [ ] Create a web dashboard to visualize results
- [ ] Move the .env file to a config directory instead

## Testing:

- [x] Test dry-run mode: `pnpm fix:dry-run <repo-name>`
- [x] Test fix mode with specific repo: `pnpm fix <repo-name>`
- [ ] Write more tests

## Prompts:

- [ ] I need you to just review the entire app logic and make sure it all does what we expect it to do and does it safely and effectively with an intuitive UI. Don't worry about the TODOs, just reason about the actual app logic

- [ ] The repair_log.json file should have more info in it such as isArchived because we want to use this format for all sorts of future features
