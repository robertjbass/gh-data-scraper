import inquirer from 'inquirer'
import chalk from 'chalk'
import type { Octokit } from '@octokit/rest'
import {
  repairLogExists,
  getMostRecentEntry,
  getRepairStats,
  saveRepairLog,
  loadRepairLog,
} from '../lib/repair-log.js'
import { scanCommand } from './scan.js'
import { fixAllReposCommand } from './fix-repos-direct.js'

export async function testSingleRepoCommand(
  octokit: Octokit,
  dryRun = false
): Promise<void> {
  console.log(
    chalk.bold.blue(
      `\n🧪 Test Single Repository Fix${dryRun ? ' (DRY RUN)' : ''}\n`
    )
  )

  // Check if repair log exists
  if (!repairLogExists()) {
    console.log(
      chalk.yellow('⚠️  No repair log found. Running scan first...\n')
    )
    await scanCommand(octokit)
    console.log()
  }

  // Get most recent repair entry
  const repairEntry = getMostRecentEntry()

  if (!repairEntry) {
    console.log(chalk.red('❌ No repair log entry found.\n'))
    return
  }

  // Get uncleaned repos
  const uncleanedRepos = repairEntry.repos.filter(r => !r.hasBeenCleanedUp)

  if (uncleanedRepos.length === 0) {
    console.log(chalk.green('✅ All repositories are already clean!\n'))
    return
  }

  // Show repair stats
  const stats = getRepairStats()
  console.log(chalk.bold('📊 Repair Status:'))
  console.log(chalk.white(`   Total problematic repos: ${stats.total}`))
  console.log(chalk.green(`   Already cleaned: ${stats.cleaned}`))
  console.log(chalk.red(`   Failed: ${stats.failed}`))
  console.log(chalk.yellow(`   Remaining: ${stats.remaining}\n`))

  // Let user select one repo to test
  const repoChoices = uncleanedRepos.map(repo => ({
    name: `${repo.repo} ${chalk.dim(`(${repo.committed.join(', ')})`)}`,
    value: repo,
    short: repo.repo,
  }))

  const { selectedRepo } = await inquirer.prompt([
    {
      type: 'list',
      name: 'selectedRepo',
      message: chalk.cyan('Select ONE repository to test:'),
      choices: repoChoices,
      pageSize: 15,
    },
  ])

  console.log(chalk.green(`\n✅ Selected: ${selectedRepo.repo}\n`))

  // Show what will be tested
  console.log(chalk.bold('🔍 Test Details:'))
  console.log(chalk.white(`   Repository: ${selectedRepo.repo}`))
  console.log(chalk.yellow(`   Issues: ${selectedRepo.committed.join(', ')}`))
  console.log(chalk.cyan(`   Actions: ${selectedRepo.actions.join(', ')}`))
  console.log()

  if (dryRun) {
    console.log(chalk.blue('📋 DRY RUN MODE: No actual changes will be made\n'))
  }

  const { shouldProceed } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'shouldProceed',
      message: chalk.cyan(
        dryRun ? 'Proceed with dry run test?' : 'Proceed with test fix?'
      ),
      default: true,
    },
  ])

  if (!shouldProceed) {
    console.log(chalk.yellow('\n👋 Test cancelled.\n'))
    return
  }

  // Create a temporary repair log entry with just the selected repo
  const originalLog = loadRepairLog()
  const testRepairEntry = {
    ...repairEntry,
    repos: [selectedRepo],
  }

  try {
    // Temporarily save a log with just this one repo
    saveRepairLog([testRepairEntry])

    // Run the fix command with the single repo
    await fixAllReposCommand(octokit, dryRun)

    console.log(chalk.green('\n✅ Test completed!\n'))

    if (!dryRun) {
      console.log(
        chalk.dim(
          '💡 Tip: Check the repair_log.json to see if the repo was marked as cleaned.\n'
        )
      )
    }
  } finally {
    // Restore the original repair log
    saveRepairLog(originalLog)
  }
}
