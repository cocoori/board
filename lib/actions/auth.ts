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
