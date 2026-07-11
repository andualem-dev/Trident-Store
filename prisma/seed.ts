import { PrismaClient } from "@prisma/client";
import { seedPins } from "../scripts/seed-pins";

const prisma = new PrismaClient();

const STAFF_ID = "22222222-2222-2222-2222-222222222222";

async function main() {
  await seedPins(prisma);

  const items = [
    { id: "a1111111-1111-1111-1111-111111111111", name: "Canon EOS R6 II", category: "Camera", brand: "Canon", model: "EOS R6 Mark II", serialNumber: "CAN-R6II-0001", condition: "excellent", dailyRate: 1500, status: "available" as const },
    { id: "a2222222-2222-2222-2222-222222222222", name: "Sony A7 IV", category: "Camera", brand: "Sony", model: "ILCE-7M4", serialNumber: "SON-A74-0002", condition: "good", dailyRate: 1400, status: "available" as const },
    { id: "a3333333-3333-3333-3333-333333333333", name: "Canon RF 24-70 f2.8", category: "Lens", brand: "Canon", model: "RF 24-70 F2.8 L", serialNumber: "CAN-RF2470-0003", condition: "excellent", dailyRate: 600, status: "available" as const },
    { id: "a4444444-4444-4444-4444-444444444444", name: "DJI RS3 Gimbal", category: "Stabilizer", brand: "DJI", model: "RS 3", serialNumber: "DJI-RS3-0004", condition: "good", dailyRate: 400, status: "available" as const },
    { id: "a5555555-5555-5555-5555-555555555555", name: "Sony 35mm f1.4 GM", category: "Lens", brand: "Sony", model: "SEL35F14GM", serialNumber: "SON-35GM-0005", condition: "new", dailyRate: 450, status: "maintenance" as const },
    { id: "a6666666-6666-6666-6666-666666666666", name: "Aputure 300d II", category: "Lighting", brand: "Aputure", model: "300d Mark II", serialNumber: "APU-300D2-0006", condition: "fair", dailyRate: 700, status: "available" as const },
  ];

  for (const item of items) {
    await prisma.item.upsert({
      where: { id: item.id },
      update: {},
      create: item,
    });
  }

  const clients = [
    { id: "b1111111-1111-1111-1111-111111111111", name: "Abrham Tesfaye", phone: "+251911223344", email: "abrham@example.com", address: "Bole, Addis Ababa" },
    { id: "b2222222-2222-2222-2222-222222222222", name: "Hanna Girmay", phone: "+251912445566", email: null, address: "Piazza, Addis Ababa" },
    { id: "b3333333-3333-3333-3333-333333333333", name: "Yonas Bekele", phone: "+251913778899", email: "yonas@example.com", address: null },
  ];

  for (const c of clients) {
    await prisma.client.upsert({ where: { id: c.id }, update: {}, create: c });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end1 = new Date(today);
  end1.setDate(end1.getDate() + 2);
  const start2 = new Date(today);
  start2.setDate(start2.getDate() - 5);
  const end2 = new Date(today);
  end2.setDate(end2.getDate() - 1);

  await prisma.booking.upsert({
    where: { id: "c1111111-1111-1111-1111-111111111111" },
    update: {},
    create: {
      id: "c1111111-1111-1111-1111-111111111111",
      clientId: "b1111111-1111-1111-1111-111111111111",
      rentedByStaffId: STAFF_ID,
      status: "booked",
      startDate: today,
      endDate: end1,
      totalPrice: 3800,
      bookingItems: {
        create: [
          { itemId: "a1111111-1111-1111-1111-111111111111", dailyRateAtBooking: 1500, startDate: today, endDate: end1 },
          { itemId: "a4444444-4444-4444-4444-444444444444", dailyRateAtBooking: 400, startDate: today, endDate: end1 },
        ],
      },
      payments: {
        create: [{ amount: 1000, method: "cash", recordedBy: STAFF_ID }],
      },
    },
  });

  await prisma.booking.upsert({
    where: { id: "c2222222-2222-2222-2222-222222222222" },
    update: {},
    create: {
      id: "c2222222-2222-2222-2222-222222222222",
      clientId: "b2222222-2222-2222-2222-222222222222",
      rentedByStaffId: STAFF_ID,
      status: "checked_out",
      startDate: start2,
      endDate: end2,
      totalPrice: 1400,
      bookingItems: {
        create: [
          { itemId: "a2222222-2222-2222-2222-222222222222", dailyRateAtBooking: 1400, startDate: start2, endDate: end2 },
        ],
      },
      checkoutLog: {
        create: [{ checkedOutBy: STAFF_ID }],
      },
    },
  });

  console.log("Seed complete. Admin PIN: 1234 · Staff PIN: 5678");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
