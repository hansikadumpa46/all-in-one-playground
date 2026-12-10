import { Globe } from "lucide-react";

import { LANGUAGES, useI18n, type LangCode } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LanguageSelect({ className }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <label
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-3 text-foreground shadow-soft",
        className,
      )}
    >
      <Globe className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="sr-only">{t("language")}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as LangCode)}
        className="h-full max-w-36 cursor-pointer bg-transparent text-base font-medium outline-hidden"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
