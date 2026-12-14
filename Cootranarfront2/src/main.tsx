import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fuentes e íconos empaquetados localmente (compatible con Web y Desktop Offline-First)
import '@fontsource/public-sans/400.css'
import '@fontsource/public-sans/500.css'
import '@fontsource/public-sans/600.css'
import '@fontsource/public-sans/700.css'
import '@fontsource/plus-jakarta-sans/400.css'
import '@fontsource/plus-jakarta-sans/500.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import '@fontsource/plus-jakarta-sans/800.css'
import '@fontsource/hanken-grotesk/400.css'
import '@fontsource/hanken-grotesk/500.css'
import '@fontsource/hanken-grotesk/600.css'
import '@fontsource/hanken-grotesk/700.css'
import 'material-symbols/outlined.css'
import './index.css'
import App from './App.tsx'
import { activarBloqueoInspeccion } from './shared/utils/bloqueoInspeccion'

activarBloqueoInspeccion()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
