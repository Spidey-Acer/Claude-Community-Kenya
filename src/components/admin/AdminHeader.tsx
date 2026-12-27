/** The title row of an admin page. The shell's prompt line sits above it. */
export function AdminHeader({ title }: { title: string }) {
  return (
    <header className="adm-head mx-auto w-full max-w-[1600px] px-3 pt-4 md:px-6">
      <h1>{title}</h1>
    </header>
  )
}
