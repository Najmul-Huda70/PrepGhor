import "dotenv/config";
import { prisma } from "../lib/prisma";

async function main() {
  console.log("🌱 Seeding PrepGhor database...");

  // 1. Subject
  const physics = await prisma.subject.upsert({
    where: { name: "Physics" },
    update: {},
    create: { name: "Physics" },
  });

  const math = await prisma.subject.upsert({
    where: { name: "Mathematics" },
    update: {},
    create: { name: "Mathematics" },
  });

  // 2. Topics
  const vectorTopic = await prisma.topic.upsert({
    where: {
      subjectId_name: {
        subjectId: physics.id,
        name: "Vector",
      },
    },
    update: {},
    create: {
      subjectId: physics.id,
      name: "Vector",
    },
  });

  await prisma.topic.upsert({
    where: {
      subjectId_name: {
        subjectId: math.id,
        name: "Matrix & Determinants",
      },
    },
    update: {},
    create: {
      subjectId: math.id,
      name: "Matrix & Determinants",
    },
  });

  // 3. Book
  const book = await prisma.book.upsert({
    where: { title: "Physics 1st Paper - Sample Bank" },
    update: {},
    create: {
      subjectId: physics.id,
      title: "Physics 1st Paper - Sample Bank",
      author: "PrepGhor Editorial",
      edition: "2026",
    },
  });

  // 4. Page
  const page = await prisma.page.upsert({
    where: {
      bookId_number: {
        bookId: book.id,
        number: 1,
      },
    },
    update: {},
    create: {
      bookId: book.id,
      number: 1,
      imageUrl: "https://placehold.co/800x1200/png?text=Physics+Page+1",
      publicId: "seed-physics-sample-page-1",
      status: "DONE",
    },
  });

  // 5. ExamTag
  const duTag = await prisma.examTag.upsert({
    where: {
      name_year: {
        name: "DU Ka",
        year: 2024,
      },
    },
    update: {},
    create: {
      name: "DU Ka",
      year: 2024,
    },
  });

  // 6. Sample MCQ (check first to avoid duplicates on re-run)
  const existingMcq = await prisma.mcq.findFirst({
    where: {
      pageId: page.id,
      questionNo: "1",
    },
  });

  if (!existingMcq) {
    await prisma.mcq.create({
      data: {
        pageId: page.id,
        topicId: vectorTopic.id,
        questionNo: "1",
        question: "দুটি সমমানের ভেক্টরের লব্ধি তাদের যেকোনো একটির সমান হলে, তাদের মধ্যবর্তী কোণ কত?",
        explanation: "R² = P² + P² + 2P²cosθ ⇒ P² = 2P²(1 + cosθ) ⇒ cosθ = -1/2 ⇒ θ = 120°।",
        published: true,
        needsReview: false,
        options: {
          create: [
            { sortOrder: 1, label: "A", text: "60°", isCorrect: false, isBookAnswer: false },
            { sortOrder: 2, label: "B", text: "90°", isCorrect: false, isBookAnswer: false },
            { sortOrder: 3, label: "C", text: "120°", isCorrect: true, isBookAnswer: true },
            { sortOrder: 4, label: "D", text: "180°", isCorrect: false, isBookAnswer: false },
          ],
        },
        examTags: {
          create: [{ examTagId: duTag.id }],
        },
      },
    });
  }

  console.log("✅ Seed completed successfully!");
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
