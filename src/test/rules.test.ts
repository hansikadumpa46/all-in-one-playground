import { describe, expect, it } from "vitest";

import { inr } from "@/lib/format";
import { allowedNextStatuses, cartTotal, clampQuantity } from "@/lib/orders";
import { parseVoiceCommand, searchTerms } from "@/lib/voice";

describe("order status rules", () => {
  it("lets a farmer move an order Pending → Accepted → Ready → Completed", () => {
    expect(allowedNextStatuses("farmer", "pending")).toEqual(["accepted", "cancelled"]);
    expect(allowedNextStatuses("farmer", "accepted")).toEqual(["ready"]);
    expect(allowedNextStatuses("farmer", "ready")).toEqual(["completed"]);
    expect(allowedNextStatuses("farmer", "completed")).toEqual([]);
    expect(allowedNextStatuses("farmer", "cancelled")).toEqual([]);
  });

  it("lets a consumer cancel only while the order is pending", () => {
    expect(allowedNextStatuses("consumer", "pending")).toEqual(["cancelled"]);
    expect(allowedNextStatuses("consumer", "accepted")).toEqual([]);
    expect(allowedNextStatuses("consumer", "ready")).toEqual([]);
    expect(allowedNextStatuses("consumer", "completed")).toEqual([]);
  });
});

describe("cart", () => {
  it("adds up price × quantity for every line", () => {
    // 2 kg tomatoes at ₹30 + 1.5 kg onions at ₹35 + 3 dozen bananas at ₹40
    expect(
      cartTotal([
        { price: 30, quantity: 2 },
        { price: 35, quantity: 1.5 },
        { price: 40, quantity: 3 },
      ]),
    ).toBe(232.5);
  });

  it("never lets the quantity go below 1 or above the stock", () => {
    expect(clampQuantity(0, 10)).toBe(1);
    expect(clampQuantity(12, 10)).toBe(10);
    expect(clampQuantity(4, 10)).toBe(4);
  });

  it("shows prices in Indian Rupees", () => {
    expect(inr(30)).toBe("₹30");
    expect(inr(125000)).toBe("₹1,25,000");
  });
});

describe("voice commands", () => {
  it("understands the Telugu and English examples", () => {
    expect(parseVoiceCommand("నేను టమాటాలు అమ్మాలి")).toEqual({ type: "sell", product: "tomato" });
    expect(parseVoiceCommand("నాకు ఉల్లిపాయలు కావాలి")).toEqual({ type: "search", query: "onion" });
    expect(parseVoiceCommand("Show me fresh vegetables.")).toEqual({
      type: "browse",
      category: "vegetables",
    });
    expect(parseVoiceCommand("Add tomatoes to my cart.")).toEqual({ type: "add", product: "tomato" });
    expect(parseVoiceCommand("నా ఆర్డర్ ఎక్కడ ఉంది?")).toEqual({ type: "orders" });
  });

  it("does not guess when it cannot understand", () => {
    expect(parseVoiceCommand("hello there")).toEqual({ type: "unknown" });
  });

  it("matches a Telugu search word to the English product name", () => {
    expect(searchTerms("ఉల్లిపాయలు")).toEqual(["ఉల్లిపాయలు", "onion"]);
  });
});
