import { App as NativeApp } from '@capacitor/app'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from './App'
import './design/base.css'
import { startFresh } from './lib/fresh'
import { listenForTaps } from './lib/nudges'
import { isNative } from './lib/platform'
import { keepBetweenVisits, persister, queryClient } from './lib/query'
import { startTheme } from './lib/theme'

startTheme()
startFresh(router)
listenForTaps((path) => void router.navigate(path))

if (isNative) {
  // Android's back button and gesture walk back through the app, then leave it.
  void NativeApp.addListener('backButton', ({ canGoBack }) => (canGoBack ? history.back() : void NativeApp.minimizeApp()))
  // Invite links open the app at the right place.
  void NativeApp.addListener('appUrlOpen', ({ url }) => void router.navigate(new URL(url).pathname))
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * 24 * 3600_000, buster: '2', dehydrateOptions: { shouldDehydrateQuery: keepBetweenVisits } }}>
      <MotionConfig reducedMotion="user"><RouterProvider router={router} /></MotionConfig>
    </PersistQueryClientProvider>
  </StrictMode>,
)
