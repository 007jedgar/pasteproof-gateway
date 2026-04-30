import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import {
  ensureDefaultProfiles as ensureSharedDefaultProfiles,
  normalizeProfile,
  type Profile,
} from '@pasteproof/core'
import { PROFILES_DIR, ensureStateDirs } from './state.js'

export function ensureDefaultProfiles(): void {
  ensureStateDirs()
  ensureSharedDefaultProfiles(PROFILES_DIR)
}

export function loadProfile(name: string): Profile {
  const path = join(PROFILES_DIR, `${name}.json`)
  if (!existsSync(path)) {
    throw new Error(`Profile "${name}" not found. Run: pasteproof profile list`)
  }
  return normalizeProfile(JSON.parse(readFileSync(path, 'utf8')), name)
}

export function listProfiles(): Profile[] {
  ensureStateDirs()
  ensureDefaultProfiles()
  return readdirSync(PROFILES_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => normalizeProfile(JSON.parse(readFileSync(join(PROFILES_DIR, f), 'utf8')), f.replace(/\.json$/, '')))
}

export type { Profile }
