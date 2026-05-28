# Cafe Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a private cafe board where authenticated users can list, create, edit, and delete posts, with author-only control over updates and deletions.

**Architecture:** Keep the existing protected route group as the access boundary. Put read logic in Server Components, write logic in Server Actions, and isolate board queries in `lib/posts.ts` so pages stay thin. Add a shared client form for create/edit flows and extend the Auth.js session with `user.id` so ownership checks are reliable.

**Tech Stack:** Next.js 16 App Router, React 19, Auth.js v5 beta, Prisma 7, PostgreSQL, Tailwind CSS 4, shadcn/ui, Server Actions, `revalidatePath`, `notFound`

---

## File Map

| File | Responsibility |
|------|----------------|
| `prisma/schema.prisma` | Add `Post` model and `User.posts` relation |
| `prisma/seed.ts` | Seed one or more sample posts for the test user |
| `lib/auth.ts` | Expose `session.user.id` through an Auth.js session callback |
| `types/next-auth.d.ts` | Type augmentation for `session.user.id` |
| `lib/posts.ts` | Read helpers for list/detail queries |
| `lib/actions/posts.ts` | Create, update, and delete Server Actions |
| `components/posts/post-form.tsx` | Shared client form for create/edit |
| `app/(protected)/dashboard/layout.tsx` | Board shell with header, CTA, and logout |
| `app/(protected)/dashboard/loading.tsx` | Loading skeleton for board navigation |
| `app/(protected)/dashboard/page.tsx` | Board home / post list |
| `app/(protected)/dashboard/posts/new/page.tsx` | New post page |
| `app/(protected)/dashboard/posts/[postId]/page.tsx` | Post detail page |
| `app/(protected)/dashboard/posts/[postId]/edit/page.tsx` | Edit post page |

---

## Task 1: Add post data model and seed data

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `prisma/seed.ts`

- [ ] **Step 1: Extend the Prisma schema with posts**

Update `prisma/schema.prisma` so `User` can own posts and posts store author, title, content, and timestamps:

```prisma
model User {
  id            String    @id @default(cuid())
  name          String?
  email         String    @unique
  emailVerified DateTime?
  password      String?
  image         String?
  createdAt     DateTime  @default(now())
  accounts      Account[]
  sessions      Session[]
  posts         Post[]
}

model Post {
  id        String   @id @default(cuid())
  title     String
  content   String   @db.Text
  authorId  String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  author    User     @relation(fields: [authorId], references: [id], onDelete: Cascade)

  @@index([authorId, createdAt])
  @@index([createdAt])
}
```

- [ ] **Step 2: Seed sample board posts for the existing test user**

Update `prisma/seed.ts` so it keeps the existing `test@example.com` user and creates a couple of starter posts only when the `Post` table is empty:

```ts
import "dotenv/config"
import { PrismaClient } from "@prisma/client"
import { PrismaNeon } from "@prisma/adapter-neon"
import bcrypt from "bcryptjs"

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

async function main() {
  const password = await bcrypt.hash("password123", 12)
  const user = await prisma.user.upsert({
    where: { email: "test@example.com" },
    update: {},
    create: {
      email: "test@example.com",
      password,
      name: "Test User",
    },
  })

  const postCount = await prisma.post.count()
  if (postCount === 0) {
    await prisma.post.createMany({
      data: [
        {
          title: "Welcome to the cafe board",
          content:
            "This is the first sample post. Replace it with a real community discussion.",
          authorId: user.id,
        },
        {
          title: "Posting guidelines",
          content:
            "Keep posts short, clear, and helpful. Authors can edit and delete their own posts.",
          authorId: user.id,
        },
      ],
    })
  }

  console.log(`Seed complete: ${user.email} / password123`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
```

- [ ] **Step 3: Apply the migration and regenerate Prisma**

Run:

```bash
npx prisma migrate dev --name add_board_posts
```

Expected:
- Migration created under `prisma/migrations/`
- Prisma Client regenerated successfully

- [ ] **Step 4: Seed the sample board data**

Run:

```bash
npx prisma db seed
```

Expected:
- Console prints `Seed complete: test@example.com / password123`
- Two starter posts exist for the seeded user

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/seed.ts prisma/migrations
git commit -m "feat: add post model and seed data"
```

---

## Task 2: Add board data helpers and server actions

**Files:**
- Modify: `lib/auth.ts`
- Create: `types/next-auth.d.ts`
- Create: `lib/posts.ts`
- Create: `lib/actions/posts.ts`

- [ ] **Step 1: Expose the authenticated user id in the session**

Update `lib/auth.ts` so the session callback copies `token.sub` into `session.user.id`:

```ts
import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { PrismaAdapter } from "@auth/prisma-adapter"
import bcrypt from "bcryptjs"
import { db } from "@/lib/db"

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (
          !credentials?.email || typeof credentials.email !== "string" ||
          !credentials?.password || typeof credentials.password !== "string"
        ) return null

        const user = await db.user.findUnique({
          where: { email: credentials.email },
        })

        if (!user?.password) return null

        const isValid = await bcrypt.compare(credentials.password, user.password)

        if (!isValid) return null

        const { password: _pw, ...safeUser } = user
        return safeUser
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub
      }
      return session
    },
  },
  pages: {
    signIn: "/login",
  },
})
```

- [ ] **Step 2: Add TypeScript augmentation for `session.user.id`**

Create `types/next-auth.d.ts` so `session.user.id` is recognized everywhere:

```ts
import { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
    } & DefaultSession["user"]
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    sub?: string
  }
}
```

- [ ] **Step 3: Add read helpers for board pages**

Create `lib/posts.ts` with read-only helpers that return posts in the shape the pages need:

```ts
import { db } from "@/lib/db"

export async function getBoardPosts() {
  return db.post.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      author: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  })
}

export async function getPostById(postId: string) {
  return db.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      authorId: true,
      author: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  })
}
```

- [ ] **Step 4: Add Server Actions for create, update, and delete**

Create `lib/actions/posts.ts` with one shared form-state shape for create/edit and a dedicated delete action:

```ts
"use server"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { notFound } from "next/navigation"

export type PostFormState = {
  error: string | null
}

const initialState: PostFormState = { error: null }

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

export async function deletePostAction(formData: FormData) {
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
```

- [ ] **Step 5: Commit**

```bash
git add lib/auth.ts types/next-auth.d.ts lib/posts.ts lib/actions/posts.ts
git commit -m "feat: add board data helpers and actions"
```

---

## Task 3: Build the protected board shell and listing/detail pages

**Files:**
- Create: `app/(protected)/dashboard/layout.tsx`
- Create: `app/(protected)/dashboard/loading.tsx`
- Modify: `app/(protected)/dashboard/page.tsx`
- Create: `app/(protected)/dashboard/posts/[postId]/page.tsx`

- [ ] **Step 1: Add a dashboard layout that acts as the board shell**

Create `app/(protected)/dashboard/layout.tsx` so every board page gets the same header, author info, create button, and logout action:

```tsx
import Link from "next/link"
import { auth } from "@/lib/auth"
import { logoutAction } from "@/lib/actions/auth"
import { Button } from "@/components/ui/button"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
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
            <h1 className="text-3xl font-semibold tracking-tight">Cafe Board</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              A private board for signed-in members only.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button asChild variant="secondary">
            <Link href="/dashboard/posts/new">New post</Link>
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
```

- [ ] **Step 2: Add a lightweight loading state**

Create `app/(protected)/dashboard/loading.tsx` so navigation shows a useful skeleton while the list or detail pages stream:

```tsx
export default function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-10 w-48 animate-pulse rounded-md bg-muted" />
      <div className="grid gap-4">
        <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
        <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
        <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Turn the dashboard page into the post list**

Replace `app/(protected)/dashboard/page.tsx` with a Server Component that reads posts and renders an empty state when there are none:

```tsx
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
          <Button asChild className="mt-4">
            <Link href="/dashboard/posts/new">Write the first post</Link>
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
```

- [ ] **Step 4: Add the post detail page**

Create `app/(protected)/dashboard/posts/[postId]/page.tsx` to load a single post, show full content, and expose edit/delete controls only to the author:

```tsx
import Link from "next/link"
import { notFound } from "next/navigation"
import { auth } from "@/lib/auth"
import { getPostById } from "@/lib/posts"
import { deletePostAction } from "@/lib/actions/posts"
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

  return (
    <article className="space-y-6 rounded-2xl border bg-card p-6">
      <header className="space-y-3 border-b pb-5">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{post.author.name ?? post.author.email}</span>
          <span>?</span>
          <span>{formatDate(post.createdAt)}</span>
          <span>?</span>
          <span>Updated {formatDate(post.updatedAt)}</span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">{post.title}</h1>
      </header>

      <div className="whitespace-pre-wrap text-sm leading-7 text-foreground">
        {post.content}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild variant="secondary">
          <Link href="/dashboard">Back to board</Link>
        </Button>

        {isAuthor ? (
          <>
            <Button asChild>
              <Link href={`/dashboard/posts/${post.id}/edit`}>Edit</Link>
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
```

- [ ] **Step 5: Commit**

```bash
git add app/(protected)/dashboard/layout.tsx app/(protected)/dashboard/loading.tsx app/(protected)/dashboard/page.tsx app/(protected)/dashboard/posts/[postId]/page.tsx
git commit -m "feat: add protected board shell and post views"
```

---

## Task 4: Add the shared post form and create/edit routes

**Files:**
- Create: `components/posts/post-form.tsx`
- Create: `app/(protected)/dashboard/posts/new/page.tsx`
- Create: `app/(protected)/dashboard/posts/[postId]/edit/page.tsx`

- [ ] **Step 1: Build a shared client form for create and edit**

Create `components/posts/post-form.tsx` so both create and edit pages can reuse the same input layout and pending/error handling:

```tsx
"use client"

import { useActionState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { PostFormState } from "@/lib/actions/posts"

const initialState: PostFormState = { error: null }

type PostFormProps = {
  action: (state: PostFormState, formData: FormData) => Promise<PostFormState>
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
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          {state.error ? (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}

          {postId ? <input type="hidden" name="postId" value={postId} /> : null}

          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" defaultValue={initialTitle} required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="content">Content</Label>
            <textarea
              id="content"
              name="content"
              defaultValue={initialContent}
              required
              rows={12}
              className="min-h-56 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </div>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : submitLabel}
            </Button>
            <Button asChild type="button" variant="outline">
              <Link href={cancelHref}>Cancel</Link>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Add the new-post page**

Create `app/(protected)/dashboard/posts/new/page.tsx` so authenticated users can open a form and submit directly to `createPostAction`:

```tsx
import { auth } from "@/lib/auth"
import { createPostAction } from "@/lib/actions/posts"
import { redirect } from "next/navigation"
import { PostForm } from "@/components/posts/post-form"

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
```

- [ ] **Step 3: Add the edit-post page**

Create `app/(protected)/dashboard/posts/[postId]/edit/page.tsx` so the author can edit existing content and non-authors are blocked with `notFound()`:

```tsx
import { notFound, redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { getPostById } from "@/lib/posts"
import { updatePostAction } from "@/lib/actions/posts"
import { PostForm } from "@/components/posts/post-form"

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
```

- [ ] **Step 4: Commit**

```bash
git add components/posts/post-form.tsx app/(protected)/dashboard/posts/new/page.tsx app/(protected)/dashboard/posts/[postId]/edit/page.tsx
git commit -m "feat: add shared post form and edit flow"
```

---

## Task 5: Wire mutations, polish the UX, and verify the board end to end

**Files:**
- Modify: `app/(protected)/dashboard/posts/[postId]/page.tsx`
- Modify: `lib/actions/posts.ts`
- Modify: `app/(protected)/dashboard/page.tsx`

- [ ] **Step 1: Confirm delete uses server-side ownership checks and redirects back to the board**

Make sure `deletePostAction` in `lib/actions/posts.ts` rejects missing ids, rejects non-authors, deletes the post, revalidates the board, and redirects to `/dashboard`:

```ts
export async function deletePostAction(formData: FormData) {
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

  await db.post.delete({ where: { id: postId } })
  revalidatePath("/dashboard")
  redirect("/dashboard")
}
```

- [ ] **Step 2: Keep edit/delete controls hidden unless the viewer owns the post**

Double-check the detail page uses the session user id comparison before rendering the edit and delete controls:

```tsx
const isAuthor = session?.user?.id === post.authorId

{isAuthor ? (
  <>
    <Button asChild>
      <Link href={`/dashboard/posts/${post.id}/edit`}>Edit</Link>
    </Button>
    <form action={deletePostAction}>
      <input type="hidden" name="postId" value={post.id} />
      <Button type="submit" variant="destructive">
        Delete
      </Button>
    </form>
  </>
) : null}
```

- [ ] **Step 3: Verify the list page still works with the new board data**

Confirm the list page still renders newest-first posts and a useful empty state:

```tsx
const posts = await getBoardPosts()

{posts.length === 0 ? (
  <div className="rounded-2xl border p-8 text-center">
    <h2 className="text-xl font-semibold">No posts yet</h2>
    <Button asChild className="mt-4">
      <Link href="/dashboard/posts/new">Write the first post</Link>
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
```

- [ ] **Step 4: Run verification commands**

Run:

```bash
npm run lint
npm run build
```

Expected:
- ESLint passes with no errors
- Production build completes successfully

- [ ] **Step 5: Manually verify the core user journeys in the browser**

Check these paths in order:

1. Signed-out user opens `/dashboard` and is redirected to `/login`
2. Signed-in user opens `/dashboard` and sees the board list
3. Signed-in user opens `/dashboard/posts/new`, creates a post, and lands on the detail page
4. The author sees edit and delete controls on their own post
5. The author edits the post and is returned to the post detail page
6. The author deletes the post and is returned to `/dashboard`
7. A direct visit to another user's edit route returns `notFound()`

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "feat: finish cafe board CRUD flow"
```

---

## Coverage Check

- Private board access for authenticated users only: Task 3, Task 4
- Post list page: Task 3
- Post detail page: Task 3
- Post creation page: Task 4
- Post edit page: Task 4
- Post deletion: Task 2, Task 5
- Author-only edit/delete: Task 2, Task 3, Task 5
- Prisma schema updates: Task 1
- Seed data for local verification: Task 1
- Session id access for ownership checks: Task 2
- End-to-end verification: Task 5
