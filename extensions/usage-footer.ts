import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { clampPercent, detectProvider, fetchCodexUsage, fetchKimiUsage, fetchZaiUsage } from "pi-usage/extensions/usage/core.ts";

const statusKey = "subscription-usage";
const refreshIntervalMs = 2 * 60_000;
const fetchUsage = { codex: fetchCodexUsage, kimi: fetchKimiUsage, zai: fetchZaiUsage };
type Provider = keyof typeof fetchUsage;
type Sample = { expiresAt: number; text: Promise<string | undefined> };

export default function usageFooter(pi: ExtensionAPI) {
  const samples = new Map<Provider, Sample>();
  let active: Sample | undefined;

  async function readUsage(ctx: ExtensionContext, provider: Provider, providerId: string) {
    const credential = await ctx.modelRegistry.getApiKeyForProvider(providerId);
    if (!credential) return;
    const usage = await fetchUsage[provider](credential);
    if (!usage.error) {
      return `session ${clampPercent(usage.session)}% · weekly ${clampPercent(usage.weekly)}% used`;
    }
  }

  function refresh(ctx: ExtensionContext, model = ctx.model) {
    if (ctx.mode !== "tui" || /^(1|true|yes)$/i.test(process.env.PI_OFFLINE ?? "")) return;
    const provider = detectProvider(model);
    if (!model || !provider) {
      active = undefined;
      ctx.ui.setStatus(statusKey, undefined);
      return;
    }

    const cached = samples.get(provider);
    let sample = cached;
    if (!sample || sample.expiresAt <= Date.now()) {
      sample = {
        expiresAt: Date.now() + refreshIntervalMs,
        text: readUsage(ctx, provider, model.provider).catch(() => undefined),
      };
      samples.set(provider, sample);
    }
    if (sample === active) return;
    if (cached !== active || !active) ctx.ui.setStatus(statusKey, undefined);
    active = sample;
    void sample.text.then((text) => {
      if (active === sample) ctx.ui.setStatus(statusKey, text);
    });
  }

  pi.on("session_start", (_event, ctx) => refresh(ctx));
  pi.on("model_select", (event, ctx) => refresh(ctx, event.model));
  pi.on("agent_end", (_event, ctx) => refresh(ctx));
  pi.on("session_shutdown", () => {
    active = undefined;
    samples.clear();
  });
}
