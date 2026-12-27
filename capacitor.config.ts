import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.yearn.couples',
  appName: 'Yearn',
  webDir: 'dist',
  backgroundColor: '#fff0f1',
  plugins: {
    Keyboard: { resizeOnFullScreen: true },
    // Shown while the app is open too. The server only sends then when nobody is looking, or as the test.
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] },
  },
}

export default config
