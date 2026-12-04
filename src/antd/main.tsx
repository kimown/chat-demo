import { createRoot } from 'react-dom/client'
import { setupTheme } from '../app/theme.js'
import { ensureKatex } from '../services/markdown/katex.js'
import '../app/theme.css'
import '../app/global.css'
import './styles.css'
import { App } from './App.js'

setupTheme()
ensureKatex()
createRoot(document.getElementById('root') as HTMLElement).render(<App />)
