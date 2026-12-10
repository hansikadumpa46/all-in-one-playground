import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ProductImage, unitLabel } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, inr, qty, UNITS } from "@/lib/format";
import { useI18n, type TKey } from "@/lib/i18n";
import { farmerProductsQuery, type Product } from "@/lib/queries";
import { uploadImage } from "@/lib/upload";

interface MySearch {
  add?: true;
  name?: string;
}

export const Route = createFileRoute("/_authenticated/my-products")({
  validateSearch: (s: Record<string, unknown>): MySearch => {
    const out: MySearch = {};
    const add = s["add"];
    const name = s["name"];
    if (add === true || add === "true") out.add = true;
    if (typeof name === "string" && name !== "") out.name = name;
    return out;
  },
  head: () => ({ meta: [{ title: "My Products — FarmConnect" }, { name: "robots", content: "noindex" }] }),
  component: MyProducts,
});

const inputCls = "h-12 rounded-xl text-base md:text-base";
const selectCls = "h-12 w-full rounded-xl border border-input bg-card px-3 text-base text-foreground";

function MyProducts() {
  const { t } = useI18n();
  const { userId, role } = useMe();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const { data: products } = useSuspenseQuery(farmerProductsQuery(userId));
  const [editing, setEditing] = useState<Product | null>(null);
  const open = search.add === true || editing !== null;

  function close() {
    setEditing(null);
    void navigate({ to: ".", search: {}, replace: true });
  }
  const refresh = () => qc.invalidateQueries({ queryKey: ["products"] });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success(t("deleted"));
      void refresh();
    },
    onError: () => toast.error(t("somethingWrong")),
  });

  if (role !== "farmer") return <p className="card-farm p-8 text-center text-lg text-muted-foreground">{t("v_farmerOnly")}</p>;

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="truncate text-3xl font-bold text-primary-deep">{t("myProducts")}</h1>
        <Button size="big" onClick={() => void navigate({ to: ".", search: { add: true } })}>
          <Plus aria-hidden="true" />
          <span className="hidden sm:inline">{t("addProduct")}</span>
        </Button>
      </div>

      {products.length === 0 && <p className="card-farm p-8 text-center text-lg text-muted-foreground">{t("noProductsYet")}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <article key={p.id} className="card-farm overflow-hidden">
            <ProductImage product={p} className="aspect-4/3 w-full object-cover" />
            <div className="grid gap-2 p-4">
              <h2 className="truncate text-xl font-bold text-primary-deep">{p.name}</h2>
              <p className="text-lg">
                <span className="font-bold text-primary">{inr(p.price)}</span> / {unitLabel(t, p.unit)}
              </p>
              <p className={p.stock > 0 ? "text-base text-secondary-foreground" : "text-base font-semibold text-destructive"}>
                {p.stock > 0 ? t("available", { qty: qty(p.stock), unit: unitLabel(t, p.unit) }) : t("outOfStock")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="big" onClick={() => setEditing(p)}>
                  <Pencil aria-hidden="true" />
                  {t("edit")}
                </Button>
                <Button
                  variant="outline"
                  size="big"
                  className="text-destructive"
                  disabled={del.isPending}
                  onClick={() => {
                    if (window.confirm(`${t("confirmDelete")} ${t("confirmDeleteText")}`)) del.mutate(p.id);
                  }}
                >
                  <Trash2 aria-hidden="true" />
                  {t("delete")}
                </Button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <Dialog open={open} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-primary-deep">{editing ? t("edit") : t("addProduct")}</DialogTitle>
            <DialogDescription className="sr-only">{t("addProduct")}</DialogDescription>
          </DialogHeader>
          {open && (
            <ProductForm
              key={editing?.id ?? "new"}
              product={editing}
              presetName={search.name ?? ""}
              onDone={() => {
                void refresh();
                close();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProductForm({ product, presetName, onDone }: { product: Product | null; presetName: string; onDone: () => void }) {
  const { t } = useI18n();
  const { userId, profile } = useMe();
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [f, setF] = useState({
    name: product?.name ?? presetName,
    category: product?.category ?? "vegetables",
    description: product?.description ?? "",
    image_url: product?.image_url ?? "",
    unit: product?.unit ?? "kg",
    price: product ? String(product.price) : "",
    original_price: product?.original_price != null ? String(product.original_price) : "",
    stock: product ? String(product.stock) : "",
    harvest_date: product?.harvest_date ?? "",
    village: product?.village ?? profile.village,
    district: product?.district ?? profile.district,
  });
  const set = (k: keyof typeof f) => (v: string) => setF((prev) => ({ ...prev, [k]: v }));

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      set("image_url")(await uploadImage(userId, file, "products"));
    } catch {
      toast.error(t("somethingWrong"));
    }
    setUploading(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const price = Number(f.price);
    const stock = Number(f.stock);
    if (!(price >= 0) || !(stock >= 0)) {
      toast.error(t("somethingWrong"));
      return;
    }
    const row = {
      name: f.name.trim(),
      category: f.category,
      description: f.description.trim(),
      image_url: f.image_url || null,
      unit: f.unit,
      price,
      original_price: f.original_price !== "" && Number(f.original_price) > 0 ? Number(f.original_price) : null,
      stock,
      harvest_date: f.harvest_date || null,
      village: f.village.trim(),
      district: f.district.trim(),
      state: product?.state ?? profile.state,
    };
    setBusy(true);
    const { error } = product
      ? await supabase.from("products").update(row).eq("id", product.id)
      : await supabase.from("products").insert({ ...row, farmer_id: userId });
    setBusy(false);
    if (error) {
      toast.error(t("somethingWrong"));
      return;
    }
    toast.success(product ? t("updated") : t("published"));
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="p-name" className="text-base">
          {t("productName")}
        </Label>
        <Input id="p-name" value={f.name} onChange={(e) => set("name")(e.target.value)} required className={inputCls} />
      </div>
      <label className="grid gap-1.5 text-base font-medium">
        {t("category")}
        <select value={f.category} onChange={(e) => set("category")(e.target.value)} className={selectCls}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {t(`cat_${c.id}` as TKey)}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-1.5">
        <span className="text-base font-medium">{t("photo")}</span>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3">
          {f.image_url ? (
            <img src={f.image_url} alt="" className="aspect-square w-full rounded-xl object-cover" />
          ) : (
            <span className="flex aspect-square w-full items-center justify-center rounded-xl bg-accent text-primary">
              <ImagePlus className="size-8" aria-hidden="true" />
            </span>
          )}
          <label className="inline-flex h-12 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-primary px-4 text-base font-semibold text-primary">
            {uploading ? t("uploading") : f.image_url ? t("changePhoto") : t("uploadPhoto")}
            <input type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-desc" className="text-base">
          {t("description")}
        </Label>
        <Textarea id="p-desc" value={f.description} onChange={(e) => set("description")(e.target.value)} rows={2} className="rounded-xl text-base md:text-base" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="p-stock" className="text-base">
            {t("stock")}
          </Label>
          <Input id="p-stock" type="number" min={0} step="any" inputMode="decimal" value={f.stock} onChange={(e) => set("stock")(e.target.value)} required className={inputCls} />
        </div>
        <label className="grid gap-1.5 text-base font-medium">
          {t("unit")}
          <select value={f.unit} onChange={(e) => set("unit")(e.target.value)} className={selectCls}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {unitLabel(t, u)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-price" className="text-base">
          {t("pricePerUnit")}
        </Label>
        <Input id="p-price" type="number" min={0} step="any" inputMode="decimal" value={f.price} onChange={(e) => set("price")(e.target.value)} required className={inputCls} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-old" className="text-base">
          {t("oldPrice")}
        </Label>
        <Input id="p-old" type="number" min={0} step="any" inputMode="decimal" value={f.original_price} onChange={(e) => set("original_price")(e.target.value)} className={inputCls} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="p-harvest" className="text-base">
          {t("harvestDate")}
        </Label>
        <Input id="p-harvest" type="date" value={f.harvest_date} onChange={(e) => set("harvest_date")(e.target.value)} className={inputCls} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="p-village" className="text-base">
            {t("village")}
          </Label>
          <Input id="p-village" value={f.village} onChange={(e) => set("village")(e.target.value)} className={inputCls} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="p-district" className="text-base">
            {t("district")}
          </Label>
          <Input id="p-district" value={f.district} onChange={(e) => set("district")(e.target.value)} className={inputCls} />
        </div>
      </div>
      <Button type="submit" size="xl" disabled={busy || uploading}>
        {product ? t("saveChanges") : t("publish")}
      </Button>
    </form>
  );
}
