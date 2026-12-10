import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MapPin, Phone, Star, User } from "lucide-react";

import { ProductGrid } from "@/components/ProductCard";
import { useCart } from "@/hooks/use-cart";
import { useMe } from "@/hooks/use-me";
import { useI18n } from "@/lib/i18n";
import { farmerProductsQuery, farmerRatingsQuery, profileQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/farmer/$id")({
  head: () => ({ meta: [{ title: "Farmer — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  component: FarmerPage,
});

function FarmerPage() {
  const { id } = Route.useParams();
  const { t } = useI18n();
  const { role } = useMe();
  const cart = useCart();
  const { data: farmer } = useSuspenseQuery(profileQuery(id));
  const { data: products } = useSuspenseQuery(farmerProductsQuery(id));
  const { data: rating } = useSuspenseQuery(farmerRatingsQuery(id));

  if (!farmer) return <p className="card-farm p-8 text-center text-lg text-muted-foreground">{t("noResults")}</p>;

  return (
    <div className="grid gap-6">
      <Link to="/market" className="inline-flex items-center gap-2 text-base font-semibold text-primary">
        <ArrowLeft className="size-5" aria-hidden="true" />
        {t("back")}
      </Link>
      <section className="card-farm grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-5">
        {farmer.avatar_url ? (
          <img src={farmer.avatar_url} alt="" className="size-24 rounded-full object-cover" />
        ) : (
          <span className="flex size-24 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <User className="size-10" aria-hidden="true" />
          </span>
        )}
        <div className="grid min-w-0 gap-1 text-lg">
          <h1 className="truncate text-3xl font-bold text-primary-deep">{farmer.full_name}</h1>
          <p className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="size-5 shrink-0" aria-hidden="true" />
            {[farmer.village, farmer.district, farmer.state].filter(Boolean).join(", ")}
          </p>
          <p className="flex items-center gap-2">
            <Star className="size-5 shrink-0 fill-gold text-gold" aria-hidden="true" />
            {rating.n === 0 ? t("noRatings") : t("ratingsCount", { avg: rating.avg, n: rating.n })}
          </p>
          <p className="flex items-center gap-2">
            <Phone className="size-5 shrink-0 text-primary" aria-hidden="true" />
            {farmer.public_phone ? (
              <a href={`tel:${farmer.public_phone}`} className="font-semibold underline underline-offset-4">
                {farmer.public_phone}
              </a>
            ) : (
              <span className="text-muted-foreground">{t("contactHidden")}</span>
            )}
          </p>
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-2xl font-bold text-primary-deep">
          {t("productsListed")} ({products.length})
        </h2>
        <ProductGrid products={products} onAdd={role === "consumer" ? (p) => void cart.add(p) : undefined} />
      </section>
    </div>
  );
}
