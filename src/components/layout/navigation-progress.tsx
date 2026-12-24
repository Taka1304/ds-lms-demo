"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const MAX_VISIBLE_MS = 15_000;

/**
 * リンクを押してから次の画面が届くまで、画面の上端に線を表示する。
 * loading.tsx を使うと、内容が早く届いても React がしばらく仮の表示を続けて遷移が遅くなるため、この方法にしている。
 */
export function NavigationProgress() {
  const pathname = usePathname();
  // 遷移元のパス。pathname が変われば遷移が終わったとみなす
  const [navigatingFrom, setNavigatingFrom] = useState<string | null>(null);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      // 離脱の確認で「キャンセル」を押したときなど、遷移をやめた場合は消す
      if (!link) {
        setNavigatingFrom(null);
        return;
      }
      if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      if (link.origin !== location.origin || link.pathname === location.pathname) return;
      setNavigatingFrom(location.pathname);
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  // 遷移が中断されても、表示が残り続けないようにする
  useEffect(() => {
    if (navigatingFrom === null) return;
    const timer = setTimeout(() => setNavigatingFrom(null), MAX_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [navigatingFrom]);

  if (navigatingFrom !== pathname) return null;
  return (
    <div
      role="status"
      aria-label="ページを読み込み中"
      className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-primary"
    />
  );
}
