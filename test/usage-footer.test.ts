import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { discoverAndLoadExtensions, type ExtensionContext } from "@earendil-works/pi-coding-agent";

const extensionPath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

test("pi-usage loads and the footer shows cached quota only for the active provider", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gustave-usage-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const offline = process.env.PI_OFFLINE;
  process.env.PI_OFFLINE = "0";
  t.after(() => {
    if (offline === undefined) delete process.env.PI_OFFLINE;
    else process.env.PI_OFFLINE = offline;
  });
  const result = await discoverAndLoadExtensions(
    [extensionPath("../node_modules/pi-usage"), extensionPath("../extensions/usage-footer.ts")],
    dir,
    dir
  );
  assert.deepEqual(result.errors, []);
  const [panel, footer] = result.extensions;
  assert.equal(panel.commands.has("usage"), true);

  const response = Promise.withResolvers<Response>();
  const fetchUsage = t.mock.method(globalThis, "fetch", () => response.promise);
  const model = { provider: "openai-codex" };
  const setStatus = t.mock.fn<(key: string, text: string | undefined) => void>();
  const ctx = {
    mode: "tui",
    model,
    modelRegistry: { getApiKeyForProvider: async () => "test-credential" },
    ui: { setStatus },
  } as unknown as ExtensionContext;
  const emit = (event: string, payload: unknown = {}) => footer.handlers.get(event)?.[0](payload, ctx);
  const lastStatus = () => setStatus.mock.calls.at(-1)?.arguments;

  emit("session_start");
  emit("model_select", { model: { provider: "amazon-bedrock" } });
  response.resolve(Response.json({ rate_limit: { primary_window: { used_percent: 24 }, secondary_window: { used_percent: 9 } } }));
  await setImmediate();
  assert.deepEqual(lastStatus(), ["subscription-usage", undefined]);

  emit("model_select", { model });
  await setImmediate();
  assert.deepEqual(lastStatus(), ["subscription-usage", "session 24% · weekly 9% used"]);
  emit("agent_end");
  assert.equal(fetchUsage.mock.callCount(), 1);
});
