// Первый админ на чистой базе (сервер после деплоя): сид в рабочем режиме запрещён, а сбросить пароль некому.
//   npm run create-admin -- <логин> "<Имя>"
// Печатает временный пароль; при первом входе система попросит придумать свой.
import { PrismaClient } from "@prisma/client";
import { LOGIN_RE, generatePassword, hashPassword, normalizeLogin } from "../src/lib/password";

const db = new PrismaClient();

async function main() {
  const login = normalizeLogin(process.argv[2] ?? "");
  const name = (process.argv[3] ?? "").trim() || "Админ";
  if (!LOGIN_RE.test(login)) {
    console.error('Укажите логин (латиница, цифры, _ и ., 3–32 символа): npm run create-admin -- admin "Админ"');
    process.exitCode = 1;
    return;
  }
  if (await db.user.findUnique({ where: { login }, select: { id: true } })) {
    console.error(`Логин «${login}» уже занят. Забыли пароль — npm run reset-password -- ${login}`);
    process.exitCode = 1;
    return;
  }
  const password = generatePassword();
  await db.user.create({
    data: { login, name, isAdmin: true, mustChangePassword: true, passwordHash: await hashPassword(password) },
  });
  console.log(`Админ ${name} (@${login}) создан. Временный пароль: ${password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
