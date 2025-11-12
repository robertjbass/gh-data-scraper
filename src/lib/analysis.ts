import type { Octokit } from '@octokit/rest'
import chalk from 'chalk'
import cliProgress from 'cli-progress'
import type { RepoStats, LanguageData } from './types.js'
import {
  getLanguageStats,
  checkForSuspiciousFiles,
  getCommitCount,
} from './github.js'

export function calculatePercentages(
  languages: Record<string, number>
): Record<string, LanguageData> {
  const total = Object.values(languages).reduce((sum, bytes) => sum + bytes, 0)

  if (total === 0) return {}

  const percentages: Record<string, LanguageData> = {}
  for (const [lang, bytes] of Object.entries(languages)) {
    percentages[lang] = {
      bytes,
      percentage: ((bytes / total) * 100).toFixed(2),
    }
  }

  return percentages
}

export async function analyzeAllRepositories(
  octokit: Octokit,
  repos: Awaited<
    ReturnType<typeof octokit.repos.listForAuthenticatedUser>
  >['data']
): Promise<RepoStats[]> {
  console.log(chalk.green(`Found ${repos.length} repositories\n`))
  console.log(chalk.gray('='.repeat(20)))
  console.log('\n')

  const repoStats: RepoStats[] = []

  console.log(
    chalk.blue('Analyzing language statistics for each repository...\n')
  )

  // Define threshold for extremely large repos (100 MB in bytes)
  const LARGE_REPO_THRESHOLD = 100 * 1024 * 1024

  // Create progress bar
  const progressBar = new cliProgress.SingleBar({
    format:
      chalk.cyan('{bar}') + ' | {percentage}% | {value}/{total} repositories',
    barCompleteChar: '\u2588',
    barIncompleteChar: '\u2591',
    hideCursor: true,
  })

  progressBar.start(repos.length, 0)

  for (let i = 0; i < repos.length; i++) {
    const repo = repos[i]
    const languages = await getLanguageStats(
      octokit,
      repo.owner.login,
      repo.name
    )
    const percentages = calculatePercentages(languages)
    const { suspiciousFiles, hasNodeModules, hasBuildDirs, hasDotEnv } =
      await checkForSuspiciousFiles(octokit, repo.owner.login, repo.name)
    const commitCount = await getCommitCount(
      octokit,
      repo.owner.login,
      repo.name
    )

    const jsPercentage = percentages.JavaScript?.percentage || '0'
    const totalBytes = Object.values(languages).reduce(
      (sum, bytes) => sum + bytes,
      0
    )

    repoStats.push({
      name: repo.full_name,
      private: repo.private,
      size: repo.size,
      languages: percentages,
      jsPercentage: parseFloat(jsPercentage),
      totalBytes,
      url: repo.html_url,
      suspiciousFiles,
      hasNodeModules,
      hasBuildDirs,
      hasDotEnv,
      isExtremelyLarge: totalBytes > LARGE_REPO_THRESHOLD,
      isSingleCommit: commitCount === 1,
    })

    progressBar.update(i + 1)

    // Add a small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 150))
  }

  progressBar.stop()
  console.log()

  return repoStats
}
