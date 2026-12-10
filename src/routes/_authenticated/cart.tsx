import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Minus, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ProductImage, unitLabel } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/hooks/use-cart";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { inr } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cartTotal, clampQuantity, lineTotal } from "@/lib/orders";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/cart")({
  head: () => ({ meta: [{ title: "Cart — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  component: CartPage,
});

interface Placed {
  id: string;
  code: string;
  total: number;
  farmer_name: string;
}

function CartPage() {
  const { t } = useI18n();
  const { userId, profile, priv } = useMe();
  const cart = useCart();
  const qc = useQueryClient();
  const [fulfilment, setFulfilment] = useState<"delivery" | "pickup">("delivery");
  const [name, setName] = useState(profile.full_name);
  const [phone, setPhone] = useState(priv.phone);
  const [address, setAddress] = useState(priv.address);
  const [placed, setPlaced] = useState<Placed[] | null>(null);

  const lines = cart.entries.map((e) => ({ price: e.product.price, quantity: e.quantity }));
  const total = cartTotal(lines);

  const place = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("place_order", {
        p_fulfilment: fulfilment,
        p_address: address.trim(),
        p_name: name.trim(),
        p_phone: phone.trim(),
      });
      if (error) throw new Error(error.message);
      return data as unknown as Placed[];
    },
    onSuccess: (orders) => {
      setPlaced(orders);
      void qc.invalidateQueries({ queryKey: ["cart", userId] });
      void qc.invalidateQueries({ queryKey: ["orders"] });
      void qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err) => {
      const m = err.message;
      if (m.includes("INSUFFICIENT_STOCK:")) toast.error(t("notEnoughStock", { name: m.split("INSUFFICIENT_STOCK:")[1] ?? "" }));
      else if (m.includes("ADDRESS_REQUIRED")) toast.error(t("addressRequired"));
      else toast.error(t("somethingWrong"));
      void qc.invalidateQueries({ queryKey: ["cart", userId] });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (fulfilment === "delivery" && address.trim() === "") {
      toast.error(t("addressRequired"));
      return;
    }
    place.mutate();
  }

  if (placed) {
    return (
      <div className="card-farm mx-auto max-w-xl p-8 text-center">
        <CheckCircle2 className="mx-auto size-20 text-primary" aria-hidden="true" />
        <h1 className="mt-3 text-4xl font-bold text-primary-deep">{t("orderPlaced")}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{t("orderPlacedText")}</p>
        <ul className="mt-5 grid gap-2">
          {placed.map((o) => (
            <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-accent p-4 text-left">
              <span className="min-w-0">
                <span className="block text-sm text-muted-foreground">{t("orderId")}</span>
                <span className="block text-xl font-bold tracking-wide text-primary-deep">{o.code}</span>
                <span className="block truncate text-base text-muted-foreground">{o.farmer_name}</span>
              </span>
              <span className="text-xl font-bold text-primary">{inr(o.total)}</span>
            </li>
          ))}
        </ul>
        <Button asChild size="xl" className="mt-6 w-full">
          <Link to="/orders">{t("viewOrders")}</Link>
        </Button>
      </div>
    );
  }

  if (!cart.isLoading && cart.entries.length === 0) {
    return (
      <div className="card-farm mx-auto max-w-xl p-8 text-center">
        <p className="text-6xl" aria-hidden="true">
          🧺
        </p>
        <h1 className="mt-3 text-3xl font-bold text-primary-deep">{t("emptyCart")}</h1>
        <Button asChild size="xl" className="mt-6">
          <Link to="/market">{t("browseMarket")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section className="grid content-start gap-3">
        <h1 className="text-3xl font-bold text-primary-deep">{t("yourCart")}</h1>
        {cart.entries.map((e) => {
          const p = e.product;
          const setTo = (n: number) => cart.setQty.mutate({ productId: p.id, quantity: clampQuantity(n, Math.max(p.stock, 1)) });
          return (
            <article key={e.id} className="card-farm grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 p-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
              <ProductImage product={p} className="aspect-square w-full rounded-xl object-cover" />
              <div className="grid min-w-0 gap-1.5">
                <h2 className="truncate text-xl font-bold text-primary-deep">{p.name}</h2>
                <p className="truncate text-base text-muted-foreground">
                  {inr(p.price)} / {unitLabel(t, p.unit)} · {p.farmer_name}
                </p>
                {e.quantity > p.stock && <p className="text-base font-semibold text-destructive">{t("notEnoughStock", { name: p.name })}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 rounded-xl border border-border p-0.5">
                    <Button type="button" variant="ghost" size="big" aria-label={`− ${p.name}`} disabled={e.quantity <= 1} onClick={() => setTo(e.quantity - 1)}>
                      <Minus aria-hidden="true" />
                    </Button>
                    <span className="min-w-10 text-center text-lg font-bold">{e.quantity}</span>
                    <Button type="button" variant="ghost" size="big" aria-label={`+ ${p.name}`} disabled={e.quantity >= p.stock} onClick={() => setTo(e.quantity + 1)}>
                      <Plus aria-hidden="true" />
                    </Button>
                  </div>
                  <Button type="button" variant="ghost" size="big" className="text-destructive" onClick={() => cart.remove.mutate(p.id)}>
                    <Trash2 aria-hidden="true" />
                    {t("remove")}
                  </Button>
                  <span className="ml-auto text-xl font-bold text-primary">{inr(lineTotal({ price: p.price, quantity: e.quantity }))}</span>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <form onSubmit={onSubmit} className="card-farm grid content-start gap-4 p-5">
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-lg font-bold text-primary-deep">{t("howReceive")}</legend>
          {(["delivery", "pickup"] as const).map((v) => (
            <label
              key={v}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3.5 text-lg font-semibold",
                fulfilment === v ? "border-primary bg-accent" : "border-border",
              )}
            >
              <input type="radio" name="fulfilment" value={v} checked={fulfilment === v} onChange={() => setFulfilment(v)} className="size-5 accent-primary" />
              {v === "delivery" ? `🚚 ${t("delivery")}` : `🧑‍🌾 ${t("pickup")}`}
            </label>
          ))}
        </fieldset>
        <div className="grid gap-1.5">
          <Label htmlFor="c-name" className="text-base">
            {t("yourName")}
          </Label>
          <Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} required className="h-12 rounded-xl text-base md:text-base" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="c-phone" className="text-base">
            {t("contactNumber")}
          </Label>
          <Input id="c-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required className="h-12 rounded-xl text-base md:text-base" />
        </div>
        {fulfilment === "delivery" && (
          <div className="grid gap-1.5">
            <Label htmlFor="c-address" className="text-base">
              {t("address")}
            </Label>
            <Textarea id="c-address" value={address} onChange={(e) => setAddress(e.target.value)} rows={3} className="rounded-xl text-base md:text-base" />
          </div>
        )}
        <dl className="grid gap-1 border-t border-border pt-3 text-lg">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t("subtotal")}</dt>
            <dd className="font-semibold">{inr(total)}</dd>
          </div>
          <div className="flex justify-between text-2xl font-bold text-primary-deep">
            <dt>{t("total")}</dt>
            <dd>{inr(total)}</dd>
          </div>
        </dl>
        <Button type="submit" size="xl" disabled={place.isPending || cart.entries.length === 0}>
          {t("confirmOrder")}
        </Button>
      </form>
    </div>
  );
}
