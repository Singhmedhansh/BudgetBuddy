import { expect, it } from "vitest";
import { tripBudgetAmount, tripBudgetFromQuestion } from "./trip-budget";

it("opens a trip plan only for a recognized budget", () => {
  expect(tripBudgetFromQuestion("I want to plan a trip to Coorg with a budget of 5k")).toBe(5000);
  expect(tripBudgetFromQuestion("Plan a ₹5,000 trip to Coorg")).toBe(5000);
  expect(tripBudgetFromQuestion("What is my ₹5,000 expense?")).toBeUndefined();
  expect(tripBudgetFromQuestion("Can I afford a trip?")).toBeUndefined();
  expect(tripBudgetAmount("1000001")).toBeUndefined();
});
