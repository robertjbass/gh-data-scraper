#!/usr/bin/env tsx

import 'dotenv/config'
import inquirer from 'inquirer'
import chalk from 'chalk'
import { createOctokitClient } from './lib/github.js'
import { scanCommand } from './commands/scan.js'
import {
  fixAllReposCommand,
  fixSpecificRepoCommand,
} from './commands/fix-repos-direct.js'

// Graceful shutdown handler
let isShuttingDown = false

function setupGracefulShutdown() {
  const handleShutdown = (signal: string) => {
    if (isShuttingDown) {
      console.log(
        chalk.red('\n\n⚠️  Force quit detected. Exiting immediately.\n')
      )
      process.exit(1)
    }

    isShuttingDown = true
    console.log(
      chalk.yellow(`\n\n📡 Received ${signal}. Shutting down gracefully...`)
    )
    console.log(chalk.dim('Press Ctrl+C again to force quit.\n'))

    setTimeout(() => {
      console.log(chalk.green('👋 Goodbye!\n'))
      process.exit(0)
    }, 100)
  }

  process.on('SIGINT', () => handleShutdown('SIGINT'))
  process.on('SIGTERM', () => handleShutdown('SIGTERM'))
  process.on('SIGQUIT', () => handleShutdown('SIGQUIT'))
}

// Interactive GitHub token setup
async function ensureGitHubToken(): Promise<string> {
  if (process.env.GITHUB_TOKEN) {
    return process.env.GITHUB_TOKEN
  }

  console.log(
    chalk.yellow('\n⚠️  No GitHub token found in environment variables.\n')
  )

  const { shouldCreateToken } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'shouldCreateToken',
      message: chalk.cyan('Would you like to create a token now?'),
      default: true,
    },
  ])

  if (!shouldCreateToken) {
    console.log(chalk.red('\n❌ Cannot proceed without a GitHub token.\n'))
    process.exit(1)
  }

  console.log(chalk.blue('\n📝 GitHub Token Setup Instructions:\n'))
  console.log(
    chalk.white(
      '1. Create your token here: ' +
        chalk.bold.cyan('https://github.com/settings/tokens/new')
    )
  )
  console.log(
    chalk.white('2. Give it a descriptive name (e.g., "GitHub Stats Analyzer")')
  )
  console.log(
    chalk.white(
      '3. Select expiration: 90 days recommended (or "No expiration" if preferred)'
    )
  )
  console.log(
    chalk.white('4. Check the ' + chalk.bold('repo') + ' scope (full control)')
  )
  console.log(chalk.white('5. Click "Generate token" at the bottom'))
  console.log(chalk.yellow("6. Copy the token (you won't see it again!)\n"))

  const { openBrowser } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'openBrowser',
      message: chalk.cyan('Open the token creation page in your browser?'),
      default: true,
    },
  ])

  if (openBrowser) {
    const { exec } = await import('child_process')
    const url = 'https://github.com/settings/tokens/new'

    // Try to open browser
    const platform = process.platform
    const command =
      platform === 'darwin'
        ? `open "${url}"`
        : platform === 'win32'
          ? `start "${url}"`
          : `xdg-open "${url}"`

    exec(command, err => {
      if (err) {
        console.log(chalk.dim('Could not open browser automatically.'))
      }
    })
  }

  const { token } = await inquirer.prompt([
    {
      type: 'password',
      name: 'token',
      message: chalk.cyan('Paste your GitHub token here:'),
      mask: '*',
      validate: (input: string) => {
        if (!input || input.trim().length === 0) {
          return 'Token cannot be empty'
        }
        if (input.trim().length < 20) {
          return 'Token seems too short. Please check and try again.'
        }
        return true
      },
    },
  ])

  // Save to .env file
  const fs = await import('fs')
  const path = await import('path')
  const envPath = path.join(process.cwd(), '.env')

  const envContent = `# GitHub Personal Access Token\n# Created: ${new Date().toISOString()}\nGITHUB_TOKEN=${token.trim()}\n`

  fs.writeFileSync(envPath, envContent)

  console.log(chalk.green('\n✅ Token saved to .env file!\n'))

  return token.trim()
}

async function main() {
  // Get or prompt for GitHub token
  const githubToken = await ensureGitHubToken()

  // Setup graceful shutdown
  setupGracefulShutdown()

  // Parse command line arguments
  const args = process.argv.slice(2)
  const command = args[0]

  const octokit = createOctokitClient(githubToken)

  // Parse flags
  const isDryRun = args.includes('--dry-run')
  const filteredArgs = args.filter(arg => arg !== '--dry-run')

  // Handle --fix command
  if (command === '--fix') {
    const repoIndex = filteredArgs.indexOf('--repo')
    const hasRepoFlag = repoIndex !== -1
    const hasAllFlag = filteredArgs.includes('--all')

    // Check if there's a positional argument (repo name without --repo flag)
    const positionalRepo =
      filteredArgs.length > 1 &&
      !filteredArgs[1].startsWith('--') &&
      filteredArgs[1] !== '--fix'
        ? filteredArgs[1]
        : null

    if (hasRepoFlag) {
      // --fix --repo <identifier>
      const repoIdentifier = filteredArgs[repoIndex + 1]
      if (!repoIdentifier || repoIdentifier.startsWith('--')) {
        console.log(
          chalk.red(
            '\n❌ Error: --repo flag requires a repository identifier\n'
          )
        )
        console.log(chalk.dim('Usage: pnpm fix <repo-name|owner/repo|url>'))
        console.log(chalk.dim('   or: pnpm fix --all'))
        console.log(chalk.dim('\nExamples:'))
        console.log(chalk.dim('  pnpm fix my-repo'))
        console.log(chalk.dim('  pnpm fix username/my-repo'))
        console.log(chalk.dim('  pnpm fix https://github.com/username/my-repo'))
        console.log(chalk.dim('  pnpm fix --all\n'))
        process.exit(1)
      }
      await fixSpecificRepoCommand(octokit, repoIdentifier, isDryRun)
    } else if (hasAllFlag) {
      // --fix --all
      await fixAllReposCommand(octokit, isDryRun)
    } else if (positionalRepo) {
      // --fix <repo-name> (shorthand syntax)
      await fixSpecificRepoCommand(octokit, positionalRepo, isDryRun)
    } else {
      // --fix with no arguments
      console.log(
        chalk.red('\n❌ Error: --fix requires a repository or --all flag\n')
      )
      console.log(chalk.dim('Usage:'))
      console.log(
        chalk.cyan('  pnpm fix <repo-name>  ') +
          chalk.dim('Fix a specific repository')
      )
      console.log(
        chalk.cyan('  pnpm fix --all        ') +
          chalk.dim('Fix all problematic repositories')
      )
      console.log(chalk.dim('\nExamples:'))
      console.log(chalk.cyan('  pnpm fix my-repo'))
      console.log(chalk.cyan('  pnpm fix username/my-repo'))
      console.log(chalk.cyan('  pnpm fix --all\n'))
      process.exit(1)
    }

    console.log(chalk.green('\n✅ Done!\n'))
    process.exit(0)
  }

  // Default: Scan mode
  console.log(chalk.bold.blue('\n🚀 GitHub Repository Analyzer\n'))

  const { shouldScan } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'shouldScan',
      message: chalk.cyan('Would you like to scan your GitHub repos?'),
      default: true,
    },
  ])

  if (!shouldScan) {
    console.log(chalk.yellow('\n👋 Scan cancelled. Goodbye!\n'))
    process.exit(0)
  }

  console.log(chalk.green('\n✅ Starting scan...\n'))

  const { hasProblematicRepos } = await scanCommand(octokit)

  // After scan, ask if they want to fix repos
  if (hasProblematicRepos) {
    console.log('\n' + chalk.gray('='.repeat(20)))

    const { shouldFix } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'shouldFix',
        message: chalk.yellow(
          'Would you like to fix the problematic repositories?'
        ),
        default: false,
      },
    ])

    if (shouldFix) {
      await fixAllReposCommand(octokit, false)
    } else {
      console.log(
        chalk.dim(
          '\n💡 Tip: You can run ' +
            chalk.white('pnpm fix --all') +
            ' later to fix repositories.\n'
        )
      )
    }
  }

  console.log(chalk.green('\n✅ All done!\n'))
  process.exit(0)
}

main().catch(error => {
  // Handle user cancellation gracefully (Ctrl+C)
  if (error.name === 'ExitPromptError' || error.message.includes('SIGINT')) {
    console.log(chalk.yellow('\n\n👋 Cancelled by user. Goodbye!\n'))
    process.exit(0)
  }

  // Handle other errors
  console.error(chalk.red.bold('\n❌ Fatal error:'), error)
  process.exit(1)
})
