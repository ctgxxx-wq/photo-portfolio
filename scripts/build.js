import { build } from '../src/build.js'

try {
  await build()
} catch (e) {
  console.error('\n✖ Build failed:\n  ' + e.message + '\n')
  if (process.env.DEBUG) console.error(e.stack)
  if (process.env.GITHUB_ACTIONS) console.log(`::error::${e.message}`)
  process.exit(1)
}
