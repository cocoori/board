import { notFound, redirect } from "next/navigation"

import { PostForm } from "@/components/posts/post-form"
import { updatePostAction } from "@/lib/actions/posts"
import { auth } from "@/lib/auth"
import { getPostById } from "@/lib/posts"

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ postId: string }>
}) {
  const { postId } = await params
  const [session, post] = await Promise.all([auth(), getPostById(postId)])

  if (!session?.user?.id) {
    redirect("/login")
  }

  if (!post || post.authorId !== session.user.id) {
    notFound()
  }

  return (
    <section className="space-y-6">
      <PostForm
        action={updatePostAction}
        title="Edit post"
        submitLabel="Update"
        cancelHref={`/dashboard/posts/${post.id}`}
        postId={post.id}
        initialTitle={post.title}
        initialContent={post.content}
      />
    </section>
  )
}
