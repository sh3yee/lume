import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
export const DEFAULT_CHANGELOG_PATH = resolve(REPO_ROOT, 'CHANGELOG.md')

const INSTALLER_SECTION = `## 安装包

- Windows 提供 NSIS（\`.exe\`）和 MSI 安装包，应用内更新使用 NSIS。
- macOS 为 Apple Silicon 和 Intel 设备分别提供 DMG 安装包和应用更新包。
- Linux 提供 DEB、RPM 和 AppImage，AppImage 支持应用内更新。

四个平台的构建和更新清单校验完成后，安装包会发布到 GitHub。附件以发布页实际列表为准。`

const LICENSE_NOTICE = '本项目采用 PolyForm Noncommercial License 1.0.0，仅允许非商业用途。'
const FALLBACK_GITHUB_BODY = `此版本由 GitHub Actions 自动构建。\n\n${LICENSE_NOTICE}`

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function promoteHeadings(markdown) {
  let inFence = false
  return markdown
    .split('\n')
    .map((line) => {
      if (/^\s*(`{3,}|~{3,})/.test(line)) {
        inFence = !inFence
        return line
      }
      if (!inFence && /^###+\s+/.test(line)) {
        return line.slice(1)
      }
      return line
    })
    .join('\n')
}

/**
 * 从 CHANGELOG.md 提取指定版本的正文内容与对比链接。
 *
 * @param {string} version 版本号或标签（如 `0.12.0` 或 `v0.12.0`）
 * @param {{ changelogPath?: string }} [options]
 * @returns {{ notes: string, compareUrl: string | null }}
 */
export function extractReleaseNotes(version, options = {}) {
  const changelogPath = options.changelogPath ?? DEFAULT_CHANGELOG_PATH
  const normalized = String(version ?? '')
    .trim()
    .replace(/^v/i, '')
  if (!normalized || !existsSync(changelogPath)) {
    return { notes: '', compareUrl: null }
  }

  const raw = readFileSync(changelogPath, 'utf8').replace(/\r\n/g, '\n')
  const escaped = escapeRegExp(normalized)
  const headingPattern = new RegExp(`^##\\s+(?:\\[v?${escaped}\\]|v?${escaped})(?:\\s|$).*$`, 'm')
  const match = headingPattern.exec(raw)
  if (!match) {
    return { notes: '', compareUrl: null }
  }

  const afterHeading = raw.slice(match.index + match[0].length)
  const nextBoundary = /\n(?:##\s+|\[v?[^\]]+\]:\s+https?:\/\/)/.exec(afterHeading)
  const section = (nextBoundary ? afterHeading.slice(0, nextBoundary.index) : afterHeading).trim()
  const notes = section ? promoteHeadings(section) : ''

  const linkPattern = new RegExp(`^\\[v?${escaped}\\]:\\s*(\\S+)\\s*$`, 'm')
  const linkMatch = linkPattern.exec(raw)
  const compareUrl = linkMatch ? linkMatch[1] : null

  return { notes, compareUrl }
}

/**
 * 生成用于 GitHub Release 的完整中文正文（含安装包说明、对比链接与许可证声明）。
 *
 * @param {string} version 版本号或标签
 * @param {{ changelogPath?: string }} [options]
 * @returns {string}
 */
export function buildGitHubReleaseBody(version, options = {}) {
  const { notes, compareUrl } = extractReleaseNotes(version, options)
  if (!notes) {
    return FALLBACK_GITHUB_BODY
  }

  const parts = [notes, INSTALLER_SECTION]
  if (compareUrl) {
    parts.push(`[查看完整变更](${compareUrl})`)
  }
  parts.push(LICENSE_NOTICE)
  return parts.join('\n\n')
}

function runCli() {
  const args = process.argv.slice(2)
  let version = ''
  let github = false
  let outPath = ''

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--github') {
      github = true
    } else if (arg === '--out') {
      outPath = args[index + 1] ?? ''
      index += 1
    } else if (!arg.startsWith('-') && !version) {
      version = arg
    }
  }

  if (!version) {
    process.stderr.write('Usage: node scripts/release-notes.mjs <version|tag> [--github] [--out <path>]\n')
    process.exit(1)
  }

  const content = github ? buildGitHubReleaseBody(version) : extractReleaseNotes(version).notes
  if (outPath) {
    writeFileSync(outPath, `${content}\n`, 'utf8')
  } else {
    process.stdout.write(`${content}\n`)
  }
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : ''
if (invokedPath === fileURLToPath(import.meta.url)) {
  runCli()
}
