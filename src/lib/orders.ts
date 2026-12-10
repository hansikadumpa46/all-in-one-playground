// Order and cart rules shared by the screens. The database enforces the same
// status rules in update_order_status; keep the two in step.
export type OrderStatus = "pending" | "accepted" | "ready" | "completed" | "cancelled";
export type Role = "farmer" | "consumer";

export const ORDER_FLOW: OrderStatus[] = ["pending", "accepted", "ready", "completed"];

export function allowedNextStatuses(role: Role, current: OrderStatus): OrderStatus[] {
  if (role === "farmer") {
    if (current === "pending") return ["accepted", "cancelled"];
    if (current === "accepted") return ["ready"];
    if (current === "ready") return ["completed"];
    return [];
  }
  return current === "pending" ? ["cancelled"] : [];
}

export interface CartLine {
  price: number;
  quantity: number;
}

export function lineTotal(line: CartLine): number {
  return Math.round(line.price * line.quantity * 100) / 100;
}

export function cartTotal(lines: CartLine[]): number {
  return Math.round(lines.reduce((sum, l) => sum + lineTotal(l), 0) * 100) / 100;
}

export function clampQuantity(wanted: number, stock: number): number {
  if (!Number.isFinite(wanted)) return 1;
  return Math.max(1, Math.min(wanted, stock));
}
