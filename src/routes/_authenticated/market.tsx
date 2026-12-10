import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";

import { ProductGrid } from "@/components/ProductCard";
import { Input } from "@/components/ui/input";
import { useCart } from "@/hooks/use-cart";
import { useMe } from "@/hooks/use-me";
import { CATEGORIES } from "@/lib/format";
import { useI18n, type TKey } from "@/lib/i18n";
import { productsQuery } from "@/lib/queries";
import { searchTerms } from "@/lib/voice";
import { cn } from "@/lib/utils";

interface MarketSearch {
  q?: string;
  cat?: string;
  loc?: string;
  max?: number;
  sort?: "low" | "high";
}

export const Route = createFileRoute("/_authenticated/market")({
  validateSearch: (s: Record<string, unknown>): MarketSearch => {
    const out: MarketSearch = {};
    const q = s["q"];
    const cat = s["cat"];
    const loc = s["loc"];
    const max = Number(s["max"]);
    const sort = s["sort"];
    if (typeof q === "string" && q !== "") out.q = q;
    if (typeof cat === "string" && cat !== "") out.cat = cat;
    if (typeof loc === "string" && loc !== "") out.loc = loc;
    if (Number.isFinite(max) && max > 0) out.max = max;
    if (sort === "low" || sort === "high") out.sort = sort;
    return out;
  },
  head: () => ({ meta: [{ title: "Market — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery()),
  component: Market,
});

const selectCls = "h-12 w-full rounded-xl border border-input bg-card px-3 text-base text-foreground";

function Market() {
  const { t } = useI18n();
  const { role } = useMe();
  const cart = useCart();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: products } = useSuspenseQuery(productsQuery());

  // Changing one filter keeps the others; an empty value removes that filter.
  function update(patch: MarketSearch, remove: (keyof MarketSearch)[] = []) {
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next: MarketSearch = { ...prev, ...patch };
        for (const k of remove) delete next[k];
        return next;
      },
    });
  }

  const locations = [...new Set(products.map((p) => p.district).filter((d) => d !== ""))].sort();
  const terms = searchTerms(search.q ?? "");
  let shown = products.filter((p) => {
    if (terms.length > 0 && !terms.some((term) => p.name.toLowerCase().includes(term))) return false;
    if (search.cat && p.category !== search.cat) return false;
    if (search.loc && p.district !== search.loc) return false;
    if (search.max !== undefined && p.price > search.max) return false;
    return true;
  });
  if (search.sort === "low") shown = [...shown].sort((a, b) => a.price - b.price);
  if (search.sort === "high") shown = [...shown].sort((a, b) => b.price - a.price);

  return (
    <div className="grid gap-5">
      <h1 className="text-3xl font-bold text-primary-deep">{t("market")}</h1>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={search.q ?? ""}
          onChange={(e) => (e.target.value ? update({ q: e.target.value }) : update({}, ["q"]))}
          placeholder={t("searchPlaceholder")}
          aria-label={t("search")}
          className="h-14 rounded-2xl bg-card pl-13 text-lg md:text-lg"
        />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={!search.cat} onClick={() => update({}, ["cat"])}>
          {t("all")}
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c.id} active={search.cat === c.id} onClick={() => update({ cat: c.id })}>
            <span aria-hidden="true">{c.emoji}</span> {t(`cat_${c.id}` as TKey)}
          </Chip>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-base font-medium">
          {t("location")}
          <select value={search.loc ?? ""} onChange={(e) => (e.target.value ? update({ loc: e.target.value }) : update({}, ["loc"]))} className={selectCls}>
            <option value="">{t("allLocations")}</option>
            {locations.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-base font-medium">
          {t("maxPrice")}
          <Input
            type="number"
            min={1}
            inputMode="numeric"
            value={search.max ?? ""}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (e.target.value !== "" && n > 0) update({ max: n });
              else update({}, ["max"]);
            }}
            className="h-12 rounded-xl bg-card text-base md:text-base"
          />
        </label>
        <label className="grid gap-1 text-base font-medium">
          {t("sort")}
          <select
            value={search.sort ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "low" || v === "high") update({ sort: v });
              else update({}, ["sort"]);
            }}
            className={selectCls}
          >
            <option value="">{t("sortNewest")}</option>
            <option value="low">{t("sortLow")}</option>
            <option value="high">{t("sortHigh")}</option>
          </select>
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="card-farm p-8 text-center text-lg text-muted-foreground">{t("noResults")}</p>
      ) : (
        <ProductGrid products={shown} onAdd={role === "consumer" ? (p) => void cart.add(p) : undefined} />
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full border-2 px-4 py-2 text-base font-semibold whitespace-nowrap transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50",
      )}
    >
      {children}
    </button>
  );
}
