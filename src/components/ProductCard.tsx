import { Link } from "@tanstack/react-router";
import { MapPin, ShoppingCart, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { inr, place, qty } from "@/lib/format";
import { useI18n, type TKey } from "@/lib/i18n";
import type { Product } from "@/lib/queries";

export function unitLabel(t: (k: TKey) => string, unit: string): string {
  const key = `unit_${unit}`;
  const known: string[] = ["unit_kg", "unit_quintal", "unit_ton", "unit_dozen", "unit_litre", "unit_piece", "unit_bunch"];
  return known.includes(key) ? t(key as TKey) : unit;
}

export function ProductImage({ product, className }: { product: Product; className?: string }) {
  if (product.image_url) {
    return <img src={product.image_url} alt={product.name} loading="lazy" className={className} />;
  }
  return (
    <div className={`flex items-center justify-center bg-accent text-6xl ${className ?? ""}`} aria-hidden="true">
      🌾
    </div>
  );
}

export function ProductCard({ product, onAdd }: { product: Product; onAdd?: ((p: Product) => void) | undefined }) {
  const { t } = useI18n();
  const unit = unitLabel(t, product.unit);
  const isOffer = product.original_price !== null && product.original_price > product.price;
  const out = product.stock <= 0;

  return (
    <article className="card-farm flex flex-col overflow-hidden transition-shadow hover:shadow-lift">
      <Link to="/product/$id" params={{ id: product.id }} className="relative block">
        <ProductImage product={product} className="aspect-4/3 w-full object-cover" />
        {isOffer && (
          <span className="absolute top-3 left-3 rounded-full bg-gold px-3 py-1 text-sm font-bold text-gold-foreground">
            {t("offer")}
          </span>
        )}
        {product.farmer_id === null && (
          <span className="absolute top-3 right-3 rounded-full bg-card/90 px-3 py-1 text-sm font-semibold text-muted-foreground">
            {t("sample")}
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="truncate text-xl font-bold text-primary-deep">{product.name}</h3>
        <p className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-primary">{inr(product.price)}</span>
          <span className="text-base text-muted-foreground">/ {unit}</span>
          {isOffer && product.original_price !== null && (
            <span className="text-base text-muted-foreground line-through">{inr(product.original_price)}</span>
          )}
        </p>
        <p className="flex min-w-0 items-center gap-1.5 text-base text-foreground">
          <User className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">{product.farmer_name}</span>
        </p>
        <p className="flex min-w-0 items-center gap-1.5 text-base text-muted-foreground">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{place(product.village, product.district)}</span>
        </p>
        <p className={out ? "text-base font-semibold text-destructive" : "text-base font-medium text-secondary-foreground"}>
          {out ? t("outOfStock") : t("available", { qty: qty(product.stock), unit })}
        </p>
        <div className="mt-auto grid gap-2 pt-2">
          {onAdd && (
            <Button size="big" disabled={out} onClick={() => onAdd(product)}>
              <ShoppingCart aria-hidden="true" />
              {t("addToCart")}
            </Button>
          )}
          <Button asChild size="big" variant="outline">
            <Link to="/product/$id" params={{ id: product.id }}>
              {t("viewDetails")}
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, onAdd }: { products: Product[]; onAdd?: ((p: Product) => void) | undefined }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} onAdd={onAdd} />
      ))}
    </div>
  );
}
