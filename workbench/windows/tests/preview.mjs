/** Exercise the packaged Node CLI, private server and isolated DSH without a company model or a WebView. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const base = dirname(fileURLToPath(import.meta.url))
const cwd = join(base, 'workbench')
const env = { PATH: dirname(process.execPath) }
for (const name of ['SystemRoot', 'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA'])
  if (process.env[name]) env[name] = process.env[name]
const child = spawn(process.execPath, ['server.mjs', '--stdio'], { cwd, env, windowsHide: true })
const finished = once(child, 'exit')
child.stderr.resume()
const lines = createInterface({ input: child.stdout })
const timeout = setTimeout(() => {
  console.error('FAIL: preview timeout')
  child.kill()
  process.exitCode = 1
}, 120_000)
const id = prefix => prefix + '-' + randomUUID().replaceAll('-', '')

try {
  assert.equal(process.versions.node, '24.24.0')
  const [line] = await Promise.race([once(lines, 'line'), finished.then(() => { throw Error('No ready message') })])
  const { type, url } = JSON.parse(line)
  assert.equal(type, 'ready')
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d{4,5}\/$/)
  const page = await readFile(join(cwd, 'dist/PaymentGo.html'), 'utf8')
  const response = await fetch(url)
  assert.equal(response.status, 200)
  const source = await response.text()
  assert.match(source, /name="pg-host" content="sdk"/)
  assert.equal(source, page.replace('name="pg-host" content="offline"', 'name="pg-host" content="sdk"'))
  const invoke = payload => fetch(url + 'runtime/run', {
    method: 'POST',
    headers: { origin: new URL(url).origin, 'content-type': 'application/json', 'x-paymentgo': 'workbench' },
    body: JSON.stringify(payload)
  })
  const first = { workspaceId: 'ws-pg-233-qa-main', sessionId: id('session') }
  const second = { workspaceId: 'ws-pg-248-qa-main', sessionId: id('session') }
  for (const target of [first, second, first]) {
    const requestId = id('req')
    const result = await invoke({ ...target, requestId, text: 'PaymentGo 运行时演练' })
    assert.equal(result.status, 200)
    const { sessionId, workspaceId, events, version, trajectory } = await result.json()
    assert.equal(sessionId, target.sessionId)
    assert.deepEqual(trajectory.filter(e => e.type === 'tool/call').map(e => e.tool),
      ['pg_requirement', target === first ? 'pg_tablet_layout' : 'pg_coverage_check'])
    const last = trajectory.filter(e => e.type === 'tool/result').at(-1)
    assert.equal(last.ok, true)
    if (target === first) {
      assert.equal(last.output.serviceSlots, 8)
      assert.equal(last.output.accepted, false)
      assert.equal(last.output.telemetry, 'UNVERIFIED')
    }
    assert.equal(workspaceId, target.workspaceId)
    assert.equal(version, '0.3.0-rc.2')
    assert.deepEqual(events.map(e => e.type), ['agent/inbox/spliced', 'turn/start', 'assistant/message', 'turn/end'])
    assert(events.every(e => e.sessionId === sessionId && e.workspaceId === workspaceId && e.requestId === requestId))
  }
  const conflict = await invoke({ ...first, workspaceId: second.workspaceId, requestId: id('req'), text: '绑定校验' })
  assert.equal(conflict.status, 409)
} finally {
  child.stdin.end('stop\n')
  try {
    const [status] = await finished
    assert.equal(status, 0)
  } finally {
    clearTimeout(timeout)
    lines.close()
  }
}
console.log('PASS: local Node, DSH 0.3.0-rc.2, HTML, 2 workspaces, 3 turns, misrouting rejected, clean stop.')
