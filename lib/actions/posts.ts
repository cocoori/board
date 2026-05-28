"use server"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { notFound, redirect } from "next/navigation"

export type PostFormState = {
  error: string | null
}

function readText(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === "string" ? value.trim() : ""
}

export async function createPostAction(
  _prevState: PostFormState,
  formData: FormData,
): Promise<PostFormState> {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/login")
  }

  const title = readText(formData, "title")
  const content = readText(formData, "content")

  if (!title || !content) {
    return { error: "Title and content are required." }
  }

  const post = await db.post.create({
    data: {
      title,
      content,
      authorId: session.user.id,
    },
  })

  revalidatePath("/dashboard")
  redirect(`/dashboard/posts/${post.id}`)
}

export async function updatePostAction(
  _prevState: PostFormState,
  formData: FormData,
): Promise<PostFormState> {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/login")
  }

  const postId = readText(formData, "postId")
  const title = readText(formData, "title")
  const content = readText(formData, "content")

  if (!postId) {
    return { error: "Missing post id." }
  }

  const existing = await db.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true },
  })

  if (!existing || existing.authorId !== session.user.id) {
    notFound()
  }

  if (!title || !content) {
    return { error: "Title and content are required." }
  }

  await db.post.update({
    where: { id: postId },
    data: { title, content },
  })

  revalidatePath("/dashboard")
  revalidatePath(`/dashboard/posts/${postId}`)
  redirect(`/dashboard/posts/${postId}`)
}

export async function deletePostAction(formData: FormData): Promise<void> {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/login")
  }

  const postId = readText(formData, "postId")
  if (!postId) {
    notFound()
  }

  const existing = await db.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true },
  })

  if (!existing || existing.authorId !== session.user.id) {
    notFound()
  }

  await db.post.delete({
    where: { id: postId },
  })

  revalidatePath("/dashboard")
  redirect("/dashboard")
}
