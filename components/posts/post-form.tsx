"use client"

import Link from "next/link"
import { useActionState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { PostFormState } from "@/lib/actions/posts"

const initialState: PostFormState = {
  error: null,
}

type PostFormAction = (
  prevState: PostFormState,
  formData: FormData,
) => Promise<PostFormState>

type PostFormProps = {
  action: PostFormAction
  title: string
  submitLabel: string
  cancelHref: string
  initialTitle?: string
  initialContent?: string
  postId?: string
}

export function PostForm({
  action,
  title,
  submitLabel,
  cancelHref,
  initialTitle = "",
  initialContent = "",
  postId,
}: PostFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState)

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader className="border-b">
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <form action={formAction} className="space-y-5">
          {state.error ? (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}

          {postId ? <input type="hidden" name="postId" value={postId} /> : null}

          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              name="title"
              defaultValue={initialTitle}
              placeholder="Give your post a title"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="content">Content</Label>
            <textarea
              id="content"
              name="content"
              defaultValue={initialContent}
              placeholder="Write your post content"
              required
              rows={12}
              className="min-h-56 w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : submitLabel}
            </Button>
            <Button
              render={<Link href={cancelHref} />}
              nativeButton={false}
              variant="outline"
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
