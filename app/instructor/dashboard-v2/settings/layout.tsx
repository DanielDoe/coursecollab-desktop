"use client"

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col w-full min-w-0 overflow-x-hidden overflow-y-auto has-[[data-scroll-mode=panel]]:overflow-hidden">
      {children}
    </div>
  )
}
