import { useMutation } from '@tanstack/react-query'
import { haptic } from '@/lib/haptics'
import { turnOn } from '@/lib/nudges'
import { snack } from '@/ui'

/** Asks for permission and says how it went. */
export const useTurnOn = () => useMutation({
  mutationFn: turnOn,
  onSuccess: (state) => {
    if (state === 'on') { haptic.success(); snack('Notifications are on.') }
    if (state === 'blocked') snack('Notifications stay off. You can change that in Settings.')
  },
  onError: (e) => snack(e.message),
})
