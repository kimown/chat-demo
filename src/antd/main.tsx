import { createRoot } from 'react-dom/client'
import { setupTheme } from '../app/theme.js'
import { ensureKatex } from '../services/markdown/katex.js'
import '../app/theme.css'
import '../app/global.css'
import './antd.css'
import { App } from './App.js'

// 首屏渲染前同步深浅色，antd 算法读取 useTheme() 跟随同一设置
setupTheme()
ensureKatex()
createRoot(document.getElementById('root') as HTMLElement).render(<App />)
