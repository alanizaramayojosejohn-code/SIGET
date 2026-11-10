import type { vSpotlight } from './spotlight'

declare module 'vue' {
  interface GlobalDirectives {
    vSpotlight: typeof vSpotlight
  }
}

export {}
