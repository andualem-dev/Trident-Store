import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const ADMIN_ID = "11111111-1111-1111-1111-111111111111";
const STAFF_ID = "22222222-2222-2222-2222-222222222222";

/** Ensures default staff PINs exist after pin_hash migration. */
export async function seedPins(prisma = new PrismaClient()) {
  const adminPin = await bcrypt.hash("1234", 10);
  const staffPin = await bcrypt.hash("5678", 10);

  await prisma.user.upsert({
    where: { id: ADMIN_ID },
    update: { pinHash: adminPin },
    create: {
      id: ADMIN_ID,
      name: "Selam Admin",
      phone: "+251900000001",
      role: UserRole.admin,
      pinHash: adminPin,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { id: STAFF_ID },
    update: { pinHash: staffPin },
    create: {
      id: STAFF_ID,
      name: "Dawit Staff",
      phone: "+251900000002",
      role: UserRole.staff,
      pinHash: staffPin,
      isActive: true,
    },
  });
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedPins(prisma)
    .then(() => console.log("Staff PINs ready. Admin: 1234 · Staff: 5678"))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
