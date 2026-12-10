import { createFileRoute, Link } from "@tanstack/react-router";
import { HandCoins, Mic, Sprout } from "lucide-react";

import heroAsset from "@/assets/hero.jpg.asset.json";
import { LanguageSelect } from "@/components/LanguageSelect";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FarmConnect — From Farm to Home" },
      {
        name: "description",
        content:
          "Buy fresh vegetables, fruits, grains and dairy directly from Indian farmers at fair, clear prices. Farmers sell without middlemen.",
      },
      { property: "og:title", content: "FarmConnect — From Farm to Home" },
      {
        property: "og:description",
        content: "A marketplace that connects farmers directly with consumers. Fresh produce, fair prices.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { t, isFull } = useI18n();
  const features = [
    { icon: Sprout, title: t("feat1Title"), text: t("feat1Text") },
    { icon: HandCoins, title: t("feat2Title"), text: t("feat2Text") },
    { icon: Mic, title: t("feat3Title"), text: t("feat3Text") },
  ];

  return (
    <div className="min-h-screen bg-background">
      <section className="relative isolate overflow-hidden">
        <img
          src={heroAsset.url}
          alt=""
          fetchPriority="high"
          width={1600}
          height={900}
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-primary-deep/85 via-primary-deep/60 to-primary-deep/85" />

        <header className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 sm:px-6">
          <Logo light />
          <div className="flex items-center gap-2">
            <LanguageSelect />
            <Button asChild variant="secondary" size="big" className="hidden sm:inline-flex">
              <Link to="/auth" search={{ mode: "login" }}>
                {t("login")}
              </Link>
            </Button>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-4 pt-14 pb-24 sm:px-6 sm:pt-24 sm:pb-36">
          <p className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-1.5 text-base font-semibold text-gold-foreground">
            🌾 {t("tagline")}
          </p>
          <h1 className="mt-6 max-w-3xl text-4xl leading-tight font-bold text-primary-foreground sm:text-6xl">
            {t("heroTitle")}
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-primary-foreground/90 sm:text-xl">{t("heroSub")}</p>

          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="gold" size="xl">
              <Link to="/auth" search={{ mode: "register" }}>
                {t("getStarted")}
              </Link>
            </Button>
            <Button asChild variant="secondary" size="xl">
              <Link to="/auth" search={{ mode: "login" }}>
                {t("login")}
              </Link>
            </Button>
            <Button asChild variant="outline" size="xl">
              <Link to="/auth" search={{ mode: "register" }}>
                {t("register")}
              </Link>
            </Button>
          </div>
          {!isFull && (
            <p className="mt-6 max-w-xl rounded-xl bg-card/90 px-4 py-2 text-base text-foreground">
              {t("partialLang")}
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto -mt-14 grid max-w-6xl gap-4 px-4 pb-16 sm:grid-cols-3 sm:px-6">
        {features.map((f) => (
          <div key={f.title} className="card-farm p-6">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
              <f.icon className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-2xl font-bold text-primary-deep">{f.title}</h2>
            <p className="mt-2 text-muted-foreground">{f.text}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-border bg-cream py-8 text-center text-muted-foreground">
        <Logo className="justify-center" />
        <p className="mt-2">🌾 {t("tagline")}</p>
      </footer>
    </div>
  );
}
