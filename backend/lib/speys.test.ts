import { describe, expect, it } from "vitest";
import { IdTokenError } from "./id-token";
import { exchangeSpeysCode, speysAuthId } from "./speys";

const BASE = "https://speys.test";
const RETURN = "https://matematik.speys.site/auth/speys";

type Reply = { status?: number; body: unknown };

/** A fake Speys: the token endpoint, then userinfo; records what was sent. */
function fakeSpeys(token: Reply, info: Reply) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const reply = url.endsWith("/oauth/token") ? token : info;
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  }) as typeof fetch;
  return { calls, fetchImpl };
}

const exchange = (fetchImpl: typeof fetch, redirectUri = RETURN) =>
  exchangeSpeysCode({ apiBase: BASE, client: "matemo", code: "c1", verifier: "v1", redirectUri, fetchImpl });

describe("exchangeSpeysCode", () => {
  it("trades the code for who it is", async () => {
    const speys = fakeSpeys(
      { body: { access_token: "t1", scope: "identity" } },
      { body: { sub: "abc", email: " Veli@Example.com ", email_verified: true, name: "  Ayşe   Yılmaz " } },
    );
    await expect(exchange(speys.fetchImpl)).resolves.toEqual({ subject: "abc", email: "veli@example.com", name: "Ayşe Yılmaz" });

    expect(speys.calls[0].url).toBe(`${BASE}/oauth/token`);
    const sent = new URLSearchParams(String(speys.calls[0].init?.body));
    expect(Object.fromEntries(sent)).toEqual({
      grant_type: "authorization_code",
      code: "c1",
      code_verifier: "v1",
      client_id: "matemo",
      redirect_uri: RETURN,
    });
    expect(speys.calls[1].url).toBe(`${BASE}/oauth/userinfo`);
    expect((speys.calls[1].init?.headers as Record<string, string>).Authorization).toBe("Bearer t1");
  });

  it("drops an e-mail Speys hasn't verified", async () => {
    const speys = fakeSpeys(
      { body: { access_token: "t1", scope: "identity" } },
      { body: { sub: "abc", email: "a@b.c", email_verified: false } },
    );
    await expect(exchange(speys.fetchImpl)).resolves.toEqual({ subject: "abc", email: null, name: null });
  });

  it("never sends a code back to an address that isn't the client's", async () => {
    const speys = fakeSpeys({ body: {} }, { body: {} });
    await expect(exchange(speys.fetchImpl, "https://evil.test/auth/speys")).rejects.toBeInstanceOf(IdTokenError);
    expect(speys.calls).toHaveLength(0);
  });

  it("refuses a token that isn't an identity token, and a refused code", async () => {
    const mcp = fakeSpeys({ body: { access_token: "t1", scope: "speys" } }, { body: { sub: "abc" } });
    await expect(exchange(mcp.fetchImpl)).rejects.toBeInstanceOf(IdTokenError);
    const refused = fakeSpeys({ status: 400, body: { error: "invalid_grant" } }, { body: {} });
    await expect(exchange(refused.fetchImpl)).rejects.toBeInstanceOf(IdTokenError);
  });

  it("needs a subject", async () => {
    const speys = fakeSpeys({ body: { access_token: "t1", scope: "identity" } }, { body: { email: "a@b.c" } });
    await expect(exchange(speys.fetchImpl)).rejects.toBeInstanceOf(IdTokenError);
  });
});

it("names the Firebase user of a new Speys account", () => {
  expect(speysAuthId("abc")).toBe("speys:abc");
});
