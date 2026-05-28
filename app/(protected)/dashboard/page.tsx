import Link from "next/link"

import { getBoardPosts } from "@/lib/posts"
import { Button } from "@/components/ui/button"

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

export default async function DashboardPage() {
  const posts = await getBoardPosts()

  return (
    <section className="space-y-6">
      {posts.length === 0 ? (
        <div className="rounded-2xl border p-8 text-center">
          <h2 className="text-xl font-semibold">No posts yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Be the first to start a discussion.
          </p>
          <Button
            render={<Link href="/dashboard/posts/new" />}
            nativeButton={false}
            className="mt-4"
          >
            Write the first post
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {posts.map((post) => {
            const authorName = post.author.name ?? post.author.email

            return (
              <Link
                key={post.id}
                href={`/dashboard/posts/${post.id}`}
                className="rounded-2xl border bg-card p-5 transition-colors hover:bg-muted/40"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-2">
                    <h2 className="text-lg font-semibold">{post.title}</h2>
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {post.content}
                    </p>
                  </div>
                  <div className="text-sm text-muted-foreground md:text-right">
                    <div>{authorName}</div>
                    <div>{formatDate(post.createdAt)}</div>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
