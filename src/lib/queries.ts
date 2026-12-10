import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { Role } from "@/lib/orders";

type Tables = Database["public"]["Tables"];
export type Product = Tables["products"]["Row"];
export type Order = Tables["orders"]["Row"];
export type OrderItem = Tables["order_items"]["Row"];
export type Profile = Tables["profiles"]["Row"];
export type ProfilePrivate = Tables["profile_private"]["Row"];
export type Notification = Tables["notifications"]["Row"];
export type OrderWithItems = Order & { order_items: OrderItem[] };
export interface CartEntry {
  id: string;
  quantity: number;
  product: Product;
}

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  if (res.data === null) throw new Error("No data");
  return res.data;
}

export const meQuery = (userId: string) =>
  queryOptions({
    queryKey: ["me", userId],
    staleTime: 60_000,
    queryFn: async () => {
      const [p, priv, roles] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("profile_private").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
      ]);
      if (p.error) throw new Error(p.error.message);
      const role: Role = (roles.data ?? []).some((r) => r.role === "farmer") ? "farmer" : "consumer";
      const profile: Profile = p.data ?? {
        id: userId,
        full_name: "",
        village: "",
        district: "",
        state: "",
        avatar_url: null,
        public_phone: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const priv2: ProfilePrivate = priv.data ?? { user_id: userId, phone: "", address: "", city: "" };
      return { profile, priv: priv2, role };
    },
  });

export const productsQuery = () =>
  queryOptions({
    queryKey: ["products"],
    queryFn: async () =>
      unwrap(await supabase.from("products").select("*").order("created_at", { ascending: false }).limit(500)),
  });

export const productQuery = (id: string) =>
  queryOptions({
    queryKey: ["products", "one", id],
    queryFn: async () => {
      const res = await supabase.from("products").select("*").eq("id", id).maybeSingle();
      if (res.error) throw new Error(res.error.message);
      return res.data;
    },
  });

export const farmerProductsQuery = (farmerId: string) =>
  queryOptions({
    queryKey: ["products", "farmer", farmerId],
    queryFn: async () =>
      unwrap(
        await supabase.from("products").select("*").eq("farmer_id", farmerId).order("created_at", { ascending: false }),
      ),
  });

export const cartQuery = (userId: string) =>
  queryOptions({
    queryKey: ["cart", userId],
    queryFn: async (): Promise<CartEntry[]> => {
      const rows = unwrap(
        await supabase
          .from("cart_items")
          .select("id, quantity, products(*)")
          .eq("user_id", userId)
          .order("created_at", { ascending: true }),
      );
      return rows.flatMap((r) => (r.products ? [{ id: r.id, quantity: r.quantity, product: r.products }] : []));
    },
  });

export const ordersQuery = (userId: string, role: Role) =>
  queryOptions({
    queryKey: ["orders", userId, role],
    queryFn: async (): Promise<OrderWithItems[]> =>
      unwrap(
        await supabase
          .from("orders")
          .select("*, order_items(*)")
          .eq(role === "farmer" ? "farmer_id" : "consumer_id", userId)
          .order("created_at", { ascending: false })
          .limit(200),
      ),
  });

export const myRatingsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["ratings", "mine", userId],
    queryFn: async () =>
      unwrap(await supabase.from("ratings").select("order_id, rating").eq("consumer_id", userId)),
  });

export const farmerRatingsQuery = (farmerId: string) =>
  queryOptions({
    queryKey: ["ratings", "farmer", farmerId],
    queryFn: async () => {
      const rows = unwrap(await supabase.from("ratings").select("rating").eq("farmer_id", farmerId));
      const n = rows.length;
      const avg = n === 0 ? 0 : Math.round((rows.reduce((s, r) => s + r.rating, 0) / n) * 10) / 10;
      return { n, avg };
    },
  });

export const profileQuery = (id: string) =>
  queryOptions({
    queryKey: ["profile", id],
    queryFn: async () => {
      const res = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
      if (res.error) throw new Error(res.error.message);
      return res.data;
    },
  });

export const notificationsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["notifications", userId],
    refetchInterval: 20_000,
    queryFn: async () =>
      unwrap(
        await supabase
          .from("notifications")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(50),
      ),
  });
