import Link from "next/link"
import { notFound } from "next/navigation"

import { auth } from "@/lib/auth"
import { deletePostAction } from "@/lib/actions/posts"
import { getPostById } from "@/lib/posts"
import { Button } from "@/components/ui/button"

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ postId: string }>
}) {
  const { postId } = await params
  const [session, post] = await Promise.all([auth(), getPostById(postId)])

  if (!post) {
    notFound()
  }

  const isAuthor = session?.user?.id === post.authorId
  const authorName = post.author.name ?? post.author.email

  return (
    <article className="space-y-6 rounded-2xl border bg-card p-6">
      <header className="space-y-3 border-b pb-5">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{authorName}</span>
          <span aria-hidden="true">-</span>
          <span>{formatDate(post.createdAt)}</span>
          <span aria-hidden="true">-</span>
          <span>Updated {formatDate(post.updatedAt)}</span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">{post.title}</h1>
      </header>

      <div className="whitespace-pre-wrap text-sm leading-7 text-foreground">
        {post.content}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          render={<Link href="/dashboard" />}
          nativeButton={false}
          variant="secondary"
        >
          Back to board
        </Button>

        {isAuthor ? (
          <>
            <Button
              render={<Link href={`/dashboard/posts/${post.id}/edit`} />}
              nativeButton={false}
            >
              Edit
            </Button>
            <form action={deletePostAction}>
              <input type="hidden" name="postId" value={post.id} />
              <Button type="submit" variant="destructive">
                Delete
              </Button>
            </form>
          </>
        ) : null}
      </div>
    </article>
  )
}
