import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { User } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { farmerRatingsQuery } from "@/lib/queries";
import { uploadImage } from "@/lib/upload";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "My Profile — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  component: ProfilePage,
});

const inputCls = "h-12 rounded-xl text-base md:text-base";

function ProfilePage() {
  const { t } = useI18n();
  const { userId, email, role, profile, priv } = useMe();
  const qc = useQueryClient();
  const { data: rating } = useSuspenseQuery(farmerRatingsQuery(userId));
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState(profile.public_phone !== null);
  const [avatar, setAvatar] = useState(profile.avatar_url ?? "");
  const [f, setF] = useState({
    full_name: profile.full_name,
    phone: priv.phone,
    village: profile.village,
    district: profile.district,
    state: profile.state,
    address: priv.address,
  });
  const set = (k: keyof typeof f) => (v: string) => setF((prev) => ({ ...prev, [k]: v }));

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      setAvatar(await uploadImage(userId, file, "avatars"));
    } catch {
      toast.error(t("somethingWrong"));
    }
    setBusy(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const phone = f.phone.trim();
    const a = await supabase
      .from("profiles")
      .update({
        full_name: f.full_name.trim(),
        village: f.village.trim(),
        district: f.district.trim(),
        state: f.state.trim(),
        avatar_url: avatar || null,
        public_phone: role === "farmer" && share && phone !== "" ? phone : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
    const b = await supabase.from("profile_private").upsert({ user_id: userId, phone, address: f.address.trim(), city: priv.city });
    // Re-saving the farmer's products refreshes the farmer name shown on them.
    if (role === "farmer") await supabase.from("products").update({ updated_at: new Date().toISOString() }).eq("farmer_id", userId);
    setBusy(false);
    if (a.error || b.error) {
      toast.error(t("somethingWrong"));
      return;
    }
    toast.success(t("updated"));
    void qc.invalidateQueries({ queryKey: ["me", userId] });
    void qc.invalidateQueries({ queryKey: ["products"] });
  }

  const field = (id: keyof typeof f, label: string, type = "text") => (
    <div className="grid gap-1.5">
      <Label htmlFor={`pf-${id}`} className="text-base">
        {label}
      </Label>
      <Input id={`pf-${id}`} type={type} value={f[id]} onChange={(e) => set(id)(e.target.value)} className={inputCls} />
    </div>
  );

  return (
    <form onSubmit={onSubmit} className="card-farm mx-auto grid max-w-xl gap-4 p-6">
      <h1 className="text-3xl font-bold text-primary-deep">{t("myProfile")}</h1>
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-4">
        {avatar ? (
          <img src={avatar} alt="" className="size-24 rounded-full object-cover" />
        ) : (
          <span className="flex size-24 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <User className="size-10" aria-hidden="true" />
          </span>
        )}
        <div className="grid gap-1">
          <p className="truncate text-base text-muted-foreground">{email}</p>
          <label className="inline-flex h-12 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-primary px-4 text-base font-semibold text-primary">
            {avatar ? t("changePhoto") : t("uploadPhoto")}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
        </div>
      </div>

      {field("full_name", t("fullName"))}
      {field("phone", t("mobile"), "tel")}
      {role === "farmer" ? (
        <>
          {field("village", t("village"))}
          {field("district", t("district"))}
          {field("state", t("state"))}
          <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-muted p-4">
            <span>
              <span className="block text-lg font-semibold">{t("shareContact")}</span>
              <span className="block text-base text-muted-foreground">{t("shareContactHint")}</span>
            </span>
            <Switch checked={share} onCheckedChange={setShare} />
          </label>
          <p className="text-lg">
            <span className="font-semibold">{t("ratings")}: </span>
            {rating.n === 0 ? t("noRatings") : t("ratingsCount", { avg: rating.avg, n: rating.n })}
          </p>
        </>
      ) : (
        <>
          {field("address", t("address"))}
          {field("village", t("villageOrCity"))}
          <Link to="/orders" className="text-lg font-semibold text-primary underline-offset-4 hover:underline">
            {t("orderHistory")}
          </Link>
        </>
      )}
      <Button type="submit" size="xl" disabled={busy}>
        {t("save")}
      </Button>
    </form>
  );
}
