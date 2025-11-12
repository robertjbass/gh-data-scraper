export type LanguageData = {
  bytes: number
  percentage: string
}

export type SuspiciousFile = {
  path: string
  reason: string
  category: string
}

export type RepoStats = {
  name: string
  private: boolean
  size: number
  languages: Record<string, LanguageData>
  jsPercentage: number
  totalBytes: number
  url: string
  suspiciousFiles: SuspiciousFile[]
  hasNodeModules: boolean
  hasBuildDirs: boolean
  hasDotEnv: boolean
  isExtremelyLarge: boolean
  isSingleCommit: boolean
}

export type JsonReport = {
  node_modules: string[]
  build_dirs: string[]
  dotenv_files: string[]
  extremely_large_repos: string[]
  single_commit_repos: string[]
  metadata: {
    generated_at: string
    total_repos: number
    repos_analyzed: number
  }
}

export type RepoInfo = {
  owner: string
  name: string
  fullName: string
  url: string
  private: boolean
}

export type RepairAction =
  | 'CREATE_GITIGNORE'
  | 'UPDATE_GITIGNORE'
  | 'REMOVE_CACHED_FILES'
  | 'RECOMMIT_PROJECT'

export type RepairRepoEntry = {
  repo: string
  url: string
  committed: string[]
  hasGitignore: boolean
  actions: RepairAction[]
  branches?: {
    main: string
    other: string[]
  }
  hasBeenCleanedUp: boolean
  cleanedUpAt?: string
  error?: string
}

export type RepairLogEntry = {
  id: string
  created: string
  repos: RepairRepoEntry[]
  totalRepos: number
  metadata: {
    totalProblematicRepos: number
    reposWithNodeModules: number
    reposWithBuildDirs: number
    reposWithDotEnv: number
  }
}

export type RepairLog = RepairLogEntry[]

export type RepoListEntry = {
  repo: string
  url: string
  branches: {
    main: string
    other: string[]
  }
  private: boolean
  size: number
  languages: Record<string, LanguageData>
  hasNodeModules: boolean
  hasBuildDirs: boolean
  hasDotEnv: boolean
  isExtremelyLarge: boolean
  isSingleCommit: boolean
}

export type RepoList = {
  id: string
  created: string
  repos: RepoListEntry[]
  totalRepos: number
}
