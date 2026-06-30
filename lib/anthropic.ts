import Anthropic from "@anthropic-ai/sdk";
import { resolveLLM, type LLMClient } from "@/lib/llm-providers";
import { createOpenAIAdapter } from "@/lib/openai-adapter";

/**
 * Shared LLM client + model constant — now provider-agnostic.
 *
 * Historically this returned an Anthropic client. The app, however, only uses
 * a narrow slice of the chat API (string messages, an optional forced tool
 * call, and text streaming), all of which the OpenAI-compatible protocol
 * supports. So this module now resolves ANY configured provider (Groq, Google
 * Gemini, OpenRouter, Hugging Face, Together, Cerebras, Mistral, OpenAI, or a
 * custom endpoint) and returns either the native Anthropic SDK or an
 * Anthropic-shaped adapter over that provider.
 *
 * The public surface (`getAnthropic`, `MODEL`, `hasApiKey`) is unchanged, so
 * every existing route keeps working without edits. Configure via .env.local —
 * see lib/llm-providers.ts. If only ANTHROPIC_API_KEY is set, behavior is
 * identical to before.
 */

const resolved = resolveLLM();

/** The active model id for whichever provider is configured. */
export const MODEL = resolved.model;

/** Which backend is active: "anthropic", "openai" (compatible), or "none". */
export const PROVIDER_KIND = resolved.kind;

/** Human-friendly provider label, e.g. "Groq", "Google Gemini", "Anthropic". */
export const PROVIDER_LABEL = resolved.label;

/** True when some provider is configured with a usable key. */
export const hasApiKey = (): boolean => resolved.configured;

/** Clearer alias — the app is no longer Anthropic-specific. */
export const llmConfigured = hasApiKey;

/** Message explaining how to configure a provider when none is set. */
export const llmHelpMessage = (): string => resolved.helpMessage;

let client: LLMClient | null = null;

/**
 * Lazily construct the active LLM client so the app can boot (and pages can
 * render) even when no provider is configured. AI routes call this and surface
 * a clear, actionable error if nothing is set up.
 *
 * Kept named `getAnthropic` for drop-in compatibility with existing imports.
 */
export function getAnthropic(): LLMClient {
  if (!resolved.configured) {
    throw new Error(resolved.helpMessage);
  }
  if (!client) {
    if (resolved.kind === "anthropic") {
      client = new Anthropic({ apiKey: resolved.apiKey }) as unknown as LLMClient;
    } else if (resolved.kind === "openai" && resolved.openaiConfig) {
      client = createOpenAIAdapter(resolved.openaiConfig);
    } else {
      throw new Error(resolved.helpMessage);
    }
  }
  return client;
}

/** Same client, clearer name for new code. */
export const getLLM = getAnthropic;
