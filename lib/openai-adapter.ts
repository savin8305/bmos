import OpenAI from "openai";
import type {
  AdapterConfig,
  LLMClient,
  LLMContentBlock,
  LLMMessage,
} from "@/lib/llm-providers";

/**
 * Anthropic-shaped adapter over an OpenAI-compatible provider.
 *
 * The app calls `client.messages.create({ system, messages, max_tokens, tools,
 * tool_choice })` and `client.messages.stream(...)`, then reads Anthropic-style
 * response shapes (`content: [{type:"text",text} | {type:"tool_use",input}]`
 * and `content_block_delta`/`text_delta` stream events). This adapter
 * translates those to/from the OpenAI chat-completions format so no route code
 * has to change.
 */

type AnyObj = Record<string, any>;

function blockText(block: AnyObj): string {
  if (typeof block === "string") return block;
  if (block && typeof block === "object") {
    if (typeof block.text === "string") return block.text;
    if (typeof block.content === "string") return block.content;
  }
  return "";
}

function contentToString(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map(blockText).join("\n");
  return content == null ? "" : String(content);
}

function toMessages(system: unknown, messages: AnyObj[]): OpenAI.Chat.ChatCompletionMessageParam[] {
  const out: OpenAI.Chat.ChatCompletionMessageParam[] = [];
  const sys = contentToString(system).trim();
  if (sys) out.push({ role: "system", content: sys });
  for (const m of messages ?? []) {
    const role = m.role === "assistant" ? "assistant" : "user";
    out.push({ role, content: contentToString(m.content) } as OpenAI.Chat.ChatCompletionMessageParam);
  }
  return out;
}

function toTools(tools: AnyObj[] | undefined): OpenAI.Chat.ChatCompletionTool[] | undefined {
  if (!Array.isArray(tools) || tools.length === 0) return undefined;
  return tools.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema ?? t.parameters ?? { type: "object", properties: {} },
    },
  }));
}

function toToolChoice(tc: AnyObj | string | undefined): OpenAI.Chat.ChatCompletionToolChoiceOption | undefined {
  if (!tc) return undefined;
  if (typeof tc === "string") return tc as OpenAI.Chat.ChatCompletionToolChoiceOption;
  if (tc.type === "tool" && tc.name) return { type: "function", function: { name: tc.name } };
  if (tc.type === "any") return "required";
  if (tc.type === "auto") return "auto";
  if (tc.type === "none") return "none";
  return undefined;
}

function safeParseArgs(raw: unknown): unknown {
  if (typeof raw !== "string") return raw ?? {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function createOpenAIAdapter(config: AdapterConfig): LLMClient {
  const client = new OpenAI({ baseURL: config.baseURL, apiKey: config.apiKey });

  const buildParams = (body: AnyObj) => {
    const requested = Number(body.max_tokens);
    const params: AnyObj = {
      model: body.model || config.model,
      messages: toMessages(body.system, body.messages),
      max_tokens: Math.min(
        Number.isFinite(requested) && requested > 0 ? requested : config.maxOutputTokens,
        config.maxOutputTokens,
      ),
    };
    if (typeof body.temperature === "number") params.temperature = body.temperature;
    if (body.response_format && config.supportsJsonObject) {
      params.response_format = body.response_format;
    }

    const tools = config.supportsTools ? toTools(body.tools) : undefined;
    if (tools) {
      params.tools = tools;
      const choice = toToolChoice(body.tool_choice);
      if (choice) params.tool_choice = choice;
    }
    return params;
  };

  return {
    messages: {
      async create(body: AnyObj): Promise<LLMMessage> {
        const params = buildParams(body) as unknown as OpenAI.Chat.ChatCompletionCreateParamsNonStreaming;
        const resp = await client.chat.completions.create(params);
        const choice = resp.choices?.[0];
        const msg = choice?.message;
        const content: LLMContentBlock[] = [];

        const toolCalls = (msg as AnyObj)?.tool_calls;
        if (Array.isArray(toolCalls)) {
          for (const tc of toolCalls) {
            content.push({
              type: "tool_use",
              id: tc.id,
              name: tc.function?.name,
              input: safeParseArgs(tc.function?.arguments),
            });
          }
        }
        if (typeof msg?.content === "string" && msg.content.length > 0) {
          content.push({ type: "text", text: msg.content });
        }
        if (content.length === 0) content.push({ type: "text", text: "" });

        return {
          id: resp.id,
          model: resp.model,
          role: "assistant",
          content,
          stop_reason: choice?.finish_reason ?? null,
          usage: resp.usage,
        };
      },

      stream(body: AnyObj) {
        const params = {
          ...buildParams(body),
          stream: true,
        } as unknown as OpenAI.Chat.ChatCompletionCreateParamsStreaming;
        // Returns an async iterable of Anthropic-shaped stream events. The
        // OpenAI request is started lazily on first iteration.
        async function* gen() {
          const s = await client.chat.completions.create(params);
          for await (const chunk of s) {
            const delta = chunk?.choices?.[0]?.delta?.content;
            if (delta) {
              yield { type: "content_block_delta", delta: { type: "text_delta", text: delta } };
            }
          }
          yield { type: "message_stop" };
        }
        return gen();
      },
    },
  };
}
