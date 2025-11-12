import * as fs from 'fs'
import * as path from 'path'
import { createHash } from 'crypto'
import type {
  RepairLog,
  RepairLogEntry,
  RepairRepoEntry,
  RepoStats,
} from './types.js'

const REPAIR_LOG_FILE = 'repair_log.json'

function getRepairLogPath(): string {
  return path.join(process.cwd(), REPAIR_LOG_FILE)
}

function generateLogId(timestamp: string): string {
  return createHash('sha256').update(timestamp).digest('hex').substring(0, 16)
}

export function loadRepairLog(): RepairLog {
  const logPath = getRepairLogPath()

  if (!fs.existsSync(logPath)) {
    return []
  }

  try {
    const content = fs.readFileSync(logPath, 'utf-8')
    return JSON.parse(content) as RepairLog
  } catch {
    return []
  }
}

export function saveRepairLog(log: RepairLog): void {
  const logPath = getRepairLogPath()
  fs.writeFileSync(logPath, JSON.stringify(log, null, 2))
}

export function createRepairLogEntry(repoStats: RepoStats[]): RepairLogEntry {
  const timestamp = new Date().toISOString()
  const id = generateLogId(timestamp)

  const problematicRepos = repoStats.filter(
    repo => repo.hasNodeModules || repo.hasBuildDirs || repo.hasDotEnv
  )

  const repos: RepairRepoEntry[] = problematicRepos.map(repo => {
    const committed: string[] = []
    const actions: RepairRepoEntry['actions'] = []

    if (repo.hasNodeModules) committed.push('node_modules')
    if (repo.hasBuildDirs) committed.push('build directories')
    if (repo.hasDotEnv) committed.push('.env files')

    // Determine actions based on repo state
    // We'll need to check if .gitignore exists via GitHub API
    const hasGitignore = repo.suspiciousFiles.some(f => f.path === '.gitignore')

    if (hasGitignore) {
      actions.push('UPDATE_GITIGNORE')
    } else {
      actions.push('CREATE_GITIGNORE')
    }

    actions.push('REMOVE_CACHED_FILES')
    actions.push('RECOMMIT_PROJECT')

    return {
      repo: repo.name,
      url: repo.url,
      committed,
      hasGitignore,
      actions,
      hasBeenCleanedUp: false,
    }
  })

  return {
    id,
    created: timestamp,
    repos,
    totalRepos: repoStats.length,
    metadata: {
      totalProblematicRepos: problematicRepos.length,
      reposWithNodeModules: repoStats.filter(r => r.hasNodeModules).length,
      reposWithBuildDirs: repoStats.filter(r => r.hasBuildDirs).length,
      reposWithDotEnv: repoStats.filter(r => r.hasDotEnv).length,
    },
  }
}

export function addRepairLogEntry(entry: RepairLogEntry): void {
  const log = loadRepairLog()
  log.unshift(entry) // Add to beginning (most recent first)
  saveRepairLog(log)
}

export function getMostRecentEntry(): RepairLogEntry | null {
  const log = loadRepairLog()
  return log.length > 0 ? log[0] : null
}

export function getEntryById(id: string): RepairLogEntry | null {
  const log = loadRepairLog()
  return log.find(entry => entry.id === id) || null
}

export function markRepoAsCleanedUp(
  entryId: string,
  repoUrl: string,
  error?: string
): void {
  const log = loadRepairLog()
  const entry = log.find(e => e.id === entryId)

  if (!entry) return

  const repo = entry.repos.find(r => r.url === repoUrl)

  if (repo) {
    repo.hasBeenCleanedUp = !error
    repo.cleanedUpAt = new Date().toISOString()
    if (error) {
      repo.error = error
    }
  }

  saveRepairLog(log)
}

export function getUncleanedRepos(entryId?: string): RepairRepoEntry[] {
  const log = loadRepairLog()

  if (entryId) {
    const entry = log.find(e => e.id === entryId)
    return entry ? entry.repos.filter(r => !r.hasBeenCleanedUp) : []
  }

  // Get from most recent entry
  const recent = getMostRecentEntry()
  return recent ? recent.repos.filter(r => !r.hasBeenCleanedUp) : []
}

export function getRepairStats(entryId?: string): {
  total: number
  cleaned: number
  remaining: number
  failed: number
} {
  const log = loadRepairLog()
  const entry = entryId ? log.find(e => e.id === entryId) : getMostRecentEntry()

  if (!entry) {
    return { total: 0, cleaned: 0, remaining: 0, failed: 0 }
  }

  const total = entry.repos.length
  const cleaned = entry.repos.filter(r => r.hasBeenCleanedUp && !r.error).length
  const failed = entry.repos.filter(r => r.error).length
  const remaining = total - cleaned - failed

  return { total, cleaned, remaining, failed }
}

export function isRepairLogStale(maxAgeHours = 24): boolean {
  const recent = getMostRecentEntry()

  if (!recent) return true

  const createdDate = new Date(recent.created)
  const now = new Date()
  const hoursDiff = (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60)

  return hoursDiff > maxAgeHours
}

export function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  )
}

export function isRepairLogFromToday(): boolean {
  const recent = getMostRecentEntry()

  if (!recent) return false

  const createdDate = new Date(recent.created)
  const today = new Date()

  return isSameDay(createdDate, today)
}

export function repairLogExists(): boolean {
  const logPath = getRepairLogPath()
  return fs.existsSync(logPath)
}
