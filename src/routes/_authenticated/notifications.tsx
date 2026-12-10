import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type TKey } from "@/lib/i18n";
import { notificationsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  component: NotificationsPage,
});

const KNOWN = ["order_new", "order_accepted", "order_ready", "order_completed", "order_cancelled"];

function NotificationsPage() {
  const { t } = useI18n();
  const { userId } = useMe();
  const qc = useQueryClient();
  const { data: notes } = useSuspenseQuery(notificationsQuery(userId));

  const markAll = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("notifications").update({ is_read: true }).eq("user_id", userId).eq("is_read", false);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications", userId] }),
  });

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-3xl font-bold text-primary-deep">{t("notifications")}</h1>
        {notes.some((n) => !n.is_read) && (
          <Button variant="outline" size="big" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
            {t("markAllRead")}
          </Button>
        )}
      </div>
      {notes.length === 0 && <p className="card-farm p-8 text-center text-lg text-muted-foreground">{t("noNotifications")}</p>}
      {notes.map((n) => (
        <Link
          key={n.id}
          to="/orders"
          className={cn("card-farm grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4", !n.is_read && "border-primary bg-accent")}
        >
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <Bell className="size-6" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-lg font-semibold text-foreground">
              {KNOWN.includes(n.type) ? t(`n_${n.type}` as TKey, { code: n.order_code }) : n.order_code}
            </span>
            <span className="block text-base text-muted-foreground">
              {new Date(n.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}
