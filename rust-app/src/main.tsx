import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { installRustApi } from './rust-api'
import App from './App'
import './styles.css'
import './glass.css'

await installRustApi()
const root = document.getElementById('root')
if (!root) throw new Error('Root element #root was not found')
createRoot(root).render(<StrictMode><App /></StrictMode>)
