// Surveille la CI d'une PR, de 2 façons :
//   hook PostToolUse (JSON sur stdin) : après un `gh pr create`, réveille Claude (exit 2) si la CI est rouge ;
//   `node watch-ci.mjs <url> <sha> <secondes>` : attend le résultat du commit <sha> et affiche green, red ou timeout.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { setTimeout as sleep } from 'node:timers/promises'

const POLL_MS = 15_000
const RED = ['FAILURE', 'ERROR', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED', 'STARTUP_FAILURE']

function readPr(url) {
  const json = execFileSync('gh', ['pr', 'view', url, '--json', 'headRefOid,statusCheckRollup'], {
    encoding: 'utf8',
  })
  return JSON.parse(json)
}

// Un CheckRun porte `status` + `conclusion`, un StatusContext porte `state`.
function verdict(checks) {
  if (checks.length === 0) return 'pending'
  const results = checks.map((check) => check.conclusion || check.state || '')
  if (results.some((result) => RED.includes(result))) return 'red'
  const done = results.every((result) => result && result !== 'PENDING' && result !== 'EXPECTED')
  return done ? 'green' : 'pending'
}

async function waitForCi(url, sha, seconds) {
  const deadline = Date.now() + seconds * 1000
  while (Date.now() < deadline) {
    try {
      const pr = readPr(url)
      // Juste après un push, GitHub peut encore renvoyer les checks du commit précédent.
      if (!sha || pr.headRefOid === sha) {
        const result = verdict(pr.statusCheckRollup ?? [])
        if (result !== 'pending') return result
      }
    } catch {
      // Panne passagère de GitHub : on réessaie jusqu'à l'échéance.
    }
    await sleep(Math.min(POLL_MS, Math.max(0, deadline - Date.now())))
  }
  return 'timeout'
}

async function runAsHook() {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  if (!/\bgh\s+pr\s+create\b/.test(input.tool_input?.command ?? '')) return
  const url = JSON.stringify(input.tool_response ?? '').match(
    /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/,
  )?.[0]
  if (!url || (await waitForCi(url, null, 1200)) !== 'red') return

  const deadline = Math.floor(Date.now() / 1000) + 15 * 60
  process.stderr.write(
    `La CI de la PR ${url} est rouge (repo : ${input.cwd}). Lance maintenant le skill fix-ci ` +
      `avec cette URL et l'échéance ${deadline} (secondes Unix), sans attendre l'utilisateur.\n`,
  )
  process.exitCode = 2
}

const [url, sha, seconds] = process.argv.slice(2)
if (url) process.stdout.write(`${await waitForCi(url, sha, Number(seconds))}\n`)
else await runAsHook()
