import { buildApp } from './app.ts'
import { config } from './config.ts'
import { openDb } from './db.ts'

const server = buildApp(config, openDb(config.databasePath)).listen(config.port, () => {
  console.log(`Glow Group Robotics Academy on ${config.publicUrl} (port ${config.port})`)
  console.log(`Google sign-in: ${config.google ? 'on' : 'off'}. Microsoft sign-in: ${config.microsoft ? 'on' : 'off'}. Admins: ${config.adminEmails.length}.${config.devLogin ? ' TEST SIGN-IN ON.' : ''}`)
})
// Live lessons hold a line open to every screen, so a restart has to hang up. Screens ring back by themselves.
process.on('SIGTERM', () => {
  server.close(() => process.exit(0))
  server.closeIdleConnections()
  setTimeout(() => server.closeAllConnections(), 1500)
})
