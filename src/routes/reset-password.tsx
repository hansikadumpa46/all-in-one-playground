import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — FarmConnect" },
      { name: "description", content: "Choose a new password for your FarmConnect account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Set a new password — FarmConnect" },
      { property: "og:description", content: "Choose a new password for your FarmConnect account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  // The link from the email carries a one-time recovery sign-in.
  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => setReady(fromLink || data.session !== null));
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error(t("passwordMin"));
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message || t("somethingWrong"));
      return;
    }
    toast.success(t("passwordUpdated"));
    void navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <form onSubmit={onSubmit} className="card-farm grid w-full max-w-md gap-4 p-6 sm:p-8">
        <Logo />
        <h1 className="text-3xl font-bold text-primary-deep">{t("updatePassword")}</h1>
        <div className="grid gap-1.5">
          <Label htmlFor="password" className="text-base">
            {t("newPassword")}
          </Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
            autoComplete="new-password"
            className="h-12 rounded-xl text-base md:text-base"
          />
        </div>
        <Button type="submit" size="xl" disabled={busy || !ready}>
          {t("updatePassword")}
        </Button>
      </form>
    </div>
  );
}
