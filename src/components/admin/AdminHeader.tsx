import { auth } from "@/auth"

export async function AdminHeader({ title }: { title: string }) {
  const session = await auth()
  const user = session?.user as { name?: string; email?: string; role?: string } | undefined
  const initial = user?.name?.charAt(0).toUpperCase() ?? "A"

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-[var(--border)] bg-bg pl-6 pr-4">
      <h1 className="min-w-0 truncate text-[14px] font-medium tracking-normal text-fg">{title}</h1>
      {user && (
        <div className="ml-auto flex items-center gap-2.5">
          <div className="hidden text-right sm:block">
            <div className="text-[14px] leading-4 text-fg">{user.name}</div>
            <div className="text-[12px] leading-4 text-fg-subtle">{user.role?.replaceAll("_", " ").toLowerCase()}</div>
          </div>
          <div className="grid size-8 place-items-center rounded-full bg-raised text-[13px] font-medium text-fg shadow-[var(--shadow-control)]">
            {initial}
          </div>
        </div>
      )}
    </header>
  )
}
