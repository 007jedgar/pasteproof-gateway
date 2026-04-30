import { spawn } from 'child_process'
import { Command } from 'commander'
import { readGatewayState } from '../lib/state.js'
import { startGateway } from './gateway.js'

const DEFAULT_PORT = 8787

export function registerClaudeCommand(program: Command): void {
  program
    .command('claude')
    .description('Launch Claude Code through the Pasteproof gateway')
    .option('--profile <name>', 'Policy profile', 'default')
    .option('-p, --port <port>', 'Gateway port (auto-start if not running)', String(DEFAULT_PORT))
    .action(async (opts) => {
      let state = readGatewayState()

      if (!state) {
        const port = Number(opts.port)
        console.log(`Starting gateway on port ${port} with profile "${opts.profile}"…`)
        await startGateway(port, opts.profile, false)
        state = readGatewayState()
        if (!state) {
          throw new Error('Gateway failed to start; no running gateway state was found.')
        }
      } else if (state.profile !== opts.profile) {
        console.warn(
          `Warning: gateway running with profile "${state.profile}", not "${opts.profile}". ` +
          `Run "pasteproof gateway stop" then retry to switch profiles.`
        )
      }

      const baseUrl = `http://localhost:${state.port}`
      console.log(`Launching Claude with ANTHROPIC_BASE_URL=${baseUrl}`)

      const child = spawn('claude', [], {
        env: {
          ...process.env,
          ANTHROPIC_BASE_URL: baseUrl,
        },
        stdio: 'inherit',
      })

      child.on('exit', (code) => process.exit(code ?? 0))
    })
}
