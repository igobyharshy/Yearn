import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { isNative } from './platform'

/** Small physical confirmations on phones. Silent everywhere else. */
export const haptic = {
  tap: () => void (isNative && Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})),
  select: () => void (isNative && Haptics.selectionChanged().catch(() => {})),
  success: () => void (isNative && Haptics.notification({ type: NotificationType.Success }).catch(() => {})),
}
