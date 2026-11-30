import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { esEntornoDev } = await import("@/modules/dev/entorno");

const LLAVE = "sb_publishable_xxxxxxxxxxxxxxxxxxxx";

afterEach(() => vi.unstubAllEnvs());

describe("esEntornoDev (panel /dev)", () => {
  it("se activa solo en desarrollo con Supabase local", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", LLAVE);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    expect(esEntornoDev()).toBe(true);
  });

  it("nunca en producción, aunque la base sea local", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", LLAVE);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    expect(esEntornoDev()).toBe(false);
  });

  it("nunca contra un Supabase alojado, aunque sea modo desarrollo", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", LLAVE);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcdefgh.supabase.co");
    expect(esEntornoDev()).toBe(false);
  });
});
