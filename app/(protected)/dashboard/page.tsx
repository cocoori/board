import { auth } from "@/lib/auth"
import { logoutAction } from "@/lib/actions/auth"
import { Button } from "@/components/ui/button"

export default async function DashboardPage() {
  const session = await auth()

  return (
    <div className="p-8">
      <div className="flex items-center justify-between border-b pb-4">
        <p className="text-sm text-muted-foreground">
          {session?.user?.email}
        </p>
        <form action={logoutAction}>
          <Button type="submit" variant="outline" size="sm">
            로그아웃
          </Button>
        </form>
      </div>
      <div className="mt-8">
        {/* 여기에 콘텐츠 추가 */}
      </div>
    </div>
  )
}
