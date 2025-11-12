import type { Octokit } from '@octokit/rest'
import chalk from 'chalk'
import { getAllRepos } from '../lib/github.js'
import { analyzeAllRepositories } from '../lib/analysis.js'
import { displayResults, saveReports } from '../lib/reports.js'
import { createRepairLogEntry, addRepairLogEntry } from '../lib/repair-log.js'
import type { JsonReport } from '../lib/types.js'

export async function scanCommand(
  octokit: Octokit
): Promise<{ jsonReport: JsonReport; hasProblematicRepos: boolean }> {
  try {
    const repos = await getAllRepos(octokit)
    const repoStats = await analyzeAllRepositories(octokit, repos)

    displayResults(repoStats)

    // Generate reports
    console.log('\n' + chalk.gray('='.repeat(20)))
    console.log(chalk.blue('\n📄 Generating reports...\n'))

    const { jsonReport } = saveReports(repoStats)

    // Generate and save repair log
    const repairEntry = createRepairLogEntry(repoStats)
    addRepairLogEntry(repairEntry)

    console.log(
      chalk.green(`✅ Repair log created: ${chalk.bold(repairEntry.id)}\n`)
    )

    console.log('\n' + chalk.gray('='.repeat(20)))
    console.log(
      chalk.bold.green(
        '\n✨ Analysis complete! Check the reports/ directory for details.\n'
      )
    )
    console.log(chalk.bold.cyan(`\n📊 Summary of issues found:`))
    console.log(
      chalk.white(
        `  - Repos with node_modules: ${jsonReport.node_modules.length}`
      )
    )
    console.log(
      chalk.white(`  - Repos with build dirs: ${jsonReport.build_dirs.length}`)
    )
    console.log(
      chalk.white(
        `  - Repos with .env files: ${jsonReport.dotenv_files.length}`
      )
    )
    console.log(
      chalk.white(
        `  - Extremely large repos: ${jsonReport.extremely_large_repos.length}`
      )
    )
    console.log(
      chalk.white(
        `  - Single commit repos: ${jsonReport.single_commit_repos.length}\n`
      )
    )

    const hasProblematicRepos =
      jsonReport.node_modules.length > 0 ||
      jsonReport.build_dirs.length > 0 ||
      jsonReport.dotenv_files.length > 0

    return { jsonReport, hasProblematicRepos }
  } catch (error) {
    console.error(chalk.red.bold('Fatal error:'), error)
    throw error
  }
}
