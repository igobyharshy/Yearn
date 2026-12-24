import { prettyKeys } from '@/shell/Palette'
import { sections } from '../nav'
import { Group } from './index'
import styles from './settings.module.css'

const KEYS: { where: string; keys: [string, string][] }[] = [
  { where: 'Everywhere', keys: [['mod+k', 'Search or jump to anything'], ['mod+b', 'Show or hide the sidebar'], ['mod+enter', 'Send an answer'], ...sections.map((s, i): [string, string] => [`alt+${i + 1}`, `Go to ${s.label}`])] },
  { where: 'Talk', keys: [['j', 'Next conversation'], ['k', 'Previous conversation'], ['/', 'Search conversations']] },
  { where: 'Plans', keys: [['n', 'New to-do'], ['d', 'New date']] },
  { where: 'Us', keys: [['n', 'New memory'], ['c', 'Weekly check-in']] },
  { where: 'Repair', keys: [['n', 'Sort something out']] },
]

export function ShortcutSettings() {
  return KEYS.map(({ where, keys }) => (
    <Group key={where} title={where}>
      <dl className={styles.keys}>{keys.map(([k, does]) => <div key={k}><dt>{does}</dt><dd><kbd>{prettyKeys(k)}</kbd></dd></div>)}</dl>
    </Group>
  ))
}
