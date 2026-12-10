import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BadgeIndianRupee, CheckCircle2, ClipboardList, History, Package, PackageCheck, Plus, Search, Tractor, User } from "lucide-react";
import { useState, type FormEvent } from "react";

import { ProductGrid } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCart } from "@/hooks/use-cart";
import { useMe } from "@/hooks/use-me";
import { CATEGORIES, inr, place } from "@/lib/format";
import { useI18n, type TKey } from "@/lib/i18n";
import { farmerProductsQuery, ordersQuery, productsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Home — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { role } = useMe();
  return role === "farmer" ? <FarmerDashboard /> : <ConsumerHome />;
}

function FarmerDashboard() {
  const { t } = useI18n();
  const { userId, profile } = useMe();
  const { data: products } = useSuspenseQuery(farmerProductsQuery(userId));
  const { data: orders } = useSuspenseQuery(ordersQuery(userId, "farmer"));

  const completed = orders.filter((o) => o.status === "completed");
  const stats = [
    { label: t("totalProducts"), value: String(products.length), icon: Package },
    { label: t("inStock"), value: String(products.filter((p) => p.stock > 0).length), icon: PackageCheck },
    { label: t("ordersReceived"), value: String(orders.length), icon: ClipboardList },
    { label: t("completedOrders"), value: String(completed.length), icon: CheckCircle2 },
    { label: t("totalSales"), value: inr(completed.reduce((s, o) => s + o.total, 0)), icon: BadgeIndianRupee },
  ];
  const pending = orders.filter((o) => o.status === "pending").length;

  return (
    <div className="grid gap-6">
      <section className="rounded-3xl bg-leaf p-6 text-primary-foreground shadow-lift sm:p-8">
        <p className="text-lg opacity-90">🌾 {t("tagline")}</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{t("welcome", { name: profile.full_name || t("farmer") })}</h1>
        <Button asChild variant="gold" size="xl" className="mt-5">
          <Link to="/my-products" search={{ add: true }}>
            <Plus aria-hidden="true" />
            {t("addProduct")}
          </Link>
        </Button>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="card-farm p-4 last:col-span-2 lg:last:col-span-1">
            <s.icon className="size-7 text-primary" aria-hidden="true" />
            <p className="mt-2 text-3xl font-bold text-primary-deep">{s.value}</p>
            <p className="text-base text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <BigLink to="/my-products" icon={Package} label={t("myProducts")} />
        <BigLink to="/orders" icon={Tractor} label={`${t("incomingOrders")}${pending > 0 ? ` (${pending})` : ""}`} />
        <BigLink to="/orders" tab="history" icon={History} label={t("orderHistory")} />
        <BigLink to="/profile" icon={User} label={t("editProfile")} />
      </section>
    </div>
  );
}

function BigLink(props: { to: "/my-products" | "/orders" | "/profile"; tab?: "history"; icon: typeof Package; label: string }) {
  const body = (
    <>
      <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <props.icon className="size-7" aria-hidden="true" />
      </span>
      <span className="min-w-0 text-xl font-bold text-primary-deep">{props.label}</span>
    </>
  );
  const cls = "card-farm flex items-center gap-4 p-4 transition-shadow hover:shadow-lift";
  if (props.to === "/orders") {
    return (
      <Link to="/orders" search={props.tab ? { tab: props.tab } : {}} className={cls}>
        {body}
      </Link>
    );
  }
  return (
    <Link to={props.to} className={cls}>
      {body}
    </Link>
  );
}

function ConsumerHome() {
  const { t } = useI18n();
  const { profile } = useMe();
  const cart = useCart();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const { data: products } = useSuspenseQuery(productsQuery());

  const inStock = products.filter((p) => p.stock > 0);
  const offers = inStock.filter((p) => p.original_price !== null && p.original_price > p.price);
  const onAdd = (p: (typeof products)[number]) => void cart.add(p);

  // Farmers are "near" when their village or district matches the buyer's village or city.
  const home = profile.village.trim().toLowerCase();
  const farmers = new Map<string, { id: string | null; name: string; where: string; near: boolean }>();
  for (const p of products) {
    const key = p.farmer_id ?? `sample:${p.farmer_name}`;
    if (farmers.has(key)) continue;
    const near = home !== "" && (p.village.toLowerCase() === home || p.district.toLowerCase() === home);
    farmers.set(key, { id: p.farmer_id, name: p.farmer_name, where: place(p.village, p.district), near });
  }
  const all = [...farmers.values()];
  const nearby = all.filter((f) => f.near);
  const shownFarmers = (nearby.length > 0 ? nearby : all).slice(0, 8);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    void navigate({ to: "/market", search: q.trim() ? { q: q.trim() } : {} });
  }

  return (
    <div className="grid gap-8">
      <section className="rounded-3xl bg-leaf p-6 text-primary-foreground shadow-lift sm:p-8">
        <p className="text-lg opacity-90">🌾 {t("tagline")}</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{t("welcome", { name: profile.full_name || t("consumer") })}</h1>
        <form onSubmit={onSearch} className="mt-5 grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("search")}
            className="h-14 rounded-2xl border-0 bg-card text-lg text-foreground md:text-lg"
          />
          <Button type="submit" variant="gold" size="xl" aria-label={t("search")}>
            <Search aria-hidden="true" />
            <span className="hidden sm:inline">{t("search")}</span>
          </Button>
        </form>
      </section>

      <section>
        <h2 className="text-2xl font-bold text-primary-deep">{t("categories")}</h2>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
          {CATEGORIES.map((c) => (
            <Link
              key={c.id}
              to="/market"
              search={{ cat: c.id }}
              className="card-farm flex min-w-0 flex-col items-center gap-1 p-3 text-center transition-shadow hover:shadow-lift"
            >
              <span className="text-4xl" aria-hidden="true">
                {c.emoji}
              </span>
              <span className="max-w-full text-sm leading-tight font-semibold break-words text-foreground">
                {t(`cat_${c.id}` as TKey)}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {offers.length > 0 && (
        <Shelf title={`⭐ ${t("specialOffers")}`}>
          <ProductGrid products={offers.slice(0, 4)} onAdd={onAdd} />
        </Shelf>
      )}

      <Shelf title={t("featured")} more>
        <ProductGrid products={[...inStock].sort((a, b) => (b.harvest_date ?? "").localeCompare(a.harvest_date ?? "")).slice(0, 4)} onAdd={onAdd} />
      </Shelf>

      <Shelf title={nearby.length > 0 ? t("nearbyFarmers") : t("allFarmers")}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {shownFarmers.map((f) => {
            const body = (
              <>
                <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  <Tractor className="size-6" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-lg font-bold text-primary-deep">{f.name}</span>
                  <span className="block truncate text-base text-muted-foreground">{f.where}</span>
                </span>
              </>
            );
            return f.id ? (
              <Link key={f.id} to="/farmer/$id" params={{ id: f.id }} className="card-farm flex items-center gap-3 p-4 hover:shadow-lift">
                {body}
              </Link>
            ) : (
              <div key={f.name} className="card-farm flex items-center gap-3 p-4">
                {body}
              </div>
            );
          })}
        </div>
      </Shelf>

      <Shelf title={t("recentlyAdded")} more>
        <ProductGrid products={products.slice(0, 4)} onAdd={onAdd} />
      </Shelf>
    </div>
  );
}

function Shelf({ title, more = false, children }: { title: string; more?: boolean; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <section>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 className="truncate text-2xl font-bold text-primary-deep">{title}</h2>
        {more && (
          <Link to="/market" className="text-base font-semibold text-primary underline-offset-4 hover:underline">
            {t("viewAll")}
          </Link>
        )}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}
