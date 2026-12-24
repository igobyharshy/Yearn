import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.yearn.couples',
  appName: 'Yearn',
  webDir: 'dist',
  backgroundColor: '#fbf8fe',
  plugins: {
    Keyboard: { resizeOnFullScreen: true },
  },
}

export default config
