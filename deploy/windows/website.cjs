// Runs the website for the scheduled task that website-online.ps1 makes: the
// same as `next start`, with what it prints kept in a file, since a task has
// no window to show it in.
//
//   node deploy/windows/website.cjs <log file> <port>
const fs = require('node:fs')
const path = require('node:path')

const [logFile, port] = process.argv.slice(2)
if (fs.existsSync(logFile) && fs.statSync(logFile).size > 5 * 1024 * 1024) fs.renameSync(logFile, `${logFile}.old`)
const log = fs.openSync(logFile, 'a')
const write = (chunk, encoding, done) => {
  fs.writeSync(log, chunk)
  const after = typeof encoding === 'function' ? encoding : done
  if (after) after()
  return true
}
process.stdout.write = write
process.stderr.write = write
process.on('uncaughtExceptionMonitor', (err) => write(`${err.stack || err}\n`))
write(`\n[${new Date().toISOString()}] Starting the website\n`)

const site = path.join(__dirname, '..', '..')
process.chdir(site)
const next = path.join(site, 'node_modules', 'next', 'dist', 'bin', 'next')
// Only for this computer: visitors come through Caddy, with https.
process.argv = [process.argv[0], next, 'start', '-p', port, '-H', '127.0.0.1']
require(next)
