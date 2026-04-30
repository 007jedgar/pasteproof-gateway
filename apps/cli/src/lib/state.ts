import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'

export const STATE_DIR = process.env.PASTEPROOF_CONFIG_DIR ?? join(homedir(), '.pasteproof')
export const PROFILES_DIR = join(STATE_DIR, 'profiles')

const PID_FILE = join(STATE_DIR, 'gateway.pid')
const PORT_FILE = join(STATE_DIR, 'gateway.port')
const PROFILE_FILE = join(STATE_DIR, 'gateway.profile')

export function ensureStateDirs(): void {
  mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 })
  mkdirSync(PROFILES_DIR, { recursive: true, mode: 0o700 })
}

export function writeGatewayState(pid: number, port: number, profile: string): void {
  ensureStateDirs()
  writeFileSync(PID_FILE, String(pid))
  writeFileSync(PORT_FILE, String(port))
  writeFileSync(PROFILE_FILE, profile)
}

export function clearGatewayState(): void {
  for (const f of [PID_FILE, PORT_FILE, PROFILE_FILE]) {
    try { rmSync(f) } catch {}
  }
}

export interface GatewayState {
  pid: number
  port: number
  profile: string
  running: boolean
}

export function readGatewayState(): GatewayState | null {
  if (!existsSync(PID_FILE)) return null
  let pid: number
  let port: number
  let profile: string

  try {
    pid = Number(readFileSync(PID_FILE, 'utf8').trim())
    port = Number(readFileSync(PORT_FILE, 'utf8').trim())
    profile = readFileSync(PROFILE_FILE, 'utf8').trim()
  } catch {
    clearGatewayState()
    return null
  }

  if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(port) || port <= 0 || !profile) {
    clearGatewayState()
    return null
  }

  const running = isProcessAlive(pid)
  if (!running) {
    clearGatewayState()
    return null
  }

  return { pid, port, profile, running }
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
