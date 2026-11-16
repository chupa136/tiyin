import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { GENERATED_PASSWORD_LENGTH } from "@/config/app";

const BCRYPT_COST = 10;
/** Без похожих символов: 0/O, 1/l/I. */
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generatePassword(length = GENERATED_PASSWORD_LENGTH): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** Логин: латиница в нижнем регистре, цифры, _ и .; 3–32 символа. */
export const LOGIN_RE = /^[a-z0-9_.]{3,32}$/;

export function normalizeLogin(login: string): string {
  return login.trim().toLowerCase();
}
