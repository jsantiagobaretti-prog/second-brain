import { afterEach, describe, expect, it } from "vitest";
import { clearStoredCredentials, getStoredAuthHeader, setStoredCredentials } from "./auth";

afterEach(() => {
  clearStoredCredentials();
});

describe("auth storage", () => {
  it("returns null when nothing is stored", () => {
    expect(getStoredAuthHeader()).toBeNull();
  });

  it("stores credentials as a ready-to-send Basic auth header", () => {
    setStoredCredentials("alice", "secret");

    expect(getStoredAuthHeader()).toBe(`Basic ${btoa("alice:secret")}`);
  });

  it("clears stored credentials", () => {
    setStoredCredentials("alice", "secret");
    clearStoredCredentials();

    expect(getStoredAuthHeader()).toBeNull();
  });
});
