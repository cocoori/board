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
          title: "Welcome to Cafe Board",
          content:
            "This is the first starter post for the test user. Feel free to replace it with your own content.",
          authorId: user.id,
        },
        {
          title: "Post ideas",
          content:
            "Use this board to share updates, questions, and notes with the team.",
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
