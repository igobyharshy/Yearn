// Updates Yearn on a running emulator, from inside the app: node scripts/test-update.mjs <folder from test-update-build.sh>
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const APP = 'app.yearn.couples'
const folder = process.argv[2]
/** An emulator without hardware support is many times slower: SLOW=10 waits ten times as long. */
const SLOW = Number(process.env.SLOW ?? 1)
mkdirSync('shots', { recursive: true })
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 })
const shell = (command) => adb('shell', command)
const shot = (name) => writeFileSync(`shots/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }))
const sdk = Number(shell('getprop ro.build.version.sdk'))
const installed = () => shell(`dumpsys package ${APP}`).match(/versionName=(\S+)/)?.[1]
const step = (text) => console.log(`\n== ${text}`)

async function until(what, look, seconds = 60) {
  const end = Date.now() + seconds * 1000 * SLOW
  let last
  while (Date.now() < end) {
    try { last = await look(); if (last) return last } catch (e) { last = e.message }
    await sleep(500)
  }
  shot('stuck')
  console.log('In front:', inFront())
  console.log('The app says:', await view().catch((e) => e.message))
  console.log('The app asked the server for:', readFileSync(asks, 'utf8').split('\n').slice(-10).join('\n'))
  try { shell('uiautomator dump /sdcard/ui.xml'); console.log('On the screen:', [...shell('cat /sdcard/ui.xml').matchAll(/text="([^"]+)"/g)].map((m) => m[1]).slice(0, 40)) } catch { /* nothing to read */ }
  console.log(shell('logcat -d -t 3000').split('\n').filter((l) => /AndroidRuntime|PackageInstaller|PackageManager|Capacitor|yearn/i.test(l)).slice(-40).join('\n'))
  throw new Error(`Waited ${seconds} s for: ${what}. Last: ${JSON.stringify(last)}`)
}

// The place updates come from: a folder with a server of its own, because the commands to the phone block this process.
const shelf = mkdtempSync(join(tmpdir(), 'updates-'))
const asks = join(mkdtempSync(join(tmpdir(), 'asks-')), 'log')
const server = spawn('python3', ['-u', '-m', 'http.server', '8123', '-d', shelf], { stdio: ['ignore', 'ignore', openSync(asks, 'w')] })
process.on('exit', () => server.kill())
server.on('exit', () => { throw new Error('The update server stopped. Is something else using port 8123?') })
const offers = (file, change = {}) => {
  const bytes = readFileSync(`${folder}/${file}`)
  writeFileSync(join(shelf, 'Yearn-0.9.1.apk'), bytes)
  writeFileSync(join(shelf, 'android.json'), JSON.stringify({ versionCode: 901, versionName: '0.9.1', apk: 'Yearn-0.9.1.apk', size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), ...change }))
}

/** Asks the updater inside the app, the way its own screen does. */
async function app(method) {
  const pid = shell(`pidof ${APP}`).trim()
  adb('forward', 'tcp:9223', `localabstract:webview_devtools_remote_${pid}`)
  const [page] = await (await fetch('http://127.0.0.1:9223/json')).json()
  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no })
  const answer = new Promise((ok) => { socket.onmessage = (m) => ok(JSON.parse(m.data)) })
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { awaitPromise: true, returnByValue: true, expression: `Capacitor.nativePromise('Update', '${method}', {})` } }))
  const { result } = await answer
  socket.close()
  assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails))
  return result.result.value
}
const view = () => app('view')
const open = () => shell(`am start -n ${APP}/.MainActivity`)
const inFront = () => shell('dumpsys activity activities').match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*/)?.[0] ?? ''

/** Says yes to "Update this app?", when Android asks. */
function sayYes() {
  shell('uiautomator dump /sdcard/ui.xml')
  const button = shell('cat /sdcard/ui.xml').match(/text="(?:Update|UPDATE|Install|INSTALL)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
  if (!button) return false
  shot('android-asks')
  const [x1, y1, x2, y2] = button.slice(1).map(Number)
  shell(`input tap ${(x1 + x2) / 2} ${(y1 + y2) / 2}`)
  return true
}

step(`Android API ${sdk}: a version signed with the private key installs over one signed with the test key`)
adb('install', `${folder}/test-key-0.9.0.apk`)
open()
adb('install', '-r', `${folder}/0.9.0.apk`)
if (sdk >= 33) shell(`pm grant ${APP} android.permission.POST_NOTIFICATIONS`)

step('The app finds the newer version by itself')
offers('0.9.1.apk')
// A phone that has only just started has no network for a moment.
await until('the network', () => shell('echo | nc -w 2 10.0.2.2 8123 > /dev/null 2>&1 && echo yes || true').includes('yes'))
open()
const found = await until('the offer', async () => { const v = await view(); return v.latest && v })
assert.equal(found.version, '0.9.0')
assert.equal(found.latest.version, '0.9.1')
assert.equal(found.allowed, false)
await app('install')
assert.equal((await view()).state, 'idle', 'nothing starts before Android allows it')

step('A file that is not what was promised is thrown away')
offers('0.9.1.apk', { sha256: '0'.repeat(64) })
shell(`appops set ${APP} REQUEST_INSTALL_PACKAGES allow`)
// Android 11 and older close an app when its permission to install changes.
await sleep(2000 * SLOW)
open()
await until('the app', view)
await app('check')
await until('the check', async () => (await view()).state === 'idle')
await app('install')
assert.equal((await until('the refusal', async () => { const v = await view(); return v.state === 'failed' && v })).problem, 'download')

// stranger.apk is made with the test key, which is public, and a private key that is not Yearn's. Android 12 and older go by
// the test key alone and would accept it (docs/OPERATIONS.md). unknown.apk is made without the test key.
for (const file of sdk >= 33 ? ['stranger.apk', 'unknown.apk'] : ['unknown.apk']) {
  step(`An APK from someone else is refused by Android: ${file}`)
  offers(file)
  await app('check')
  await until('the check', async () => (await view()).state === 'idle')
  await app('install')
  const refused = await until('the refusal', async () => { sayYes(); const v = await view(); return v.state === 'failed' && v })
  console.log(refused)
  assert.equal(refused.problem, 'install')
  assert.equal(installed(), '0.9.0')
}

step('The update carries on by itself after a visit to Android\'s settings')
offers('0.9.1.apk')
shell(`appops set ${APP} REQUEST_INSTALL_PACKAGES default`)
shell(`am force-stop ${APP}`)
open()
await until('the offer', async () => (await view()).latest)
await app('allow')
await until('the settings', () => /settings/i.test(inFront()))
await sleep(1500 * SLOW)
shot('android-settings')
shell(`appops set ${APP} REQUEST_INSTALL_PACKAGES allow`)
shell('input keyevent BACK')
let asked = false
await until('version 0.9.1', () => { if (installed() === '0.9.1') return true; asked = sayYes() || asked; return false }, 120)
console.log(asked ? 'Android asked first' : 'Android did not ask')

step('It offers the way back, and opens as the new version')
if (sdk >= 33) await until('the notification', () => shell('dumpsys notification --noredact').includes('Yearn 0.9.1 is installed'))
await sleep(1000 * SLOW)
shell('cmd statusbar expand-notifications'); await sleep(1500 * SLOW); shot('notification'); shell('cmd statusbar collapse')
open()
const after = await until('the new version', async () => { const v = await view(); return v.state === 'idle' && v })
assert.equal(after.version, '0.9.1')
assert.equal(after.latest, undefined)

if (sdk >= 33) {
  step('The test key alone can no longer replace it')
  assert.throws(() => execFileSync('adb', ['install', '-r', `${folder}/test-key-0.9.1.apk`], { stdio: 'pipe' }))
  console.log('refused')
}
console.log('\nAll good.')
process.exit(0)
