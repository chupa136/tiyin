"use server";

import { refresh } from "next/cache";
import { getContext } from "@/lib/context";
import { markAllRead } from "@/lib/notifications";

export async function markAllReadAction(): Promise<void> {
  const { user } = await getContext();
  await markAllRead(user.id);
  refresh(); // обновить цифру на колокольчике
}
