// The production process runs an immutable build, independent of Vite and npm ci.
import { execFileSync, spawnSync } from 'node:child_process'
import {
  constants,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:net'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { describeRelease, releaseRef, withArchive } from './release-source.mjs'

const project = fileURLToPath(new URL('../', import.meta.url))
const data = join(project, '.diary-data')
const label = 'local.buddiary.web'
const domain = 'gui/' + process.getuid()
const target = domain + '/' + label
const library = join(homedir(), 'Library')
const plist = join(library, 'LaunchAgents', label + '.plist')
const releases = join(library, 'Application Support', 'BudDiary', 'releases')
const logs = join(library, 'Logs', 'BudDiary')
const stdout = join(logs, 'web.log')
const stderr = join(logs, 'error.log')
const origin = 'http://127.0.0.1:3000'

function agent(directory) {
  const config = {
    Label: label,
    ProgramArguments: [
      process.execPath,
      '--env-file-if-exists=' + join(project, '.env'),
      'server/local.mjs',
    ],
    WorkingDirectory: directory,
    EnvironmentVariables: { NODE_ENV: 'production', PORT: '3000', BUD_DATA_DIR: data },
    RunAtLoad: true,
    KeepAlive: true,
    ThrottleInterval: 10,
    StandardOutPath: stdout,
    StandardErrorPath: stderr,
  }
  return execFileSync('/usr/bin/plutil', ['-convert', 'xml1', '-o', '-', '--', '-'], {
    input: JSON.stringify(config),
  })
}

function readInstalled() {
  if (!existsSync(plist)) return null
  const info = JSON.parse(execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', plist]))
  const current = info.WorkingDirectory
  if (
    info.Label !== label ||
    info.EnvironmentVariables?.BUD_DATA_DIR !== data ||
    dirname(current) !== releases ||
    !/^build-[a-zA-Z0-9]+$/.test(basename(current))
  ) {
    throw Error('已存在另一个安装，请从原项目目录管理它。')
  }
  return { current, contents: readFileSync(plist) }
}

function savePlist(contents) {
  const tmp = plist + '.' + process.pid
  writeFileSync(tmp, contents, { mode: 0o600, flag: 'wx' })
  renameSync(tmp, plist)
}

function job() {
  const result = spawnSync('/bin/launchctl', ['print', target], { encoding: 'utf8' })
  if (result.error) throw result.error
  if (result.status !== 0) return null
  return { pid: result.stdout.match(/^\s*pid = (\d+)/m)?.[1] }
}

async function healthy() {
  try {
    const health = await fetch(origin + '/healthz', { signal: AbortSignal.timeout(1500) })
    return health.ok && (await health.json()).status === 'ok'
  } catch {
    return false
  }
}

async function waitFor(check, message) {
  for (let i = 0; i < 60; i++) {
    if (await check()) return
    await delay(250)
  }
  throw Error(message)
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', (e) => (e.code === 'EADDRINUSE' ? resolve(false) : reject(e)))
    probe.listen(3000, '127.0.0.1', () => probe.close(() => resolve(true)))
  })
}

async function stop() {
  if (!job()) return
  execFileSync('/bin/launchctl', ['bootout', target])
  await waitFor(async () => !job() && (await freePort()), '服务未能及时停止，请检查 3000 端口。')
}

async function start() {
  if (!job()) {
    if (!(await freePort())) throw Error('3000 端口已被占用，请先停止占用它的进程。')
    execFileSync('/bin/launchctl', ['bootstrap', domain, plist])
  }
  await waitFor(
    async () => job()?.pid && (await healthy()),
    '健康检查超时，请运行 npm run service:logs。',
  )
  console.log('小芽时光已运行', origin, 'PID', job()?.pid)
}

function stage(source, directory) {
  const copy = (file) =>
    cpSync(join(source, file), join(directory, file), {
      recursive: true,
      mode: constants.COPYFILE_FICLONE,
    })
  for (const path of ['package.json', 'dist', 'server/local.mjs', 'server/storage.mjs', 'drizzle'])
    copy(path)
  // Copy installed runtime dependencies from the lockfile, excluding Vite and its caches.
  const { packages } = JSON.parse(readFileSync(join(source, 'package-lock.json'), 'utf8'))
  for (const [path, meta] of Object.entries(packages)) {
    if (!path || meta.dev || path.includes('/node_modules/')) continue
    if (!path.startsWith('node_modules/') || path.includes('..') || meta.link)
      throw Error('无法独立安装依赖 ' + path)
    if (meta.optional && !existsSync(join(source, path))) continue
    copy(path)
  }
  // Validate the isolated release and migrations against a throwaway SQLite database.
  execFileSync(process.execPath, [join(source, 'scripts/check-release.mjs'), directory], {
    cwd: directory,
    env: { NODE_ENV: 'production' },
    timeout: 30000,
    stdio: 'inherit',
  })
}

async function deploy(previous, dryRun = false) {
  const ref = releaseRef(project)
  console.log('正式版来源 main', describeRelease(ref))
  if (!dryRun && !previous && job()) throw Error('同名服务已加载，未覆盖。')
  if (!dryRun && !job() && !(await freePort())) throw Error('请先释放本机 3000 端口。')
  for (const dir of [dirname(plist), releases, logs])
    mkdirSync(dir, { recursive: true, mode: 0o700 })
  const next = mkdtempSync(join(releases, 'build-'))
  let switched = false
  try {
    withArchive(project, ref.commit, (source) => {
      const npm = (...args) => execFileSync('npm', args, { cwd: source, stdio: 'inherit' })
      npm('ci', '--include=dev', '--prefer-offline', '--no-audit', '--no-fund')
      npm('run', 'build')
      stage(source, next)
    })
    writeFileSync(join(next, 'release.json'), JSON.stringify(ref))
    if (dryRun) return
    if (releaseRef(project).commit !== ref.commit) throw Error('构建期间 main 已更新，请重新发布。')
    const contents = agent(next)
    if (previous) await stop()
    try {
      savePlist(contents)
      switched = true
      await start()
    } catch (error) {
      if (switched) await stop()
      if (previous) {
        savePlist(previous.contents)
        switched = false
        await start()
      } else {
        rmSync(plist, { force: true })
        switched = false
      }
      throw error
    }
  } finally {
    if (!switched) rmSync(next, { recursive: true, force: true })
  }
  if (previous) rmSync(previous.current, { recursive: true, force: true })
}

async function run(action) {
  if (process.platform !== 'darwin' || !process.getuid())
    throw Error('请以当前 macOS 登录用户运行。')
  const installed = readInstalled()
  if (action === 'check') return deploy(installed, true)
  if (action === 'install') {
    if (installed) throw Error('已经安装，发布新版本请运行 npm run service:update。')
    return deploy(null)
  }
  if (action === 'logs') {
    execFileSync('/usr/bin/tail', ['-n', '50', stdout, stderr], { stdio: 'inherit' })
    return
  }
  if (!installed) {
    if (action === 'status') return console.log('尚未安装')
    throw Error('请先运行 npm run service:install。')
  }
  switch (action) {
    case 'start':
      return start()
    case 'restart':
      await stop()
      return start()
    case 'stop':
      await stop()
      return console.log('已停止，登录 macOS 后会再次启动。')
    case 'status': {
      const state = job()
      if (!state) return console.log('已安装，当前已停止')
      if (!state.pid || !(await healthy())) throw Error('服务未就绪，请检查 npm run service:logs。')
      const metadata = join(installed.current, 'release.json')
      const version = existsSync(metadata)
        ? describeRelease(JSON.parse(readFileSync(metadata, 'utf8')))
        : basename(installed.current)
      console.log('运行正常，数据库可读', origin, 'PID', state.pid, version)
      return
    }
    case 'update':
      return deploy(installed)
    case 'uninstall':
      await stop()
      rmSync(plist)
      rmSync(installed.current, { recursive: true, force: true })
      return console.log('已卸载，原有资料、照片和日志均已保留。')
    default:
      throw Error('不支持的服务命令')
  }
}
run(process.argv[2]).catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
