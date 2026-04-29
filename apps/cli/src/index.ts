#!/usr/bin/env node
import { Command } from 'commander'
import { registerGatewayCommand } from './commands/gateway.js'
import { registerClaudeCommand } from './commands/claude.js'
import { registerProfileCommand } from './commands/profile.js'
import { statusGateway } from './commands/gateway.js'

const program = new Command()
  .name('pasteproof')
  .description('Self-hosted LLM privacy gateway for Claude')
  .version('0.1.0')
  .enablePositionalOptions()

registerGatewayCommand(program)
registerClaudeCommand(program)
registerProfileCommand(program)

// Shorthand: `pasteproof status` === `pasteproof gateway status`
program
  .command('status')
  .description('Show gateway status')
  .action(() => { statusGateway() })

program.parse()
