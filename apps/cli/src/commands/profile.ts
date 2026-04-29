import { Command } from 'commander'
import { listProfiles, loadProfile } from '../lib/profile.js'

export function registerProfileCommand(program: Command): void {
  const prof = program.command('profile').description('Manage policy profiles')

  prof
    .command('list')
    .description('List available profiles')
    .action(() => {
      const profiles = listProfiles()
      for (const p of profiles) {
        const desc = p.description ? `  — ${p.description}` : ''
        console.log(`  ${p.name}${desc}`)
      }
    })

  prof
    .command('show <name>')
    .description('Show a profile\'s policy')
    .action((name: string) => {
      const p = loadProfile(name)
      console.log(JSON.stringify(p, null, 2))
    })
}
