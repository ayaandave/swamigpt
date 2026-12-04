import { describe, expect, it } from "vitest";
import { cleanNotes } from "@/lib/memory";

describe("Swami's notes about a person", () => {
  it("keeps short new notes, at most two per answer", () => {
    expect(cleanNotes(["has a big exam in May", "  - lives with grandparents ", "worried about college"], [])).toEqual([
      "has a big exam in May",
      "lives with grandparents",
    ]);
  });

  it("never stores contact details or links", () => {
    expect(
      cleanNotes(["email is a@b.com", "phone 555-123-4567", "likes www.example.com", "lives in 94016", "plays cricket"], []),
    ).toEqual(["plays cricket"]);
  });

  it("skips notes it already has, empty ones and very long ones", () => {
    expect(cleanNotes(["Has a big exam in May", "", "x".repeat(200), "new to meditation"], ["has a big exam in May"])).toEqual([
      "new to meditation",
    ]);
  });
});
