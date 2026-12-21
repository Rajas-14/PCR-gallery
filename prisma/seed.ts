import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const rajas = await prisma.user.upsert({
    where: { email: "rajasdeshpande0@gmail.com" },
    update: {},
    create: {
      name: "Rajas Deshpande",
      email: "rajasdeshpande0@gmail.com",
      role: "ADMIN",
      instagramHandle: "@vantagrid__",
    },
  });

  const pinHash = await bcrypt.hash("2026", 10);

  const event = await prisma.event.upsert({
    where: { slug: "horizon-night-2026" },
    update: {},
    create: {
      slug: "horizon-night-2026",
      title: "Horizon Night 2026",
      eventDate: new Date("2026-10-20"),
      location: "RAIT Auditorium, Nerul",
      accessPinHash: pinHash,
      isPublished: true,
      coverPhotoUrl: "https://picsum.photos/seed/horizon-cover/1200/800",
    },
  });

  const chapterNames = ["Inauguration", "Performances", "Crowd"];
  const chapters = [];

  for (let i = 0; i < chapterNames.length; i++) {
    const ch = await prisma.chapter.upsert({
      where: {
        eventId_name: { eventId: event.id, name: chapterNames[i] },
      },
      update: {},
      create: {
        eventId: event.id,
        name: chapterNames[i],
        sortOrder: i,
      },
    });
    chapters.push(ch);
  }

  const existingPhotos = await prisma.photo.count({ where: { eventId: event.id } });
  if (existingPhotos === 0) {
    await prisma.photo.createMany({
      data: [
        {
          eventId: event.id,
          chapterId: chapters[1].id,
          photographerId: rajas.id,
          thumbUrl: "https://picsum.photos/seed/pcr1/600/400",
          webUrl: "https://picsum.photos/seed/pcr1/1600/1067",
          originalKey: "samples/pcr1.jpg",
          width: 1600,
          height: 1067,
          isFeatured: true,
          exifJson: { camera: "Sony A7 IV", lens: "85mm f/1.8", iso: 1600, shutter: "1/250s" },
        },
        {
          eventId: event.id,
          chapterId: chapters[1].id,
          photographerId: rajas.id,
          thumbUrl: "https://picsum.photos/seed/pcr2/600/800",
          webUrl: "https://picsum.photos/seed/pcr2/1200/1600",
          originalKey: "samples/pcr2.jpg",
          width: 1200,
          height: 1600,
          isFeatured: true,
          exifJson: { camera: "Sony A7 IV", lens: "35mm f/1.4", iso: 800, shutter: "1/500s" },
        },
        {
          eventId: event.id,
          chapterId: chapters[2].id,
          photographerId: rajas.id,
          thumbUrl: "https://picsum.photos/seed/pcr3/600/400",
          webUrl: "https://picsum.photos/seed/pcr3/1600/1067",
          originalKey: "samples/pcr3.jpg",
          width: 1600,
          height: 1067,
          isFeatured: false,
          exifJson: { camera: "Sony A7 IV", lens: "24-70mm f/2.8", iso: 3200, shutter: "1/160s" },
        },
      ],
    });
  }

  console.log("Seeded event:", event.slug, "(PIN: 2026)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());