import "server-only";
import { cn } from "@/lib/utils";
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import python from "shiki/langs/python.mjs";
import darkPlus from "shiki/themes/dark-plus.mjs";
import lightPlus from "shiki/themes/light-plus.mjs";

const highlighterPromise = createHighlighterCore({
  langs: [python],
  themes: [lightPlus, darkPlus],
  engine: createJavaScriptRegexEngine(),
});

/**
 * @description 読み取り専用の Python コードの表示。編集用のエディタは読み込みが重いため、サーバーで色付けする
 */
export async function CodeViewer({ code, className }: { code: string; className?: string }) {
  const highlighter = await highlighterPromise;
  const { tokens: lines } = highlighter.codeToTokens(code, {
    lang: "python",
    themes: { light: "light-plus", dark: "dark-plus" },
    defaultColor: false,
  });

  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: キーボードでもスクロールできるようにする
    <pre tabIndex={0} aria-label="コード" className={cn("overflow-auto font-mono text-sm leading-5", className)}>
      <code className="block w-max min-w-full [counter-reset:line]">
        {lines.map((line, index) => (
          <span
            key={`${index + 1}`}
            className="block min-h-5 before:mr-4 before:inline-block before:w-8 before:select-none before:text-right before:text-muted-foreground before:content-[counter(line)] before:[counter-increment:line]"
          >
            {line.map((token) => (
              <span
                key={token.offset}
                style={token.htmlStyle as React.CSSProperties}
                className="text-(--shiki-light) dark:text-(--shiki-dark)"
              >
                {token.content}
              </span>
            ))}
            {"\n"}
          </span>
        ))}
      </code>
    </pre>
  );
}
