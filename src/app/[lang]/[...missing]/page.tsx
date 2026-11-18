import { notFound } from "next/navigation";

// Любой неизвестный адрес → своя страница «Не найдено» (корневой макет теперь внутри [lang]).
export default function Missing() {
  notFound();
}
