import { releaseRef } from './release-source.mjs'

try {
  releaseRef(process.cwd())
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
