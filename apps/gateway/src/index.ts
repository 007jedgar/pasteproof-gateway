import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { proxyMessages } from './proxy.js'
import { closeVault, config } from './pipeline.js'

const app = new Hono()

app.post('/v1/messages', proxyMessages)
app.get('/health', (c) => c.json({ status: 'ok', profile: config.profileName }))

const port = Number(process.env.PORT ?? 8787)

const server = serve({ fetch: app.fetch, port }, () => {
  console.log(`Pasteproof gateway → http://localhost:${port} [profile: ${config.profileName}]`)
})

function shutdown(signal: NodeJS.Signals): void {
  closeVault()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 1000).unref()
}

process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
process.once('exit', closeVault)
