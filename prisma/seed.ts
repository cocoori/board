import { PrismaClient } from "../app/generated/prisma"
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
