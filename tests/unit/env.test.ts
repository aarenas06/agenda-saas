import { describe, expect, it } from "vitest";

import { leerEnvPublico } from "@/lib/env";

describe("leerEnvPublico", () => {
  it("falla con un mensaje claro si faltan variables", () => {
    expect(() => leerEnvPublico({})).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("acepta valores válidos", () => {
    const env = leerEnvPublico({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_xxxxxxxxxxxxxxxxxxxx",
    });
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:54321");
  });
});
