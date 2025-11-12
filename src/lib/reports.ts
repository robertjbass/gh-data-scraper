import * as fs from 'fs'
import * as path from 'path'
import chalk from 'chalk'
import type { RepoStats, JsonReport } from './types.js'

export function generateJsonReport(repoStats: RepoStats[]): JsonReport {
  const report: JsonReport = {
    node_modules: [],
    build_dirs: [],
    dotenv_files: [],
    extremely_large_repos: [],
    single_commit_repos: [],
    metadata: {
      generated_at: new Date().toISOString(),
      total_repos: repoStats.length,
      repos_analyzed: repoStats.length,
    },
  }

  for (const repo of repoStats) {
    if (repo.hasNodeModules) {
      report.node_modules.push(repo.url)
    }
    if (repo.hasBuildDirs) {
      report.build_dirs.push(repo.url)
    }
    if (repo.hasDotEnv) {
      report.dotenv_files.push(repo.url)
    }
    if (repo.isExtremelyLarge) {
      report.extremely_large_repos.push(repo.url)
    }
    if (repo.isSingleCommit) {
      report.single_commit_repos.push(repo.url)
    }
  }

  return report
}

export function generateMarkdownReport(repoStats: RepoStats[]): string {
  const timestamp = new Date().toISOString()
  const jsRepos = repoStats.filter(repo => repo.jsPercentage > 0)
  const highJSRepos = jsRepos.filter(r => r.jsPercentage > 50)
  const nodeModulesRepos = repoStats.filter(r => r.hasNodeModules)

  // Calculate overall language distribution
  const totalLanguageBytes: Record<string, number> = {}
  for (const repo of repoStats) {
    for (const [lang, data] of Object.entries(repo.languages)) {
      if (!totalLanguageBytes[lang]) {
        totalLanguageBytes[lang] = 0
      }
      totalLanguageBytes[lang] += data.bytes
    }
  }

  const grandTotal = Object.values(totalLanguageBytes).reduce(
    (sum, bytes) => sum + bytes,
    0
  )
  const overallPercentages = Object.entries(totalLanguageBytes)
    .map(([lang, bytes]) => ({
      lang,
      bytes,
      percentage: ((bytes / grandTotal) * 100).toFixed(2),
    }))
    .sort((a, b) => parseFloat(b.percentage) - parseFloat(a.percentage))

  const buildDirsRepos = repoStats.filter(r => r.hasBuildDirs)
  const dotEnvRepos = repoStats.filter(r => r.hasDotEnv)
  const largeRepos = repoStats.filter(r => r.isExtremelyLarge)

  let markdown = `# GitHub Repository Analysis Report

**Generated:** ${new Date(timestamp).toLocaleString()}

## Summary

- **Total Repositories:** ${repoStats.length}
- **Repositories with JavaScript:** ${jsRepos.length}
- **Repositories with >50% JavaScript:** ${highJSRepos.length}
- **Repositories with node_modules committed:** ${nodeModulesRepos.length}
- **Repositories with build directories committed:** ${buildDirsRepos.length}
- **Repositories with .env files committed:** ${dotEnvRepos.length}
- **Extremely large repositories (>100MB):** ${largeRepos.length}

## Overall Language Distribution

| Language | Percentage | Size (MB) |
|----------|-----------|-----------|
`

  for (const { lang, percentage, bytes } of overallPercentages) {
    const sizeMB = (bytes / (1024 * 1024)).toFixed(2)
    markdown += `| ${lang} | ${percentage}% | ${sizeMB} |\n`
  }

  markdown += `\n## ⚠️ Repositories with node_modules Committed\n\n`

  if (nodeModulesRepos.length > 0) {
    for (const repo of nodeModulesRepos) {
      markdown += `### ${repo.name} ${repo.private ? '🔒' : '🌐'}\n`
      markdown += `- **URL:** ${repo.url}\n`
      markdown += `- **JavaScript:** ${repo.jsPercentage}%\n`
      markdown += `- **Size:** ${repo.size.toLocaleString()} KB\n`
      markdown += `- **Suspicious files:** ${repo.suspiciousFiles.length}\n\n`
    }
  } else {
    markdown += `✅ No repositories with node_modules found!\n\n`
  }

  markdown += `## High JavaScript Percentage Repositories (>50%)\n\n`

  if (highJSRepos.length > 0) {
    for (const repo of highJSRepos) {
      markdown += `### ${repo.name} ${repo.private ? '🔒' : '🌐'}\n`
      markdown += `- **URL:** ${repo.url}\n`
      markdown += `- **JavaScript:** ${repo.jsPercentage}%\n`
      markdown += `- **Has node_modules:** ${repo.hasNodeModules ? 'Yes ⚠️' : 'No'}\n`
      markdown += `- **Size:** ${repo.size.toLocaleString()} KB\n\n`

      const topLangs = Object.entries(repo.languages)
        .sort(
          (a, b) => parseFloat(b[1].percentage) - parseFloat(a[1].percentage)
        )
        .slice(0, 5)

      markdown += `**Languages:**\n`
      for (const [lang, data] of topLangs) {
        markdown += `- ${lang}: ${data.percentage}%\n`
      }
      markdown += `\n`
    }
  } else {
    markdown += `✅ No repositories with >50% JavaScript found!\n\n`
  }

  markdown += `## 🏗️ Repositories with Build Directories\n\n`

  if (buildDirsRepos.length > 0) {
    for (const repo of buildDirsRepos) {
      markdown += `- [${repo.name}](${repo.url})\n`
    }
  } else {
    markdown += `✅ No repositories with build directories found!\n`
  }
  markdown += `\n`

  markdown += `## 🔐 Repositories with .env Files\n\n`

  if (dotEnvRepos.length > 0) {
    for (const repo of dotEnvRepos) {
      markdown += `- [${repo.name}](${repo.url})\n`
    }
  } else {
    markdown += `✅ No repositories with .env files found!\n`
  }
  markdown += `\n`

  markdown += `## 📦 Extremely Large Repositories (>100MB)\n\n`

  if (largeRepos.length > 0) {
    for (const repo of largeRepos) {
      const sizeMB = (repo.totalBytes / (1024 * 1024)).toFixed(2)
      markdown += `- [${repo.name}](${repo.url}) - ${sizeMB} MB\n`
    }
  } else {
    markdown += `✅ No extremely large repositories found!\n`
  }
  markdown += `\n`

  return markdown
}

export function saveReports(repoStats: RepoStats[]): {
  jsonReport: JsonReport
  jsonPath: string
  mdPath: string
} {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const reportsDir = path.join(process.cwd(), 'reports')

  // Ensure reports directory exists
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true })
  }

  // Generate JSON report
  const jsonReport = generateJsonReport(repoStats)
  const jsonPath = path.join(reportsDir, `suspicious-repos-${timestamp}.json`)
  fs.writeFileSync(jsonPath, JSON.stringify(jsonReport, null, 2))
  console.log(chalk.green(`✅ JSON report saved: ${jsonPath}`))

  // Generate Markdown
  const markdown = generateMarkdownReport(repoStats)
  const mdPath = path.join(reportsDir, `report-${timestamp}.md`)
  fs.writeFileSync(mdPath, markdown)
  console.log(chalk.green(`✅ Markdown report saved: ${mdPath}`))

  return { jsonReport, jsonPath, mdPath }
}

export function displayResults(repoStats: RepoStats[]): void {
  // Sort by JavaScript percentage (descending)
  repoStats.sort((a, b) => b.jsPercentage - a.jsPercentage)

  // Display results
  console.log(
    chalk.bold.cyan(
      '\n📊 REPOSITORIES WITH JAVASCRIPT (sorted by JS percentage)\n'
    )
  )
  console.log(chalk.gray('='.repeat(20)))

  const jsRepos = repoStats.filter(repo => repo.jsPercentage > 0)

  for (const repo of jsRepos) {
    const privateLabel = repo.private
      ? chalk.yellow('🔒 PRIVATE')
      : chalk.green('🌐 PUBLIC')
    const sizeKB = repo.size.toLocaleString()
    const totalMB = (repo.totalBytes / (1024 * 1024)).toFixed(2)

    console.log(`\n${chalk.bold(repo.name)} (${privateLabel})`)
    console.log(chalk.dim(`  URL: ${repo.url}`))
    console.log(
      chalk.dim(`  Repo Size: ${sizeKB} KB | Language Stats: ${totalMB} MB`)
    )
    console.log(chalk.yellow(`  JavaScript: ${repo.jsPercentage}%`))

    // Show all languages
    const sortedLangs = Object.entries(repo.languages).sort(
      (a, b) => parseFloat(b[1].percentage) - parseFloat(a[1].percentage)
    )

    console.log(chalk.dim('  All languages:'))
    for (const [lang, data] of sortedLangs) {
      const sizeMB = (data.bytes / (1024 * 1024)).toFixed(2)
      console.log(
        chalk.dim(`    - ${lang}: ${data.percentage}% (${sizeMB} MB)`)
      )
    }
  }

  // Summary statistics
  console.log('\n' + chalk.gray('='.repeat(20)))
  console.log(chalk.bold.cyan('\n📈 SUMMARY\n'))

  const totalRepos = repoStats.length
  const reposWithJS = jsRepos.length
  const highJSRepos = jsRepos.filter(r => r.jsPercentage > 50)

  console.log(chalk.white(`Total repositories: ${totalRepos}`))
  console.log(chalk.white(`Repositories with JavaScript: ${reposWithJS}`))
  console.log(
    chalk.white(`Repositories with >50% JavaScript: ${highJSRepos.length}\n`)
  )

  if (highJSRepos.length > 0) {
    console.log(chalk.red.bold('⚠️  SUSPECTS (>50% JavaScript):'))
    for (const repo of highJSRepos) {
      console.log(chalk.yellow(`  - ${repo.name} (${repo.jsPercentage}% JS)`))
      console.log(chalk.dim(`    ${repo.url}`))
    }
  }

  // Calculate overall language distribution
  console.log(chalk.bold.cyan('\n📊 OVERALL LANGUAGE DISTRIBUTION:\n'))
  const totalLanguageBytes: Record<string, number> = {}
  for (const repo of repoStats) {
    for (const [lang, data] of Object.entries(repo.languages)) {
      if (!totalLanguageBytes[lang]) {
        totalLanguageBytes[lang] = 0
      }
      totalLanguageBytes[lang] += data.bytes
    }
  }

  const grandTotal = Object.values(totalLanguageBytes).reduce(
    (sum, bytes) => sum + bytes,
    0
  )
  const overallPercentages = Object.entries(totalLanguageBytes)
    .map(([lang, bytes]) => ({
      lang,
      bytes,
      percentage: ((bytes / grandTotal) * 100).toFixed(2),
    }))
    .sort((a, b) => parseFloat(b.percentage) - parseFloat(a.percentage))

  for (const { lang, percentage, bytes } of overallPercentages) {
    const sizeMB = (bytes / (1024 * 1024)).toFixed(2)
    console.log(chalk.white(`  ${lang}: ${percentage}% (${sizeMB} MB)`))
  }

  // Check for repos with node_modules
  const nodeModulesRepos = repoStats.filter(r => r.hasNodeModules)
  if (nodeModulesRepos.length > 0) {
    console.log('\n' + chalk.gray('='.repeat(20)))
    console.log(
      chalk.red.bold('\n⚠️  REPOSITORIES WITH node_modules COMMITTED:\n')
    )
    for (const repo of nodeModulesRepos) {
      console.log(chalk.yellow(`  - ${repo.name}`))
      console.log(chalk.dim(`    URL: ${repo.url}`))
      console.log(
        chalk.dim(`    Suspicious files: ${repo.suspiciousFiles.length}\n`)
      )
    }
  }
}
