import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, MapPin, Phone, Star, User } from "lucide-react";
import { toast } from "sonner";

import { unitLabel } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { inr, qty } from "@/lib/format";
import { useI18n, type TKey } from "@/lib/i18n";
import { allowedNextStatuses, ORDER_FLOW, type OrderStatus } from "@/lib/orders";
import { myRatingsQuery, ordersQuery, type OrderWithItems } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/orders")({
  validateSearch: (s: Record<string, unknown>): { tab?: "history" } => (s["tab"] === "history" ? { tab: "history" } : {}),
  head: () => ({ meta: [{ title: "Orders — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  component: OrdersPage,
});

const ACTION_LABEL: Record<OrderStatus, TKey> = {
  pending: "status_pending",
  accepted: "accept",
  ready: "markReady",
  completed: "markCompleted",
  cancelled: "reject",
};

function OrdersPage() {
  const { t } = useI18n();
  const { userId, role } = useMe();
  const search = Route.useSearch();
  const { data: orders } = useSuspenseQuery(ordersQuery(userId, role));
  const { data: ratings } = useSuspenseQuery(myRatingsQuery(userId));
  const qc = useQueryClient();

  const move = useMutation({
    mutationFn: async (v: { id: string; status: OrderStatus }) => {
      const { error } = await supabase.rpc("update_order_status", { p_order_id: v.id, p_status: v.status });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success(t("statusUpdated"));
      void qc.invalidateQueries({ queryKey: ["orders"] });
      void qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: () => {
      toast.error(t("somethingWrong"));
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
  });

  const rate = useMutation({
    mutationFn: async (v: { order: OrderWithItems; rating: number }) => {
      if (!v.order.farmer_id) return;
      const { error } = await supabase
        .from("ratings")
        .insert({ order_id: v.order.id, farmer_id: v.order.farmer_id, consumer_id: userId, rating: v.rating });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success(t("rated"));
      void qc.invalidateQueries({ queryKey: ["ratings"] });
    },
    onError: () => toast.error(t("somethingWrong")),
  });

  const isHistory = (o: OrderWithItems) => o.status === "completed" || o.status === "cancelled";
  const tab = search.tab === "history" ? "history" : "incoming";
  const shown = role === "farmer" ? orders.filter((o) => (tab === "history" ? isHistory(o) : !isHistory(o))) : orders;

  return (
    <div className="grid gap-5">
      <h1 className="text-3xl font-bold text-primary-deep">{role === "farmer" ? t("orders") : t("myOrders")}</h1>

      {role === "farmer" && (
        <div className="grid max-w-md grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5">
          <Link to="/orders" replace className={cn("rounded-xl py-3 text-center text-lg font-semibold", tab === "incoming" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
            {t("incomingOrders")}
          </Link>
          <Link to="/orders" search={{ tab: "history" }} replace className={cn("rounded-xl py-3 text-center text-lg font-semibold", tab === "history" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
            {t("orderHistory")}
          </Link>
        </div>
      )}

      {shown.length === 0 && <p className="card-farm p-8 text-center text-lg text-muted-foreground">{t("noOrders")}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((o) => {
          const next = allowedNextStatuses(role, o.status);
          const myRating = ratings.find((r) => r.order_id === o.id)?.rating;
          return (
            <article key={o.id} className="card-farm grid content-start gap-3 p-5" data-testid={`order-${o.code}`}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{t("orderId")}</p>
                  <h2 className="text-xl font-bold tracking-wide text-primary-deep">{o.code}</h2>
                  <p className="text-base text-muted-foreground">{new Date(o.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
                <StatusBadge status={o.status} />
              </div>

              {o.status !== "cancelled" && <Tracker status={o.status} />}

              <ul className="grid gap-1 rounded-xl bg-muted p-3 text-base">
                {o.order_items.map((i) => (
                  <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <span className="truncate">
                      {i.product_name} × {qty(i.quantity)} {unitLabel(t, i.unit)}
                    </span>
                    <span className="font-semibold">{inr(i.line_total)}</span>
                  </li>
                ))}
                <li className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-t border-border pt-1 text-lg font-bold text-primary-deep">
                  <span>{t("total")}</span>
                  <span>{inr(o.total)}</span>
                </li>
              </ul>

              <div className="grid gap-1 text-base">
                <p className="font-semibold">{o.fulfilment === "delivery" ? `🚚 ${t("delivery")}` : `🧑‍🌾 ${t("pickup")}`}</p>
                {role === "farmer" ? (
                  <>
                    <p className="flex items-center gap-2">
                      <User className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      {t("customer")}: {o.customer_name}
                    </p>
                    {o.customer_phone && (
                      <p className="flex items-center gap-2">
                        <Phone className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        <a href={`tel:${o.customer_phone}`} className="underline underline-offset-4">
                          {o.customer_phone}
                        </a>
                      </p>
                    )}
                    {o.fulfilment === "delivery" && o.delivery_address && (
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                        {o.delivery_address}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <User className="size-4 shrink-0" aria-hidden="true" />
                    {o.farmer_name}
                  </p>
                )}
              </div>

              {next.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {next.map((s) => (
                    <Button
                      key={s}
                      size="big"
                      variant={s === "cancelled" ? "outline" : "default"}
                      className={cn("grow", s === "cancelled" && "text-destructive")}
                      disabled={move.isPending}
                      onClick={() => move.mutate({ id: o.id, status: s })}
                    >
                      {role === "consumer" ? t("cancelOrder") : t(ACTION_LABEL[s])}
                    </Button>
                  ))}
                </div>
              )}

              {role === "consumer" && o.status === "completed" && o.farmer_id && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold">{myRating ? t("ratings") : t("rateFarmer")}</span>
                  <span className="inline-flex">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={myRating !== undefined || rate.isPending}
                        aria-label={`${n} ★`}
                        onClick={() => rate.mutate({ order: o, rating: n })}
                        className="p-1 disabled:cursor-default"
                      >
                        <Star className={cn("size-8", myRating !== undefined && n <= myRating ? "fill-gold text-gold" : "text-muted-foreground")} aria-hidden="true" />
                      </button>
                    ))}
                  </span>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useI18n();
  const cls: Record<OrderStatus, string> = {
    pending: "bg-gold text-gold-foreground",
    accepted: "bg-secondary text-secondary-foreground",
    ready: "bg-primary text-primary-foreground",
    completed: "bg-primary-deep text-primary-foreground",
    cancelled: "bg-destructive/15 text-destructive",
  };
  return <span className={cn("rounded-full px-3 py-1 text-base font-bold whitespace-nowrap", cls[status])}>{t(`status_${status}` as TKey)}</span>;
}

function Tracker({ status }: { status: OrderStatus }) {
  const { t } = useI18n();
  const at = ORDER_FLOW.indexOf(status);
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label={t(`status_${status}` as TKey)}>
      {ORDER_FLOW.map((s, i) => (
        <li key={s} className="grid justify-items-center gap-1 text-center">
          <span className={cn("h-1.5 w-full rounded-full", i <= at ? "bg-primary" : "bg-muted")} />
          <span className={cn("inline-flex size-7 items-center justify-center rounded-full text-sm font-bold", i <= at ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
            {i <= at ? <Check className="size-4" aria-hidden="true" /> : i + 1}
          </span>
          <span className={cn("text-xs leading-tight font-semibold sm:text-sm", i <= at ? "text-primary-deep" : "text-muted-foreground")}>{t(`status_${s}` as TKey)}</span>
        </li>
      ))}
    </ol>
  );
}
