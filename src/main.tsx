import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './index.css'
import { startSync } from './lib/account.ts'
import { startReminders } from './lib/reminders.ts'
import { startUpdates } from './lib/update.ts'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

startReminders()
startSync()
startUpdates()
