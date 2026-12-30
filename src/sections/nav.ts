import type { ComponentType, SVGProps } from 'react'
import Explore from '~icons/material-symbols/explore-outline-rounded'
import ExploreOn from '~icons/material-symbols/explore-rounded'
import Us from '~icons/material-symbols/favorite-outline-rounded'
import UsOn from '~icons/material-symbols/favorite-rounded'
import Talk from '~icons/material-symbols/forum-outline-rounded'
import TalkOn from '~icons/material-symbols/forum-rounded'
import Repair from '~icons/material-symbols/handshake-outline-rounded'
import RepairOn from '~icons/material-symbols/handshake-rounded'
import Plans from '~icons/material-symbols/event-available-outline-rounded'
import PlansOn from '~icons/material-symbols/event-available-rounded'
import Settings from '~icons/material-symbols/settings-outline-rounded'
import SettingsOn from '~icons/material-symbols/settings-rounded'
import Today from '~icons/material-symbols/light-mode-outline-rounded'
import TodayOn from '~icons/material-symbols/light-mode-rounded'

type Icon = ComponentType<SVGProps<SVGSVGElement>>
export interface Section {
  path: string
  label: string
  /** One line for the command palette and tooltips. */
  about: string
  icon: Icon
  iconOn: Icon
  /** Five fit in the phone's navigation bar. The rest are reached from the top bar. */
  inPhoneBar: boolean
  /** Tabs with an address of their own. They are part of the section, so the phone keeps its bar there. */
  tabs?: string[]
}

export const sections: Section[] = [
  { path: '/today', label: 'Today', about: "Today's question and what needs you", icon: Today, iconOn: TodayOn, inPhoneBar: true },
  { path: '/talk', label: 'Talk', about: 'Every conversation, and whose turn it is', icon: Talk, iconOn: TalkOn, inPhoneBar: true },
  { path: '/explore', label: 'Explore', about: 'Questions, quizzes and games', icon: Explore, iconOn: ExploreOn, inPhoneBar: true },
  { path: '/plans', label: 'Plans', about: 'Shared to-dos, dates and free time', icon: Plans, iconOn: PlansOn, inPhoneBar: true, tabs: ['dates', 'free'] },
  { path: '/us', label: 'Us', about: 'Memories, wishes, the weekly check-in and your pets', icon: Us, iconOn: UsOn, inPhoneBar: true, tabs: ['wishes', 'check-in', 'pets'] },
  { path: '/repair', label: 'Repair', about: 'A calm way through a disagreement', icon: Repair, iconOn: RepairOn, inPhoneBar: false },
  { path: '/settings', label: 'Settings', about: 'You, your couple, topics and privacy', icon: Settings, iconOn: SettingsOn, inPhoneBar: false },
]

/** True on a screen opened from a section, such as one conversation. A phone shows it full height, with a back arrow. */
export function isInside(pathname: string): boolean {
  const [section, inside] = pathname.split('/').filter(Boolean)
  return !!inside && !sections.find((s) => s.path === `/${section}`)?.tabs?.includes(inside)
}
