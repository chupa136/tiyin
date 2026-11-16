// Аварийный сброс пароля прямо на сервере — когда сбросить некому (например, админ забыл свой).
//   npm run reset-password -- <логин>
// Печатает новый временный пароль; при входе система попросит придумать свой. Все входы пользователя сбрасываются.
import { PrismaClient } from "@prisma/client";
import { generatePassword, hashPassword, normalizeLogin } from "../src/lib/password";

const db = new PrismaClient();

async function main() {
  const login = normalizeLogin(process.argv[2] ?? "");
  if (!login) {
    console.error("Укажите логин: npm run reset-password -- admin");
    process.exitCode = 1;
    return;
  }
  const user = await db.user.findUnique({ where: { login }, select: { id: true, name: true } });
  if (!user) {
    console.error(`Пользователь «${login}» не найден`);
    process.exitCode = 1;
    return;
  }
  const password = generatePassword();
  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLogins: 0, lockedUntil: null, blockedAt: null },
    }),
    db.session.deleteMany({ where: { userId: user.id } }),
  ]);
  console.log(`${user.name} (@${login}) — временный пароль: ${password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
