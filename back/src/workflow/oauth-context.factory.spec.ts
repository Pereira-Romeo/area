import { makeContextFactory } from "./contextFactory.js";
import { Permanent, ReauthRequired, Transient } from "../sdk/errors.js";
import { ConnectionHasNoTokenError, ConnectionNotFoundError, ReconnectRequiredError } from "../oauth/oauth.errors.js"; // adjust

const oauthAuth = {
  type: "oauth2" as const,
  provider: "github",
  scopes: ["repo"]
};

function setup() {
  const oauth = {
    getAccessToken: vi.fn(async () => "tok123"),
    markNeedsReconnect: vi.fn(async () => undefined)
  };
  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response("ok", { status: 200 }));
  const controller = new AbortController();
  const make = makeContextFactory(oauth as any);
  return { oauth, fetchSpy, controller, make };
}

afterEach(() => vi.restoreAllMocks());

describe("makeContextFactory", () => {
  it("adds the bearer token and forwards the signal", async () => {
    const { oauth, fetchSpy, controller, make } = setup();
    const ctx = await make(7, oauthAuth, controller.signal);
    await ctx.http.fetch("https://api.example.com/x", {
      headers: { "x-custom": "1" }
    });

    expect(oauth.getAccessToken).toHaveBeenCalledWith(
      7,
      "github",
      oauthAuth.scopes
    );
    const [, init] = fetchSpy.mock.calls[0];
    const headers = new Headers(init!.headers);
    expect(headers.get("Authorization")).toBe("Bearer tok123");
    expect(headers.get("x-custom")).toBe("1");
    expect(init!.signal).toBe(controller.signal);
  });

  it("fetches the token on every request", async () => {
    const { oauth, controller, make } = setup();
    const ctx = await make(7, oauthAuth, controller.signal);
    await ctx.http.fetch("https://api.example.com/a");
    await ctx.http.fetch("https://api.example.com/b");
    expect(oauth.getAccessToken).toHaveBeenCalledTimes(2);
  });

  it("does not touch OAuth for services without auth", async () => {
    const { oauth, fetchSpy, controller, make } = setup();
    const ctx = await make(7, { type: "none" }, controller.signal);
    await ctx.http.fetch("https://api.example.com/x");
    expect(oauth.getAccessToken).not.toHaveBeenCalled();
    expect(
      new Headers(fetchSpy.mock.calls[0][1]!.headers).has("Authorization")
    ).toBe(false);
  });

  it("on 401: flags the connection and throws ReauthRequired", async () => {
    const { oauth, fetchSpy, controller, make } = setup();
    fetchSpy.mockImplementation(
      async () => new Response("no", { status: 401 })
    );
    const ctx = await make(7, oauthAuth, controller.signal);
    await expect(
      ctx.http.fetch("https://api.example.com/x")
    ).rejects.toBeInstanceOf(ReauthRequired);
    expect(oauth.markNeedsReconnect).toHaveBeenCalledWith(
      7,
      "github",
      expect.stringContaining("401")
    );
  });

  it("passes other statuses through for assertOk to handle", async () => {
    const { fetchSpy, controller, make } = setup();
    fetchSpy.mockImplementation(
      async () => new Response("slow", { status: 429 })
    );
    const ctx = await make(7, oauthAuth, controller.signal);
    const res = await ctx.http.fetch("https://api.example.com/x");
    expect(res.status).toBe(429);
  });

  describe("maps OAuth module errors", () => {
    const cases: [string, Error, new (...a: any[]) => Error][] = [
      [
        "not connected",
        new ConnectionNotFoundError(7, "github"),
        ReauthRequired
      ],
      [
        "needs reconnect",
        new ReconnectRequiredError(7, "github", "revoked"),
        ReauthRequired
      ],
      [
        "no token stored",
        new ConnectionHasNoTokenError(7, "github"),
        Permanent
      ],
      ["network error while refreshing", new Error("ECONNRESET"), Transient]
    ];
    it.each(cases)("%s", async (_name, thrown, expected) => {
      const { oauth, controller, make } = setup();
      oauth.getAccessToken.mockRejectedValue(thrown);
      const ctx = await make(7, oauthAuth, controller.signal);
      await expect(
        ctx.http.fetch("https://api.example.com/x")
      ).rejects.toBeInstanceOf(expected);
    });
  });

  it("turns network failures into Transient", async () => {
    const { fetchSpy, controller, make } = setup();
    fetchSpy.mockRejectedValue(new TypeError("fetch failed"));
    const ctx = await make(7, oauthAuth, controller.signal);
    await expect(
      ctx.http.fetch("https://api.example.com/x")
    ).rejects.toBeInstanceOf(Transient);
  });

  it("lets aborts through untouched", async () => {
    const { fetchSpy, controller, make } = setup();
    const abortError = new Error("aborted");
    controller.abort();
    fetchSpy.mockRejectedValue(abortError);
    const ctx = await make(7, oauthAuth, controller.signal);
    await expect(ctx.http.fetch("https://api.example.com/x")).rejects.toBe(
      abortError
    );
  });
});
