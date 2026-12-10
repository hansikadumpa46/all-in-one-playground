import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailCheck, ShoppingBasket, Tractor } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { LanguageSelect } from "@/components/LanguageSelect";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import type { Role } from "@/lib/orders";
import { cn } from "@/lib/utils";

type Mode = "login" | "register";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: Mode } => {
    const m = s["mode"];
    return m === "login" || m === "register" ? { mode: m } : {};
  },
  head: () => ({
    meta: [
      { title: "Login or Register — FarmConnect" },
      { name: "description", content: "Log in or create a farmer or consumer account on FarmConnect." },
      { property: "og:title", content: "Login or Register — FarmConnect" },
      { property: "og:description", content: "Log in or create a farmer or consumer account on FarmConnect." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function Field(props: {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  autoComplete?: string;
  minLength?: number;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={props.id} className="text-base">
        {props.label}
      </Label>
      <Input
        id={props.id}
        type={props.type ?? "text"}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        required={props.required ?? true}
        autoComplete={props.autoComplete}
        minLength={props.minLength}
        className="h-12 rounded-xl text-base md:text-base"
      />
    </div>
  );
}

function AuthPage() {
  const { t } = useI18n();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const mode: Mode = search.mode ?? "login";
  const [view, setView] = useState<"form" | "forgot" | "sent">("form");
  const [role, setRole] = useState<Role>("consumer");
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    full_name: "",
    phone: "",
    email: "",
    password: "",
    village: "",
    district: "",
    state: "",
    address: "",
  });
  const set = (k: keyof typeof f) => (v: string) => setF((prev) => ({ ...prev, [k]: v }));

  // Someone already signed in goes straight to their dashboard.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    setBusy(false);
    if (error) {
      toast.error(t("loginFailed"));
      return;
    }
    void navigate({ to: "/dashboard", replace: true });
  }

  async function onRegister(e: FormEvent) {
    e.preventDefault();
    if (f.password.length < 6) {
      toast.error(t("passwordMin"));
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          role,
          full_name: f.full_name.trim(),
          phone: f.phone.trim(),
          village: f.village.trim(),
          district: role === "farmer" ? f.district.trim() : "",
          state: role === "farmer" ? f.state.trim() : "",
          address: role === "consumer" ? f.address.trim() : "",
        },
      },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message || t("somethingWrong"));
      return;
    }
    if (data.session) void navigate({ to: "/dashboard", replace: true });
    else setView("sent");
  }

  async function onForgot(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(f.email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    toast.success(t("resetSent"));
    setView("form");
  }

  const roleCards = [
    { id: "farmer" as const, icon: Tractor, title: t("iAmFarmer"), hint: t("farmerHint") },
    { id: "consumer" as const, icon: ShoppingBasket, title: t("iAmConsumer"), hint: t("consumerHint") },
  ];

  return (
    <div className="min-h-screen bg-cream">
      <header className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4">
        <Link to="/">
          <Logo />
        </Link>
        <LanguageSelect />
      </header>

      <main className="mx-auto max-w-xl px-4 pb-16">
        <div className="card-farm p-6 sm:p-8">
          {view === "sent" ? (
            <div className="text-center">
              <span className="mx-auto inline-flex size-16 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <MailCheck className="size-8" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-3xl font-bold text-primary-deep">{t("checkEmail")}</h1>
              <p className="mt-2 text-muted-foreground">{t("checkEmailText", { email: f.email })}</p>
              <Button asChild size="xl" className="mt-6 w-full">
                <Link to="/auth" search={{ mode: "login" }} onClick={() => setView("form")}>
                  {t("login")}
                </Link>
              </Button>
            </div>
          ) : view === "forgot" ? (
            <form onSubmit={onForgot} className="grid gap-4">
              <h1 className="text-3xl font-bold text-primary-deep">{t("forgotPassword")}</h1>
              <Field id="email" label={t("email")} type="email" value={f.email} onChange={set("email")} autoComplete="email" />
              <Button type="submit" size="xl" disabled={busy}>
                {t("sendResetLink")}
              </Button>
              <Button type="button" variant="ghost" size="big" onClick={() => setView("form")}>
                {t("back")}
              </Button>
            </form>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5">
                {(["login", "register"] as const).map((m) => (
                  <Link
                    key={m}
                    to="/auth"
                    search={{ mode: m }}
                    replace
                    className={cn(
                      "rounded-xl py-3 text-center text-lg font-semibold transition-colors",
                      mode === m ? "bg-primary text-primary-foreground shadow-soft" : "text-muted-foreground",
                    )}
                  >
                    {t(m)}
                  </Link>
                ))}
              </div>

              {mode === "login" ? (
                <form onSubmit={onLogin} className="mt-6 grid gap-4">
                  <h1 className="text-3xl font-bold text-primary-deep">{t("welcomeBack")}</h1>
                  <Field id="email" label={t("email")} type="email" value={f.email} onChange={set("email")} autoComplete="email" />
                  <Field
                    id="password"
                    label={t("password")}
                    type="password"
                    value={f.password}
                    onChange={set("password")}
                    autoComplete="current-password"
                  />
                  <Button type="submit" size="xl" disabled={busy}>
                    {t("login")}
                  </Button>
                  <button type="button" onClick={() => setView("forgot")} className="text-base font-medium text-primary underline-offset-4 hover:underline">
                    {t("forgotPassword")}
                  </button>
                </form>
              ) : (
                <form onSubmit={onRegister} className="mt-6 grid gap-4">
                  <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
                    {roleCards.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        role="radio"
                        aria-checked={role === c.id}
                        onClick={() => setRole(c.id)}
                        className={cn(
                          "rounded-2xl border-2 p-4 text-left transition-colors",
                          role === c.id ? "border-primary bg-accent" : "border-border bg-card hover:border-primary/50",
                        )}
                      >
                        <c.icon className="size-9 text-primary" aria-hidden="true" />
                        <span className="mt-2 block text-xl font-bold text-primary-deep">{c.title}</span>
                        <span className="block text-base text-muted-foreground">{c.hint}</span>
                      </button>
                    ))}
                  </div>
                  <Field id="full_name" label={t("fullName")} value={f.full_name} onChange={set("full_name")} autoComplete="name" />
                  <Field id="phone" label={t("mobile")} type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" />
                  <Field id="email" label={t("email")} type="email" value={f.email} onChange={set("email")} autoComplete="email" />
                  <Field
                    id="password"
                    label={t("password")}
                    type="password"
                    value={f.password}
                    onChange={set("password")}
                    autoComplete="new-password"
                    minLength={6}
                  />
                  {role === "farmer" ? (
                    <>
                      <Field id="village" label={t("village")} value={f.village} onChange={set("village")} />
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field id="district" label={t("district")} value={f.district} onChange={set("district")} />
                        <Field id="state" label={t("state")} value={f.state} onChange={set("state")} />
                      </div>
                    </>
                  ) : (
                    <>
                      <Field id="address" label={t("address")} value={f.address} onChange={set("address")} autoComplete="street-address" />
                      <Field id="village" label={t("villageOrCity")} value={f.village} onChange={set("village")} />
                    </>
                  )}
                  <Button type="submit" size="xl" disabled={busy}>
                    {t("createAccount")}
                  </Button>
                </form>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
