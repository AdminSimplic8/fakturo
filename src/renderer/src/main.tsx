import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import '@fontsource-variable/inter'
import './styles.css'
import { StoreProvider } from './lib/store'
import { FeedbackProvider } from './components/feedback'
import { App } from './App'

document.documentElement.dataset.platform = window.api.platform

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <FeedbackProvider>
          <App />
        </FeedbackProvider>
      </StoreProvider>
    </MotionConfig>
  </StrictMode>
)
