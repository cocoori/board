import { redirect } from "next/navigation"

import { PostForm } from "@/components/posts/post-form"
import { createPostAction } from "@/lib/actions/posts"
import { auth } from "@/lib/auth"

export default async function NewPostPage() {
  const session = await auth()

  if (!session?.user?.id) {
    redirect("/login")
  }

  return (
    <section className="space-y-6">
      <PostForm
        action={createPostAction}
        title="Write a new post"
        submitLabel="Publish"
        cancelHref="/dashboard"
      />
    </section>
  )
}
