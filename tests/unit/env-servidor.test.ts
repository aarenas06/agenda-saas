import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { leerEnvServidor } = await import("@/lib/env-servidor");

describe("leerEnvServidor", () => {
  it("falla sin la llave y no muestra ningún valor", () => {
    expect(() => leerEnvServidor({ SUPABASE_SECRET_KEY: "corta" })).toThrow(/SUPABASE_SECRET_KEY/);
    expect(() => leerEnvServidor({ SUPABASE_SECRET_KEY: "corta" })).not.toThrow(/corta/);
  });

  it("acepta una llave válida", () => {
    expect(leerEnvServidor({ SUPABASE_SECRET_KEY: "sb_secret_xxxxxxxxxxxxxxxxxxxx" }).SUPABASE_SECRET_KEY).toMatch(
      /^sb_secret_/,
    );
  });
});
