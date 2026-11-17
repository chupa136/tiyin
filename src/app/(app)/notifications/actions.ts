"use server";

import { getContext } from "@/lib/context";
import { markAllRead } from "@/lib/notifications";

export async function markAllReadAction(): Promise<void> {
  const { user } = await getContext();
  await markAllRead(user.id);
  // Без refresh(): иначе список сразу перерисуется «прочитанным» и пропадут отметки «Новое»
}
