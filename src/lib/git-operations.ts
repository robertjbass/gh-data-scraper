import simpleGit, { type SimpleGit } from 'simple-git'
import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'
import chalk from 'chalk'

export type GitOperationResult = {
  success: boolean
  message: string
  diff?: string
  prUrl?: string
  error?: string
}

export class GitRepo {
  private git!: SimpleGit
  private repoPath: string
  private repoName: string

  constructor(
    private repoFullName: string,
    private workDir: string
  ) {
    this.repoName = repoFullName.split('/')[1]
    this.repoPath = path.join(workDir, this.repoName)
    // Don't initialize git here - wait until directory exists
  }

  async clone(): Promise<GitOperationResult> {
    try {
      if (fs.existsSync(this.repoPath)) {
        console.log(
          chalk.dim(
            `  Directory ${this.repoName} already exists, using existing clone...`
          )
        )
        // Update existing clone
        this.git = simpleGit(this.repoPath)
        await this.git.fetch('origin')
        const defaultBranch = await this.getDefaultBranch()
        await this.git.checkout(defaultBranch)
        await this.git.reset(['--hard', `origin/${defaultBranch}`])
      } else {
        // Fresh clone
        const parentGit = simpleGit(this.workDir)
        await parentGit.clone(
          `git@github.com:${this.repoFullName}.git`,
          this.repoName
        )
        this.git = simpleGit(this.repoPath)
      }

      return {
        success: true,
        message: `Cloned ${this.repoFullName}`,
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      // Check if error is due to repository not found (could be archived, deleted, or permission issue)
      if (errorMessage.includes('Repository not found')) {
        return {
          success: false,
          message: `Repository ${this.repoFullName} not found`,
          error: `This repository may be archived, deleted, or you may not have access. Check https://github.com/${this.repoFullName}`,
        }
      }

      return {
        success: false,
        message: `Failed to clone ${this.repoFullName}`,
        error: errorMessage,
      }
    }
  }

  async getDefaultBranch(): Promise<string> {
    try {
      const remoteInfo = await this.git.raw(['remote', 'show', 'origin'])
      const match = remoteInfo.match(/HEAD branch: (.+)/)
      return match ? match[1].trim() : 'main'
    } catch {
      return 'main'
    }
  }

  async createFeatureBranch(branchName: string): Promise<GitOperationResult> {
    try {
      // Delete local branch if exists
      try {
        await this.git.deleteLocalBranch(branchName, true)
      } catch {
        // Branch doesn't exist, that's fine
      }

      // Delete remote branch if exists
      try {
        await this.git.push('origin', `:${branchName}`)
      } catch {
        // Branch doesn't exist on remote, that's fine
      }

      // Create and checkout new branch
      await this.git.checkoutLocalBranch(branchName)

      return {
        success: true,
        message: `Created feature branch: ${branchName}`,
      }
    } catch (error) {
      return {
        success: false,
        message: `Failed to create branch ${branchName}`,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  async updateGitignore(template: string): Promise<GitOperationResult> {
    try {
      const gitignorePath = path.join(this.repoPath, '.gitignore')
      let content = template

      // If .gitignore exists, back it up and merge
      if (fs.existsSync(gitignorePath)) {
        const existing = fs.readFileSync(gitignorePath, 'utf-8')
        fs.writeFileSync(
          path.join(this.repoPath, '.gitignore.backup'),
          existing
        )

        // Merge: existing content + separator + template
        content =
          existing.trim() + '\n\n# Added by gh-data-scraper\n' + template
      }

      fs.writeFileSync(gitignorePath, content)

      return {
        success: true,
        message: 'Updated .gitignore',
      }
    } catch (error) {
      return {
        success: false,
        message: 'Failed to update .gitignore',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  async removeCachedFiles(): Promise<GitOperationResult> {
    try {
      // Stage .gitignore first
      await this.git.add('.gitignore')

      // Remove all cached files
      try {
        await this.git.raw(['rm', '-r', '--cached', '.'])
      } catch {
        // Some files might not be tracked, that's okay
      }

      // Re-add everything (respecting new .gitignore)
      await this.git.add('.')

      return {
        success: true,
        message: 'Removed cached files from tracking',
      }
    } catch (error) {
      return {
        success: false,
        message: 'Failed to remove cached files',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  async getDiff(): Promise<string> {
    try {
      const diff = await this.git.diff(['--cached'])
      return diff
    } catch {
      return ''
    }
  }

  async hasChanges(): Promise<boolean> {
    try {
      const status = await this.git.status()
      return status.staged.length > 0
    } catch {
      return false
    }
  }

  async commit(message: string): Promise<GitOperationResult> {
    try {
      const hasChanges = await this.hasChanges()
      if (!hasChanges) {
        return {
          success: true,
          message: 'No changes to commit',
        }
      }

      await this.git.commit(message)

      return {
        success: true,
        message: 'Changes committed',
      }
    } catch (error) {
      return {
        success: false,
        message: 'Failed to commit changes',
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  async push(branchName: string): Promise<GitOperationResult> {
    try {
      await this.git.push('origin', branchName, ['--set-upstream'])

      return {
        success: true,
        message: `Pushed to origin/${branchName}`,
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)

      // Check if error is due to archived repository
      if (
        errorMessage.includes('archived') ||
        errorMessage.includes('read-only')
      ) {
        return {
          success: false,
          message: `Repository ${this.repoFullName} is archived (read-only)`,
          error: `This repository is archived and cannot accept pushes. Please unarchive it at https://github.com/${this.repoFullName}/settings and try again.`,
        }
      }

      return {
        success: false,
        message: 'Failed to push changes',
        error: errorMessage,
      }
    }
  }

  getRepoPath(): string {
    return this.repoPath
  }

  getRepoName(): string {
    return this.repoName
  }
}

export function createWorkingDirectory(): string {
  const workDir = path.join(
    os.tmpdir(),
    'gh-data-scraper',
    Date.now().toString()
  )
  fs.mkdirSync(workDir, { recursive: true })
  return workDir
}

export function cleanupWorkingDirectory(workDir: string): void {
  try {
    fs.rmSync(workDir, { recursive: true, force: true })
  } catch {
    // Best effort cleanup
  }
}
