import { Octokit } from '@octokit/rest'
import chalk from 'chalk'
import type { SuspiciousFile } from './types.js'

export function createOctokitClient(token: string): Octokit {
  return new Octokit({ auth: token })
}

export async function getAllRepos(octokit: Octokit) {
  console.log(chalk.blue('Fetching all repositories...\n'))

  const repos: Awaited<
    ReturnType<typeof octokit.repos.listForAuthenticatedUser>
  >['data'] = []
  let page = 1
  let hasMore = true

  while (hasMore) {
    try {
      const response = await octokit.repos.listForAuthenticatedUser({
        per_page: 100,
        page: page,
        affiliation: 'owner',
        sort: 'updated',
        visibility: 'all',
      })

      // Filter out forked and archived repositories
      const ownRepos = response.data.filter(
        repo => !repo.fork && !repo.archived
      )
      repos.push(...ownRepos)

      if (response.data.length < 100) {
        hasMore = false
      } else {
        page++
      }
    } catch (error) {
      const err = error as Error
      console.error(chalk.red('Error fetching repositories:'), err.message)
      throw error
    }
  }

  console.log(
    chalk.green(
      `Found ${repos.length} repositories (excluding forks and archived)\n`
    )
  )

  return repos
}

export async function getLanguageStats(
  octokit: Octokit,
  owner: string,
  repo: string
): Promise<Record<string, number>> {
  try {
    const response = await octokit.repos.listLanguages({
      owner,
      repo,
    })

    return response.data
  } catch (error) {
    const err = error as Error
    console.error(`Error fetching languages for ${owner}/${repo}:`, err.message)
    return {}
  }
}

export async function checkForSuspiciousFiles(
  octokit: Octokit,
  owner: string,
  repo: string
): Promise<{
  suspiciousFiles: SuspiciousFile[]
  hasNodeModules: boolean
  hasBuildDirs: boolean
  hasDotEnv: boolean
}> {
  const suspiciousFiles: SuspiciousFile[] = []
  let hasNodeModules = false
  let hasBuildDirs = false
  let hasDotEnv = false

  const suspiciousPatterns = [
    {
      pattern: 'node_modules',
      reason: 'node_modules directory committed',
      category: 'node_modules',
    },
    {
      pattern: 'dist/',
      reason: 'Build output directory',
      category: 'build_dirs',
    },
    {
      pattern: 'build/',
      reason: 'Build output directory',
      category: 'build_dirs',
    },
    {
      pattern: 'coverage/',
      reason: 'Test coverage directory',
      category: 'build_dirs',
    },
  ]

  try {
    const { data: tree } = await octokit.git.getTree({
      owner,
      repo,
      tree_sha: 'HEAD',
      recursive: 'true',
    })

    for (const item of tree.tree) {
      if (!item.path) continue

      // Check for .env files (but not .env.example)
      if (
        (item.path === '.env' ||
          item.path === '.env.local' ||
          item.path.endsWith('/.env') ||
          item.path.endsWith('/.env.local')) &&
        !item.path.includes('.env.example')
      ) {
        suspiciousFiles.push({
          path: item.path,
          reason: 'Environment file committed',
          category: 'dotenv_files',
        })
        hasDotEnv = true
      }

      for (const { pattern, reason, category } of suspiciousPatterns) {
        if (item.path.includes(pattern)) {
          suspiciousFiles.push({ path: item.path, reason, category })

          if (pattern === 'node_modules') {
            hasNodeModules = true
          } else if (category === 'build_dirs') {
            hasBuildDirs = true
          }
        }
      }
    }
  } catch {
    // Repo might be empty or inaccessible
  }

  return { suspiciousFiles, hasNodeModules, hasBuildDirs, hasDotEnv }
}

export async function getCommitCount(
  octokit: Octokit,
  owner: string,
  repo: string
): Promise<number> {
  try {
    const { data: commits } = await octokit.repos.listCommits({
      owner,
      repo,
      per_page: 2,
    })
    return commits.length
  } catch {
    return 0
  }
}

export async function getBranches(
  octokit: Octokit,
  owner: string,
  repo: string
): Promise<{ main: string; other: string[] }> {
  try {
    // Get default branch
    const { data: repoData } = await octokit.repos.get({
      owner,
      repo,
    })
    const defaultBranch = repoData.default_branch

    // Get all branches
    const { data: branches } = await octokit.repos.listBranches({
      owner,
      repo,
      per_page: 100,
    })

    const otherBranches = branches
      .map(b => b.name)
      .filter(name => name !== defaultBranch)

    return {
      main: defaultBranch,
      other: otherBranches,
    }
  } catch {
    return {
      main: 'main',
      other: [],
    }
  }
}
