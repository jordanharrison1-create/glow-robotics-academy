import { buildApp } from './app.ts'
import { startBackups } from './backup.ts'
import { config } from './config.ts'
import { openDb } from './db.ts'
import { mailer } from './mail.ts'

const db = openDb(config.databasePath), mail = mailer(config)
startBackups(config, db, (why) => void mail({ subject: 'The Academy backup failed', text: `An hourly backup did not work: ${why}.\n\nThe site is still running. Look at this today.` }))
const server = buildApp(config, db).listen(config.port, () => {
  console.log(`Robotics & Coding Academy on ${config.publicUrl} (port ${config.port})`)
  console.log(`Google sign-in: ${config.google ? 'on' : 'off'}. Microsoft sign-in: ${config.microsoft ? 'on' : 'off'}. Admins: ${config.adminEmails.length}. Alerts by email: ${config.mail ? 'on' : 'off'}. Backups: ${config.backupDir ? `hourly${config.offsite ? ', and to outside storage' : ''}` : 'off'}.${config.devLogin ? ' TEST SIGN-IN ON.' : ''}`)
})
// Live lessons hold a line open to every screen, so a restart has to hang up. Screens ring back by themselves.
process.on('SIGTERM', () => {
  server.close(() => process.exit(0))
  server.closeIdleConnections()
  setTimeout(() => server.closeAllConnections(), 1500)
})
