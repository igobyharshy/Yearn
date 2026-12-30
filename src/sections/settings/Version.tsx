import { UpdateCard } from '@/shell/Update'

export function VersionSettings() {
  return (
    <>
      <UpdateCard always />
      <p className="body-m quiet measure">Yearn looks for a new version when you open it. Nothing is installed until you say so.</p>
    </>
  )
}
