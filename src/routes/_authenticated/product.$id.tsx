import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, MapPin, Minus, Plus, ShoppingCart, User } from "lucide-react";
import { useState } from "react";

import { ProductImage, unitLabel } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";
import { useMe } from "@/hooks/use-me";
import { inr, place, qty } from "@/lib/format";
import { useI18n, type TKey } from "@/lib/i18n";
import { clampQuantity } from "@/lib/orders";
import { productQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/product/$id")({
  head: () => ({ meta: [{ title: "Product — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(productQuery(params.id));
    if (!product) throw notFound();
    return null;
  },
  notFoundComponent: () => (
    <div className="card-farm p-8 text-center">
      <p className="text-lg text-muted-foreground">This product is no longer available.</p>
      <Button asChild size="big" className="mt-4">
        <Link to="/market">Market</Link>
      </Button>
    </div>
  ),
  errorComponent: () => <p className="card-farm p-8 text-center text-lg text-destructive">Could not load this product.</p>,
  component: ProductPage,
});

function ProductPage() {
  const { id } = Route.useParams();
  const { t, lang } = useI18n();
  const { role } = useMe();
  const cart = useCart();
  const { data: product } = useSuspenseQuery(productQuery(id));
  const [amount, setAmount] = useState(1);
  if (!product) return null;

  const unit = unitLabel(t, product.unit);
  const out = product.stock <= 0;
  const farmer = (
    <span className="inline-flex min-w-0 items-center gap-2">
      <User className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="truncate font-semibold">{product.farmer_name}</span>
    </span>
  );

  return (
    <div className="grid gap-5">
      <Link to="/market" className="inline-flex items-center gap-2 text-base font-semibold text-primary">
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t("back")}
      </Link>
      <div className="grid gap-6 md:grid-cols-2">
        <ProductImage product={product} className="aspect-4/3 w-full rounded-3xl object-cover shadow-soft" />
        <div className="grid content-start gap-3">
          <p className="text-base font-semibold text-secondary-foreground">{t(`cat_${product.category}` as TKey)}</p>
          <h1 className="text-4xl font-bold text-primary-deep">{product.name}</h1>
          <p className="flex items-baseline gap-2">
            <span className="text-4xl font-bold text-primary">{inr(product.price)}</span>
            <span className="text-lg text-muted-foreground">/ {unit}</span>
            {product.original_price !== null && product.original_price > product.price && (
              <span className="text-lg text-muted-foreground line-through">{inr(product.original_price)}</span>
            )}
          </p>
          <p className={out ? "text-lg font-semibold text-destructive" : "text-lg font-medium text-secondary-foreground"}>
            {out ? t("outOfStock") : t("available", { qty: qty(product.stock), unit })}
          </p>
          {product.description && <p className="text-lg text-foreground">{product.description}</p>}

          <div className="card-farm grid gap-2 p-4 text-lg">
            <p className="text-sm font-semibold text-muted-foreground">{t("soldBy")}</p>
            {product.farmer_id ? (
              <Link to="/farmer/$id" params={{ id: product.farmer_id }} className="text-primary-deep underline-offset-4 hover:underline">
                {farmer}
              </Link>
            ) : (
              farmer
            )}
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <MapPin className="size-5 shrink-0" aria-hidden="true" />
              {[place(product.village, product.district), product.state].filter(Boolean).join(", ")}
            </span>
            {product.harvest_date && (
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
                {t("harvested", { date: new Date(product.harvest_date).toLocaleDateString(lang === "en" ? "en-IN" : `${lang}-IN`, { dateStyle: "medium" }) })}
              </span>
            )}
          </div>

          {role === "consumer" && !out && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 rounded-2xl border border-border bg-card p-1">
                <Button type="button" variant="ghost" size="big" aria-label="−" onClick={() => setAmount((a) => clampQuantity(a - 1, product.stock))}>
                  <Minus aria-hidden="true" />
                </Button>
                <span className="min-w-12 text-center text-xl font-bold" aria-live="polite">
                  {amount}
                </span>
                <Button type="button" variant="ghost" size="big" aria-label="+" onClick={() => setAmount((a) => clampQuantity(a + 1, product.stock))}>
                  <Plus aria-hidden="true" />
                </Button>
              </div>
              <Button size="xl" className="grow" onClick={() => void cart.add(product, amount)}>
                <ShoppingCart aria-hidden="true" />
                {t("addToCart")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
