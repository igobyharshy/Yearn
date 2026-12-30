import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.yearn.couples',
  appName: 'Yearn',
  webDir: 'dist',
  backgroundColor: '#ffeef3',
  // Only scripts/test-update-build.sh sets this, to look inside the app on an emulator.
  android: { webContentsDebuggingEnabled: process.env.YEARN_INSPECT ? true : undefined },
  plugins: {
    Keyboard: { resizeOnFullScreen: true },
    // Shown while the app is open too. The server only sends then when nobody is looking, or as the test.
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] },
  },
}

export default config
