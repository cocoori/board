# Next.js Boilerplate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Next.js 15 + Tailwind 4 + shadcn/ui + Auth.js v5(Credentials) + Prisma + PostgreSQL 보일러플레이트 구축 — 로그인/로그아웃 + 보호된 대시보드 포함.

**Architecture:** App Router + Server Actions 중심. `(auth)` / `(protected)` Route Groups으로 레이아웃 분리. Auth.js v5 Credentials provider + PrismaAdapter로 DB 세션 관리. 미들웨어가 라우트 보호 담당.

**Tech Stack:** Next.js 15, React 19, Auth.js (next-auth@beta), @auth/prisma-adapter, Prisma 6, PostgreSQL, Tailwind CSS 4, shadcn/ui, bcryptjs

---

## 파일 맵

| 파일 | 역할 |
|------|------|
| `prisma/schema.prisma` | User / Account / Session / VerificationToken 모델 |
| `prisma/seed.ts` | 초기 테스트 유저 생성 스크립트 |
| `lib/db.ts` | Prisma 클라이언트 싱글톤 |
| `lib/auth.ts` | Auth.js 설정, credentials provider, `handlers` / `signIn` / `signOut` / `auth` export |
| `lib/actions/auth.ts` | `loginAction`, `logoutAction` Server Actions |
| `middleware.ts` | `/dashboard` 보호, `/login` 리다이렉트 |
| `app/api/auth/[...nextauth]/route.ts` | Auth.js HTTP 핸들러 (GET/POST) |
| `app/layout.tsx` | 루트 레이아웃 (폰트, 전역 CSS) |
| `app/(auth)/layout.tsx` | 인증 레이아웃 (헤더 없음, 중앙 정렬) |
| `app/(auth)/login/page.tsx` | 로그인 페이지 (Client Component, useActionState) |
| `app/(protected)/layout.tsx` | 보호 레이아웃 (세션 없으면 리다이렉트) |
| `app/(protected)/dashboard/page.tsx` | 대시보드 페이지 (유저 이메일 + 로그아웃) |
| `.env.example` | 필수 환경변수 목록 |

---

## Task 1: 프로젝트 초기화

**Files:**
- Create: `package.json` (via create-next-app)
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `app/globals.css`

- [ ] **Step 1: create-next-app 실행**

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*"
```

프롬프트가 뜨면 모두 기본값(Enter)으로 진행.

- [ ] **Step 2: 추가 의존성 설치**

```bash
npm install next-auth@beta @auth/prisma-adapter prisma @prisma/client bcryptjs
npm install -D @types/bcryptjs prisma
```

- [ ] **Step 3: Prisma 초기화**

```bash
npx prisma init --datasource-provider postgresql
```

`prisma/schema.prisma`와 `.env` 파일이 생성된다.

- [ ] **Step 4: .gitignore에 환경변수 파일 추가**

`.gitignore` 파일에 아래 줄이 있는지 확인. 없으면 추가:

```
.env
.env.local
```

- [ ] **Step 5: 커밋**

```bash
git add -A
git commit -m "chore: initialize Next.js 15 project with dependencies"
```

---

## Task 2: Prisma 스키마 & DB 클라이언트

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `lib/db.ts`

- [ ] **Step 1: schema.prisma 작성**

`prisma/schema.prisma` 전체를 아래로 교체:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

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
}

model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?
  user              User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
}

model Session {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime

  @@unique([identifier, token])
}
```

- [ ] **Step 2: Prisma Client 싱글톤 생성**

`lib/db.ts` 파일을 생성:

```ts
import { PrismaClient } from "@prisma/client"

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const db = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db
```

- [ ] **Step 3: Prisma Client 생성**

```bash
npx prisma generate
```

Expected output: `✔ Generated Prisma Client`

- [ ] **Step 4: .env에 실제 DATABASE_URL 설정 확인**

`.env` 파일을 열어 `DATABASE_URL`이 실제 PostgreSQL 연결 문자열로 설정되어 있는지 확인:

```
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DB_NAME"
```

로컬에 PostgreSQL이 없다면 [Neon](https://neon.tech) 또는 [Supabase](https://supabase.com) 무료 티어 사용.

- [ ] **Step 5: DB 마이그레이션 실행**

```bash
npx prisma migrate dev --name init
```

Expected output: `✔ Generated Prisma Client` + 마이그레이션 파일 생성

- [ ] **Step 6: 커밋**

```bash
git add prisma/ lib/db.ts
git commit -m "feat: add Prisma schema and db client singleton"
```

---

## Task 3: Auth.js 설정

**Files:**
- Create: `lib/auth.ts`
- Create: `app/api/auth/[...nextauth]/route.ts`

- [ ] **Step 1: lib/auth.ts 생성**

```ts
import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { PrismaAdapter } from "@auth/prisma-adapter"
import bcrypt from "bcryptjs"
import { db } from "@/lib/db"

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "database" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const user = await db.user.findUnique({
          where: { email: credentials.email as string },
        })

        if (!user?.password) return null

        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.password
        )

        if (!isValid) return null

        return user
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
})
```

- [ ] **Step 2: Auth.js HTTP 핸들러 생성**

`app/api/auth/[...nextauth]/route.ts` 파일을 생성:

```ts
import { handlers } from "@/lib/auth"

export const { GET, POST } = handlers
```

- [ ] **Step 3: AUTH_SECRET 환경변수 생성**

```bash
npx auth secret
```

출력된 값을 `.env`에 추가:

```
AUTH_SECRET="출력된_값"
```

- [ ] **Step 4: 커밋**

```bash
git add lib/auth.ts app/api/
git commit -m "feat: add Auth.js v5 configuration with Credentials provider"
```

---

## Task 4: 미들웨어 (라우트 보호)

**Files:**
- Create: `middleware.ts`

- [ ] **Step 1: middleware.ts 생성**

프로젝트 루트에 `middleware.ts` 생성:

```ts
import { auth } from "@/lib/auth"
import { NextResponse } from "next/server"

export default auth((req) => {
  const isLoggedIn = !!req.auth
  const { pathname } = req.nextUrl

  if (pathname.startsWith("/dashboard") && !isLoggedIn) {
    return NextResponse.redirect(new URL("/login", req.nextUrl))
  }

  if (pathname === "/login" && isLoggedIn) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl))
  }
})

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
```

- [ ] **Step 2: 커밋**

```bash
git add middleware.ts
git commit -m "feat: add middleware for route protection"
```

---

## Task 5: Server Actions

**Files:**
- Create: `lib/actions/auth.ts`

- [ ] **Step 1: lib/actions/auth.ts 생성**

`lib/actions/` 디렉토리가 없으면 생성 후, `lib/actions/auth.ts` 작성:

```ts
"use server"

import { signIn, signOut } from "@/lib/auth"
import { AuthError } from "next-auth"

export async function loginAction(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/dashboard",
    })
  } catch (error) {
    if (error instanceof AuthError) {
      return "이메일 또는 비밀번호가 올바르지 않습니다."
    }
    throw error
  }
  return null
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" })
}
```

**주의:** `signIn`이 성공하면 내부적으로 redirect를 throw하므로 `return null` 이후 코드는 실행되지 않는다. `throw error`로 redirect exception을 다시 throw해야 리다이렉트가 동작한다.

- [ ] **Step 2: 커밋**

```bash
git add lib/actions/
git commit -m "feat: add login and logout server actions"
```

---

## Task 6: shadcn/ui 설치

**Files:**
- Create: `components/ui/button.tsx`
- Create: `components/ui/input.tsx`
- Create: `components/ui/label.tsx`
- Create: `components/ui/card.tsx`
- Create: `components/ui/alert.tsx`
- Modify: `app/globals.css` (shadcn CSS variables 추가)

- [ ] **Step 1: shadcn 초기화**

```bash
npx shadcn@latest init
```

프롬프트:
- Style: `Default`
- Base color: `Neutral`
- CSS variables: `Yes`

- [ ] **Step 2: 필요한 컴포넌트 추가**

```bash
npx shadcn@latest add button input label card alert
```

Expected: `components/ui/` 하위에 각 컴포넌트 파일 생성

- [ ] **Step 3: 커밋**

```bash
git add components/ app/globals.css components.json
git commit -m "feat: add shadcn/ui components (button, input, label, card, alert)"
```

---

## Task 7: 루트 레이아웃

**Files:**
- Modify: `app/layout.tsx`

- [ ] **Step 1: app/layout.tsx 수정**

create-next-app이 생성한 `app/layout.tsx`를 아래로 교체:

```tsx
import type { Metadata } from "next"
import { Geist } from "next/font/google"
import "./globals.css"

const geist = Geist({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "App",
  description: "Next.js Boilerplate",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <body className={geist.className}>{children}</body>
    </html>
  )
}
```

- [ ] **Step 2: 기본 page.tsx를 dashboard 리다이렉트로 교체**

`app/page.tsx` 전체를 아래로 교체:

```tsx
import { redirect } from "next/navigation"

export default function RootPage() {
  redirect("/dashboard")
}
```

- [ ] **Step 3: 커밋**

```bash
git add app/layout.tsx app/page.tsx
git commit -m "feat: add root layout and redirect root to dashboard"
```

---

## Task 8: 인증 레이아웃 & 로그인 페이지

**Files:**
- Create: `app/(auth)/layout.tsx`
- Create: `app/(auth)/login/page.tsx`

- [ ] **Step 1: app/(auth)/layout.tsx 생성**

```tsx
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      {children}
    </div>
  )
}
```

- [ ] **Step 2: app/(auth)/login/page.tsx 생성**

```tsx
"use client"

import { useActionState } from "react"
import { loginAction } from "@/lib/actions/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"

export default function LoginPage() {
  const [error, action, isPending] = useActionState(loginAction, null)

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>로그인</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">이메일</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">비밀번호</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "로그인 중..." : "로그인"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 3: 커밋**

```bash
git add "app/(auth)/"
git commit -m "feat: add auth layout and login page"
```

---

## Task 9: 보호 레이아웃 & 대시보드

**Files:**
- Create: `app/(protected)/layout.tsx`
- Create: `app/(protected)/dashboard/page.tsx`

- [ ] **Step 1: app/(protected)/layout.tsx 생성**

미들웨어가 1차 보호를 하지만, 레이아웃에서 세션을 서버에서 한번 더 확인해 안전하게 처리:

```tsx
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session) redirect("/login")

  return <>{children}</>
}
```

- [ ] **Step 2: app/(protected)/dashboard/page.tsx 생성**

```tsx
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
```

- [ ] **Step 3: 커밋**

```bash
git add "app/(protected)/"
git commit -m "feat: add protected layout and dashboard page"
```

---

## Task 10: Seed 스크립트 & 환경변수 파일

**Files:**
- Create: `prisma/seed.ts`
- Modify: `package.json` (seed 스크립트 추가)
- Create: `.env.example`

- [ ] **Step 1: prisma/seed.ts 생성**

```ts
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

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
  console.log(`Seed complete: ${user.email} / password123`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
```

- [ ] **Step 2: package.json에 seed 설정 추가**

`package.json`의 루트에 아래를 추가:

```json
"prisma": {
  "seed": "ts-node --compiler-options '{\"module\":\"CommonJS\"}' prisma/seed.ts"
}
```

또는 `tsx`를 사용:

```bash
npm install -D tsx
```

그리고 `package.json`에:

```json
"prisma": {
  "seed": "tsx prisma/seed.ts"
}
```

- [ ] **Step 3: .env.example 생성**

프로젝트 루트에 `.env.example`:

```env
# PostgreSQL 연결 문자열
# 예: postgresql://user:password@localhost:5432/mydb
# Neon: postgresql://user:password@ep-xxx.us-east-1.aws.neon.tech/neondb?sslmode=require
DATABASE_URL=""

# Auth.js 서명 키 — 생성: npx auth secret
AUTH_SECRET=""
```

- [ ] **Step 4: 시드 실행 테스트**

```bash
npx prisma db seed
```

Expected output: `Seed complete: test@example.com / password123`

- [ ] **Step 5: 커밋**

```bash
git add prisma/seed.ts .env.example package.json package-lock.json
git commit -m "feat: add seed script and env example"
```

---

## Task 11: 최종 검증

- [ ] **Step 1: 개발 서버 실행**

```bash
npm run dev
```

Expected: `▲ Next.js 15.x.x — ready on http://localhost:3000`

- [ ] **Step 2: 미인증 라우트 보호 확인**

브라우저에서 `http://localhost:3000/dashboard` 접근.
Expected: `/login`으로 리다이렉트됨.

- [ ] **Step 3: 로그인 에러 처리 확인**

`/login`에서 잘못된 이메일/비밀번호 입력.
Expected: "이메일 또는 비밀번호가 올바르지 않습니다." 에러 메시지 인라인 표시.

- [ ] **Step 4: 정상 로그인 확인**

`test@example.com` / `password123` 입력.
Expected: `/dashboard`로 리다이렉트, 유저 이메일 표시됨.

- [ ] **Step 5: 로그아웃 확인**

대시보드에서 로그아웃 버튼 클릭.
Expected: `/login`으로 리다이렉트.

- [ ] **Step 6: 로그인 상태에서 /login 접근 확인**

로그인된 상태에서 `http://localhost:3000/login` 접근.
Expected: `/dashboard`로 리다이렉트됨.

- [ ] **Step 7: 최종 커밋**

```bash
git add -A
git commit -m "chore: final verification complete"
```

---

## 환경변수 요약

| 변수 | 설명 | 생성 방법 |
|------|------|-----------|
| `DATABASE_URL` | PostgreSQL 연결 문자열 | DB 서비스에서 복사 |
| `AUTH_SECRET` | Auth.js 서명 키 | `npx auth secret` |
