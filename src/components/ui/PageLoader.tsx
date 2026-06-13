import { CircleNotch } from '@phosphor-icons/react'

export function PageLoader() {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center">
      <CircleNotch weight="bold" className="h-7 w-7 animate-spin text-accent" />
    </div>
  )
}
