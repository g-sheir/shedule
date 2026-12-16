import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function git(project, ...args) {
  return execFileSync('git', args, { cwd: project, encoding: 'utf8' }).trim()
}

export function releaseRef(project) {
  if (git(project, 'branch', '--show-current') !== 'main') {
    throw Error('正式版只能从本地 main 分支发布。请先合并并切换到 main。')
  }
  const commit = git(project, 'rev-parse', '--verify', 'refs/heads/main^{commit}')
  if (git(project, 'status', '--porcelain', '--untracked-files=all')) {
    throw Error('工作区有未提交的改动，请先处理后再发布。')
  }
  const tag = git(project, 'tag', '--points-at', commit, '--sort=-version:refname')
    .split('\n')
    .find((name) => /^v\d+\.\d+\.\d+$/.test(name))
  return { commit, tag: tag ?? null }
}

export function describeRelease({ commit, tag }) {
  return [tag, commit.slice(0, 12)].filter(Boolean).join(' · ')
}

// Snapshot the selected commit. Neither ignored local files nor a concurrent
// checkout should change what gets built. Keep secrets in the runtime only.
export function withArchive(project, commit, use) {
  const temp = mkdtempSync(join(tmpdir(), 'bud-source-'))
  try {
    const archive = join(temp, 'source.tar')
    git(project, 'archive', '--format=tar', '--output=' + archive, commit)
    execFileSync('tar', ['-xf', archive, '-C', temp])
    rmSync(archive)
    return use(temp)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}
