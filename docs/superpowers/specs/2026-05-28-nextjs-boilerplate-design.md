# Next.js Boilerplate Design

**Date:** 2026-05-28
**Status:** Approved

## Overview

개인 프로젝트 시작점으로 사용할 Next.js 보일러플레이트. 매번 반복되는 초기 설정을 없애기 위한 최소형 스타터.

**스택:** Next.js (App Router) + Tailwind CSS + shadcn/ui + Auth.js v5 + Prisma + PostgreSQL
**배포:** Vercel
**범위:** 로그인/로그아웃 + 보호된 대시보드 페이지

---

## 프로젝트 구조

```
nextjs-boilerplate/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx        # 로그인 페이지
│   │   └── layout.tsx            # 인증 레이아웃 (헤더 없음)
│   ├── (protected)/
│   │   ├── dashboard/page.tsx    # 보호된 대시보드
│   │   └── layout.tsx            # 세션 체크 레이아웃
│   └── layout.tsx                # 루트 레이아웃 (폰트, 전역 스타일)
├── lib/
│   ├── auth.ts                   # Auth.js 설정 (credentials provider)
│   ├── db.ts                     # Prisma 클라이언트 싱글톤
│   └── actions/
│       └── auth.ts               # 로그인/로그아웃 Server Actions
├── prisma/
│   └── schema.prisma             # User, Account, Session 모델
├── components/
│   └── ui/                       # shadcn 컴포넌트 (Button, Input, Label, Card, Alert)
├── middleware.ts                 # /dashboard 라우트 보호
└── .env.example                  # 필요한 환경변수 목록
```

Route Groups `(auth)` / `(protected)` 로 레이아웃을 분리. 인증 페이지는 헤더 없는 심플한 레이아웃, 앱 페이지는 독립적인 레이아웃을 가짐.

---

## 인증 흐름

1. 유저가 `/login`에서 이메일 + 비밀번호 입력
2. `<form action={loginAction}>` 으로 Server Action `loginAction()` 호출
3. Auth.js credentials provider가 DB에서 유저 조회 + bcryptjs로 비밀번호 검증
4. 성공 시 DB 세션 생성 → `/dashboard` 리다이렉트
5. 실패 시 에러 메시지 인라인 표시 (페이지 새로고침 없음, `useFormState` 활용)
6. 로그아웃은 Server Action `signOut()` → `/login` 리다이렉트

**미들웨어:** `middleware.ts`가 `/dashboard` (및 하위 경로) 접근 시 세션 없으면 `/login`으로 리다이렉트. 이미 로그인된 유저가 `/login` 접근 시 `/dashboard`로 리다이렉트.

---

## 데이터 모델 (Prisma)

Auth.js Prisma Adapter 필수 모델:

```prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  password      String    # bcryptjs 해시
  name          String?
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
```

비밀번호는 `bcryptjs`로 해싱 (saltRounds: 12). 평문 비밀번호는 DB에 저장하지 않음.

---

## UI & 스타일링

**shadcn 컴포넌트 (최소형):** `Button`, `Input`, `Label`, `Card`, `Alert`

**로그인 페이지:** 화면 중앙 Card 안에 이메일/비밀번호 Input + 로그인 Button + 에러 Alert. shadcn 기본 스타일 사용, 별도 커스텀 없음.

**대시보드 페이지:** 상단에 유저 이메일 표시 + 로그아웃 버튼. 실제 콘텐츠는 비워둠 (프로젝트마다 채우는 구조).

**Tailwind 설정:** `tailwind.config.ts`에 shadcn 필수 설정(CSS variables, dark mode `class`)만 포함. 별도 커스텀 테마 없음.

---

## 환경변수

```env
DATABASE_URL=       # PostgreSQL 연결 문자열
AUTH_SECRET=        # Auth.js 서명 키 (npx auth secret으로 생성)
```

`.env.example` 파일에 키 목록과 설명 포함. `.env.local`은 `.gitignore`에 추가.

---

## 기술 스택 버전

| 패키지 | 버전 |
|--------|------|
| Next.js | 15.x (App Router) |
| Auth.js | 5.x (beta) |
| Prisma | 6.x |
| Tailwind CSS | 4.x |
| shadcn/ui | latest |
| bcryptjs | 2.x |

---

## 범위 밖 (이 보일러플레이트에 포함하지 않음)

- 회원가입 페이지 — `prisma/seed.ts`로 초기 테스트 유저 생성 (`npx prisma db seed`)
- 이메일 인증
- 비밀번호 재설정
- 소셜 로그인 (Account 모델 구조만 포함)
- 테스트 설정
- CI/CD 설정
