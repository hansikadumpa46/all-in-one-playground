import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { Bell, ClipboardList, Home, LogOut, Package, ShoppingCart, Store, User } from "lucide-react";
import { Suspense } from "react";

import { LanguageSelect } from "@/components/LanguageSelect";
import { Logo, LogoMark } from "@/components/Logo";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import { useCart } from "@/hooks/use-cart";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type TKey } from "@/lib/i18n";
import { meQuery, notificationsQuery } from "@/lib/queries";

// Everything under this folder needs a signed-in person. The session lives in the
// browser, so this part of the app is not rendered on the server.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const me = await context.queryClient.ensureQueryData(meQuery(data.user.id));
    return { userId: data.user.id, email: data.user.email ?? "", role: me.role };
  },
  component: AppShell,
});

function PageLoader() {
  return (
    <div className="flex justify-center py-24" role="status" aria-label="Loading">
      <LogoMark className="size-14 animate-pulse" />
    </div>
  );
}

function AppShell() {
  const { t } = useI18n();
  const { userId, role } = useMe();
  const cart = useCart();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const notes = useQuery(notificationsQuery(userId));
  const unread = (notes.data ?? []).filter((n) => !n.is_read).length;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  const nav: { to: "/dashboard" | "/market" | "/cart" | "/orders" | "/my-products" | "/profile"; label: TKey; icon: typeof Home; badge?: number }[] =
    role === "farmer"
      ? [
          { to: "/dashboard", label: "home", icon: Home },
          { to: "/my-products", label: "myProducts", icon: Package },
          { to: "/orders", label: "orders", icon: ClipboardList },
          { to: "/profile", label: "profile", icon: User },
        ]
      : [
          { to: "/dashboard", label: "home", icon: Home },
          { to: "/market", label: "market", icon: Store },
          { to: "/cart", label: "cart", icon: ShoppingCart, badge: cart.count },
          { to: "/orders", label: "orders", icon: ClipboardList },
          { to: "/profile", label: "profile", icon: User },
        ];

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3">
          <Link to="/dashboard" className="min-w-0">
            <Logo className="hidden sm:inline-flex" />
            <LogoMark className="sm:hidden" />
          </Link>
          <div className="flex items-center gap-1.5">
            <nav className="mr-2 hidden items-center gap-1 md:flex">
              {nav.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  className="rounded-full px-3.5 py-2 text-base font-semibold hover:bg-accent"
                  activeProps={{ className: "bg-accent text-primary" }}
                  inactiveProps={{ className: "text-foreground" }}
                >
                  {t(n.label)}
                  {n.badge ? ` (${n.badge})` : ""}
                </Link>
              ))}
            </nav>
            <LanguageSelect />
            <Link
              to="/notifications"
              aria-label={t("notifications")}
              className="relative inline-flex size-11 items-center justify-center rounded-full border border-border bg-card text-primary hover:bg-accent"
            >
              <Bell className="size-5" aria-hidden="true" />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-bold text-destructive-foreground">
                  {unread}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label={t("logout")}
              title={t("logout")}
              className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-accent"
            >
              <LogOut className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-border bg-card md:hidden">
        {nav.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className="relative flex min-w-0 flex-col items-center gap-0.5 px-1 py-2.5 text-xs font-semibold"
            activeProps={{ className: "text-primary" }}
            inactiveProps={{ className: "text-muted-foreground" }}
          >
            <span className="relative">
              <n.icon className="size-6" aria-hidden="true" />
              {n.badge ? (
                <span className="absolute -top-1.5 -right-2.5 inline-flex min-w-4.5 items-center justify-center rounded-full bg-gold px-1 text-[0.7rem] font-bold text-gold-foreground">
                  {n.badge}
                </span>
              ) : null}
            </span>
            <span className="max-w-full truncate">{t(n.label)}</span>
          </Link>
        ))}
      </nav>

      <VoiceAssistant />
    </div>
  );
}
