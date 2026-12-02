import { describe, expect, it } from "vitest";
import { ApiError, applyFieldErrors, errorMessage, toApiError } from "@/lib/errors";

describe("api errors", () => {
  it("reads message and field errors from the body", () => {
    const e = toApiError(422, {
      message: "Please check the fields.",
      errors: [{ field: "username", message: "Enter your username." }],
    });
    expect(e.status).toBe(422);
    expect(e.message).toBe("Please check the fields.");
    expect(e.fieldErrors).toEqual([{ field: "username", message: "Enter your username." }]);
  });

  it("has a default message when the body is empty", () => {
    expect(toApiError(500, undefined).message).toBe("Something went wrong on the server.");
    expect(errorMessage(new TypeError("Failed to fetch"))).toMatch(/Connection lost/);
  });

  it("puts only known field errors on the form", () => {
    const set: string[] = [];
    const err = new ApiError(422, "x", [
      { field: "password", message: "short" },
      { field: "other", message: "?" },
    ]);
    const any = applyFieldErrors(err, ((name: string) => set.push(name)) as never, ["username", "password"]);
    expect(any).toBe(true);
    expect(set).toEqual(["password"]);
    expect(applyFieldErrors(new Error("x"), (() => {}) as never, ["password"])).toBe(false);
  });
});
