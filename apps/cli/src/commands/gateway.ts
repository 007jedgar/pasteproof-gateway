import { spawn } from 'child_process'
import { fileURLToPath } from 'url'
import { join, resolve } from 'path'
import { Command } from 'commander'
import {
  clearGatewayState,
  readGatewayState,
  writeGatewayState,
} from '../lib/state.js'
import { ensureDefaultProfiles } from '../lib/profile.js'

const CLI_DIR = fileURLToPath(new URL('..', import.meta.url))
const GATEWAY_ROOT = resolve(CLI_DIR, '../../gateway')
const GATEWAY_SCRIPT = join(GATEWAY_ROOT, 'src', 'index.ts')
const TSX_BIN = join(GATEWAY_ROOT, 'node_modules', '.bin', 'tsx')

export async function startGateway(
  port: number,
  profile: string,
  foreground: boolean
): Promise<void> {
  const existing = readGatewayState()
  if (existing) {
    console.log(`Gateway already running (PID ${existing.pid}, port ${existing.port}, profile: ${existing.profile})`)
    return
  }

  ensureDefaultProfiles()

  const env = {
    ...process.env,
    PORT: String(port),
    PASTEPROOF_PROFILE: profile,
  }

  if (foreground) {
    const child = spawn(TSX_BIN, [GATEWAY_SCRIPT], { env, stdio: 'inherit' })
    child.on('exit', (code) => process.exit(code ?? 0))
    return
  }

  const child = spawn(TSX_BIN, [GATEWAY_SCRIPT], {
    env,
    stdio: ['ignore', 'ignore', 'ignore'],
    detached: true,
  })

  // Wait briefly for the gateway to start accepting connections
  try {
    await waitForHealth(port, 5000)
  } catch (err) {
    if (child.pid) {
      try {
        process.kill(child.pid, 'SIGTERM')
      } catch {}
    }
    throw err
  }

  writeGatewayState(child.pid!, port, profile)
  child.unref()

  console.log(`Gateway started (PID ${child.pid}, port ${port}, profile: ${profile})`)
}

export async function stopGateway(): Promise<void> {
  const state = readGatewayState()
  if (!state) {
    console.log('Gateway is not running.')
    return
  }
  try {
    process.kill(state.pid, 'SIGTERM')
    clearGatewayState()
    console.log(`Gateway stopped (PID ${state.pid})`)
  } catch (err) {
    console.error(`Failed to stop gateway: ${err}`)
    clearGatewayState()
  }
}

export function statusGateway(): void {
  const state = readGatewayState()
  if (!state) {
    console.log('Gateway: stopped')
    return
  }
  console.log(`Gateway: running`)
  console.log(`  PID:     ${state.pid}`)
  console.log(`  Port:    ${state.port}`)
  console.log(`  Profile: ${state.profile}`)
  console.log(`  URL:     http://localhost:${state.port}`)
}

async function waitForHealth(port: number, timeoutMs: number): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://localhost:${port}/health`)
      if (res.ok) return
    } catch {}
    await sleep(200)
  }
  throw new Error(`Gateway did not start within ${timeoutMs}ms`)
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

export function registerGatewayCommand(program: Command): void {
  const gateway = program.command('gateway').description('Manage the Pasteproof gateway process')

  gateway
    .command('start')
    .description('Start the gateway')
    .option('-p, --port <port>', 'Port to listen on', '8787')
    .option('--profile <name>', 'Policy profile to load', 'default')
    .option('--foreground', 'Run in foreground (do not detach)', false)
    .action(async (opts) => {
      await startGateway(Number(opts.port), opts.profile, opts.foreground)
    })

  gateway
    .command('stop')
    .description('Stop the gateway')
    .action(async () => { await stopGateway() })

  gateway
    .command('status')
    .description('Show gateway status')
    .action(() => { statusGateway() })
}
