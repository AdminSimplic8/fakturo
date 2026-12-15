/// <reference types="vite/client" />
import type { FakturoApi } from '@shared/types'

declare global {
  interface Window {
    api: FakturoApi
  }
}

export {}
