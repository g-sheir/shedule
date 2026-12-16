import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { describeRelease, releaseRef, withArchive } from '../scripts/release-source.mjs'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'bud-git-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Release test',
        '-c',
        'user.email=test@example.invalid',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd: dir, encoding: 'utf8' },
    ).trim()
  const write = (file, value) => writeFileSync(join(dir, file), value)
  git('init', '-q', '-b', 'main')
  write('.gitignore', '.env\n')
  write('page', 'stable')
  git('add', 'page', '.gitignore')
  git('commit', '-qm', 'first')
  return { dir, git, write }
}

test('release rejects feature branches, develop, detached HEAD and dirty main', (t) => {
  const { dir, git, write } = fixture(t)
  for (const branch of ['develop', 'codex/sample']) {
    git('switch', '-q', '-c', branch)
    assert.throws(() => releaseRef(dir), /main/)
  }
  git('switch', '-q', '--detach')
  assert.throws(() => releaseRef(dir), /main/)
  git('switch', '-q', 'main')
  write('page', 'new')
  assert.throws(() => releaseRef(dir), /未提交/)
  git('add', 'page')
  assert.throws(() => releaseRef(dir), /未提交/)
  git('commit', '-qm', 'second')
  write('stray', 'unexpected')
  assert.throws(() => releaseRef(dir), /未提交/)
})

test('release snapshots the chosen commit, omits local secrets and cleans up on failure', (t) => {
  const { dir, git, write } = fixture(t)
  const commit = git('rev-parse', 'HEAD')
  assert.equal(describeRelease(releaseRef(dir)), commit.slice(0, 12))
  git('tag', '-a', 'v1.0.0', '-m', 'stable')
  write('.env', 'test fixture')
  const ref = releaseRef(dir)
  assert.deepEqual(ref, { commit, tag: 'v1.0.0' })
  write('page', 'new')
  git('commit', '-qam', 'second')
  let scratch
  assert.throws(
    () =>
      withArchive(dir, ref.commit, (folder) => {
        scratch = folder
        assert.equal(readFileSync(join(folder, 'page'), 'utf8'), 'stable')
        assert.equal(existsSync(join(folder, '.env')), false)
        throw Error('build failed')
      }),
    /build failed/,
  )
  assert.ok(!existsSync(scratch))
})
