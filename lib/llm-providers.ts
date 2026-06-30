/**
 * Provider-agnostic LLM configuration.
 *
 * The app was written against the Anthropic SDK, but almost every modern LLM
 * API speaks the OpenAI-compatible `/chat/completions` protocol. This module
 * resolves which provider to use from environment variables and exposes a
 * single loose `LLMClient` shape that both the native Anthropic SDK and our
 * OpenAI-compatible adapter satisfy — so existing routes don't change.
 *
 * Configure with env (.env.local):
 *   LLM_PROVIDER=groq            # one of the preset keys below (or "anthropic")
 *   LLM_API_KEY=...              # the provider key (or use the provider-specific var)
 *   LLM_MODEL=...                # optional: override the default model
 *   LLM_BASE_URL=...             # optional: any custom OpenAI-compatible endpoint
 *
 * If nothing is set but ANTHROPIC_API_KEY exists, it falls back to Anthropic,
 * so previously-working Anthropic setups behave exactly as before.
 */

/**
 * Anthropic-shaped response types. Concrete enough that existing call sites
 * (`message.content.map((b) => b.type === "text" ? b.text : "")`) keep their
 * types, but loose on the request body so any provider's params pass through.
 */
export interface LLMTextBlock {
  type: "text";
  text: string;
}
export interface LLMToolUseBlock {
  type: "tool_use";
  id?: string;
  name?: string;
  input: unknown;
}
export type LLMContentBlock = LLMTextBlock | LLMToolUseBlock;

export interface LLMMessage {
  id?: string;
  model?: string;
  role?: string;
  content: LLMContentBlock[];
  stop_reason?: string | null;
  usage?: unknown;
}

export interface LLMStreamEvent {
  type: string;
  delta?: { type?: string; text?: string };
}

/**
 * The narrow LLM surface the app actually uses. Both the native Anthropic SDK
 * (cast) and our OpenAI-compatible adapter satisfy it, so existing routes drop
 * in unchanged.
 */
export interface LLMClient {
  messages: {
    create(body: any): Promise<LLMMessage>;
    stream(body: any): AsyncIterable<LLMStreamEvent>;
  };
}

export interface ProviderPreset {
  id: string;
  label: string;
  /** OpenAI-compatible base URL — the part BEFORE `/chat/completions`. */
  baseURL: string;
  defaultModel: string;
  /** Env var names (besides LLM_API_KEY) to look for this provider's key. */
  keyEnvNames: string[];
  getKeyUrl: string;
  /** Clamp ceiling for max output tokens (per-request max_tokens is capped to this). */
  maxOutputTokens: number;
  supportsTools: boolean;
  supportsJsonObject: boolean;
  notes: string;
}

/**
 * Preset endpoints + sensible default free models. Endpoints/model IDs verified
 * against each provider's official 2026 docs. Override the model anytime with
 * LLM_MODEL.
 */
export const PRESETS: Record<string, ProviderPreset> = {
  groq: {
    id: "groq",
    label: "Groq",
    baseURL: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    keyEnvNames: ["GROQ_API_KEY"],
    getKeyUrl: "https://console.groq.com/keys",
    maxOutputTokens: 8000,
    supportsTools: true,
    supportsJsonObject: true,
    notes:
      "Free tier (no card), very fast. Free tier ≈ 12k tokens/min, so output is capped at 8k. For the heaviest structured JSON, set LLM_MODEL=openai/gpt-oss-120b. Expect occasional 429s on large generations.",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    defaultModel: "gemini-2.5-flash",
    keyEnvNames: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
    getKeyUrl: "https://aistudio.google.com/apikey",
    maxOutputTokens: 65536,
    supportsTools: true,
    supportsJsonObject: true,
    notes: "Very generous free tier and large output limit — best for big structured JSON.",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    baseURL: "https://openrouter.ai/api/v1",
    defaultModel: "meta-llama/llama-3.3-70b-instruct:free",
    keyEnvNames: ["OPENROUTER_API_KEY"],
    getKeyUrl: "https://openrouter.ai/keys",
    maxOutputTokens: 16384,
    supportsTools: true,
    supportsJsonObject: true,
    notes: "Aggregator with many ':free' models. Daily free-request limits apply.",
  },
  huggingface: {
    id: "huggingface",
    label: "Hugging Face",
    baseURL: "https://router.huggingface.co/v1",
    defaultModel: "openai/gpt-oss-120b",
    keyEnvNames: ["HF_TOKEN", "HUGGINGFACE_API_KEY", "HUGGING_FACE_HUB_TOKEN"],
    getKeyUrl:
      "https://huggingface.co/settings/tokens/new?ownUserPermissions=inference.serverless.write&tokenType=fineGrained",
    maxOutputTokens: 16384,
    supportsTools: true,
    supportsJsonObject: true,
    notes:
      "Inference Providers router. Token must be FINE-GRAINED with the 'inference.serverless.write' permission. Free credit is only ~$0.10/month — fine for testing, runs out fast under heavy use. Pin a backend with a suffix, e.g. openai/gpt-oss-120b:fireworks-ai.",
  },
  cerebras: {
    id: "cerebras",
    label: "Cerebras",
    baseURL: "https://api.cerebras.ai/v1",
    defaultModel: "llama-3.3-70b",
    keyEnvNames: ["CEREBRAS_API_KEY"],
    getKeyUrl: "https://cloud.cerebras.ai/",
    maxOutputTokens: 16384,
    supportsTools: true,
    supportsJsonObject: true,
    notes: "Free tier, extremely fast inference.",
  },
  together: {
    id: "together",
    label: "Together AI",
    baseURL: "https://api.together.xyz/v1",
    defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo-Free",
    keyEnvNames: ["TOGETHER_API_KEY"],
    getKeyUrl: "https://api.together.ai/settings/api-keys",
    maxOutputTokens: 8192,
    supportsTools: true,
    supportsJsonObject: true,
    notes: "Free '-Free' model variants plus a small starting credit.",
  },
  mistral: {
    id: "mistral",
    label: "Mistral",
    baseURL: "https://api.mistral.ai/v1",
    defaultModel: "mistral-small-latest",
    keyEnvNames: ["MISTRAL_API_KEY"],
    getKeyUrl: "https://console.mistral.ai/api-keys/",
    maxOutputTokens: 16384,
    supportsTools: true,
    supportsJsonObject: true,
    notes: "Free experimental tier on La Plateforme.",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    baseURL: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    keyEnvNames: ["OPENAI_API_KEY"],
    getKeyUrl: "https://platform.openai.com/api-keys",
    maxOutputTokens: 16384,
    supportsTools: true,
    supportsJsonObject: true,
    notes: "Paid (no free tier), included for completeness.",
  },
};

export interface AdapterConfig {
  provider: string;
  baseURL: string;
  apiKey: string;
  model: string;
  maxOutputTokens: number;
  supportsTools: boolean;
  supportsJsonObject: boolean;
}

export interface ResolvedLLM {
  kind: "anthropic" | "openai" | "none";
  configured: boolean;
  /** Active model id (string) for whichever backend is selected. */
  model: string;
  label: string;
  /** Human-friendly message explaining how to configure a provider. */
  helpMessage: string;
  apiKey?: string;
  openaiConfig?: AdapterConfig;
}

const PLACEHOLDERS = new Set(["", "your_key_here", "changeme", "todo"]);

function envVal(name: string): string {
  const v = (process.env[name] ?? "").trim();
  return PLACEHOLDERS.has(v.toLowerCase()) ? "" : v;
}

function firstEnv(names: string[]): string {
  for (const n of names) {
    const v = envVal(n);
    if (v) return v;
  }
  return "";
}

/**
 * Best-effort guess of the provider from an API key's prefix, so a user who
 * sets LLM_API_KEY without LLM_PROVIDER still works. Order matters (check the
 * more specific prefixes first).
 */
export function inferProviderFromKey(key: string): string {
  const k = key.trim();
  if (!k) return "";
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("sk-or-")) return "openrouter";
  if (k.startsWith("hf_")) return "huggingface";
  if (k.startsWith("csk-")) return "cerebras";
  if (k.startsWith("AIza")) return "gemini";
  if (k.startsWith("sk-ant-")) return "anthropic";
  if (k.startsWith("sk-")) return "openai"; // sk-proj-..., sk-...
  return "";
}

function buildHelp(): string {
  const list = Object.values(PRESETS)
    .map((p) => `  • ${p.id} — ${p.label} (key: ${p.getKeyUrl})`)
    .join("\n");
  return [
    "No LLM provider is configured. Pick any provider below, create a free API key, and add two lines to .env.local:",
    "",
    "  LLM_PROVIDER=groq",
    "  LLM_API_KEY=<your key>",
    "",
    "Then restart the dev server. Supported providers:",
    list,
    "",
    "Advanced: set LLM_MODEL to override the model, or LLM_BASE_URL + LLM_API_KEY for any other OpenAI-compatible endpoint.",
  ].join("\n");
}

/** Resolve the active LLM configuration from environment variables. */
export function resolveLLM(): ResolvedLLM {
  const explicit = (process.env.LLM_PROVIDER ?? "").toLowerCase().trim();
  const anthropicKey = envVal("ANTHROPIC_API_KEY");
  const helpMessage = buildHelp();

  // If no provider is named, infer it from the LLM_API_KEY prefix so a user
  // who pasted just a key (e.g. gsk_... for Groq) still works out of the box.
  const provider = explicit || inferProviderFromKey(envVal("LLM_API_KEY"));

  const anthropicResult = (): ResolvedLLM => {
    const apiKey = anthropicKey || envVal("LLM_API_KEY");
    return {
      kind: "anthropic",
      configured: Boolean(apiKey),
      model: envVal("LLM_MODEL") || "claude-sonnet-4-6",
      label: "Anthropic",
      helpMessage,
      apiKey,
    };
  };

  // Explicit Anthropic selection.
  if (provider === "anthropic" || provider === "claude") return anthropicResult();

  // A named preset provider.
  const preset = provider ? PRESETS[provider] : undefined;
  if (preset) {
    const apiKey = firstEnv(["LLM_API_KEY", ...preset.keyEnvNames]);
    const model = envVal("LLM_MODEL") || preset.defaultModel;
    const baseURL = envVal("LLM_BASE_URL") || preset.baseURL;
    return {
      kind: "openai",
      configured: Boolean(apiKey),
      model,
      label: preset.label,
      helpMessage,
      openaiConfig: {
        provider: preset.id,
        baseURL,
        apiKey,
        model,
        maxOutputTokens: preset.maxOutputTokens,
        supportsTools: preset.supportsTools,
        supportsJsonObject: preset.supportsJsonObject,
      },
    };
  }

  // A raw custom OpenAI-compatible endpoint.
  const customBase = envVal("LLM_BASE_URL");
  const customKey = envVal("LLM_API_KEY");
  if (customBase && customKey) {
    const model = envVal("LLM_MODEL") || "gpt-4o-mini";
    return {
      kind: "openai",
      configured: true,
      model,
      label: "Custom (OpenAI-compatible)",
      helpMessage,
      openaiConfig: {
        provider: "custom",
        baseURL: customBase,
        apiKey: customKey,
        model,
        maxOutputTokens: Number(process.env.LLM_MAX_OUTPUT_TOKENS) || 16384,
        supportsTools: process.env.LLM_SUPPORTS_TOOLS !== "false",
        supportsJsonObject: process.env.LLM_SUPPORTS_JSON !== "false",
      },
    };
  }

  // Fallback: a working Anthropic key with no other provider chosen.
  if (anthropicKey) return anthropicResult();

  return { kind: "none", configured: false, model: "", label: "none", helpMessage };
}
