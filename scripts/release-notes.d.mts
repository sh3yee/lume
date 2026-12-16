export declare const DEFAULT_CHANGELOG_PATH: string

export interface ReleaseNotesExtraction {
  notes: string
  compareUrl: string | null
}

export declare function extractReleaseNotes(
  version: string,
  options?: { changelogPath?: string },
): ReleaseNotesExtraction

export declare function buildGitHubReleaseBody(
  version: string,
  options?: { changelogPath?: string },
): string
