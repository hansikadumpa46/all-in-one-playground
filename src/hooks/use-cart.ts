import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { clampQuantity } from "@/lib/orders";
import { cartQuery, type Product } from "@/lib/queries";

export function useCart() {
  const { userId } = useMe();
  const { t } = useI18n();
  const qc = useQueryClient();
  const cart = useQuery(cartQuery(userId));
  const invalidate = () => qc.invalidateQueries({ queryKey: ["cart", userId] });

  const setQty = useMutation({
    mutationFn: async (v: { productId: string; quantity: number }) => {
      const { error } = await supabase
        .from("cart_items")
        .upsert({ user_id: userId, product_id: v.productId, quantity: v.quantity }, { onConflict: "user_id,product_id" });
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: () => toast.error(t("somethingWrong")),
  });

  const remove = useMutation({
    mutationFn: async (productId: string) => {
      const { error } = await supabase.from("cart_items").delete().eq("user_id", userId).eq("product_id", productId);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
    onError: () => toast.error(t("somethingWrong")),
  });

  async function add(product: Product, amount = 1): Promise<boolean> {
    if (product.stock <= 0) {
      toast.error(t("outOfStock"));
      return false;
    }
    const existing = cart.data?.find((c) => c.product.id === product.id);
    const quantity = clampQuantity((existing?.quantity ?? 0) + amount, product.stock);
    try {
      await setQty.mutateAsync({ productId: product.id, quantity });
      toast.success(`${product.name} — ${t("addedToCart")}`);
      return true;
    } catch {
      return false;
    }
  }

  return { entries: cart.data ?? [], count: cart.data?.length ?? 0, add, setQty, remove, isLoading: cart.isLoading };
}
