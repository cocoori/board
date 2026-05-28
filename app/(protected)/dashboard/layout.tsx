import Link from "next/link"

import { auth } from "@/lib/auth"
import { logoutAction } from "@/lib/actions/auth"
import { Button } from "@/components/ui/button"
import type { ReactNode } from "react"

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode
}) {
  const session = await auth()

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-6 py-8">
      <header className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {session?.user?.email}
          </p>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Cafe Board
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              A private board for signed-in members only.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            render={<Link href="/dashboard/posts/new" />}
            nativeButton={false}
            variant="secondary"
          >
            New post
          </Button>
          <form action={logoutAction}>
            <Button type="submit" variant="outline">
              Logout
            </Button>
          </form>
        </div>
      </header>

      <main>{children}</main>
    </div>
  )
}
