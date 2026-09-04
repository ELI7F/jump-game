import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Tool Definitions ─────────────────────────────────────────────────────────

const searchWeb = betaZodTool({
  name: "search_web",
  description: "Search the web for current information",
  inputSchema: z.object({
    query: z.string().describe("The search query"),
    max_results: z.number().optional().describe("Max results to return"),
  }),
  run: async ({ query, max_results = 5 }) => {
    // Replace with real search API
    return JSON.stringify([
      { title: `Result for: ${query}`, url: "https://example.com", snippet: "..." },
    ].slice(0, max_results));
  },
});

const runCode = betaZodTool({
  name: "run_code",
  description: "Execute Python code and return the output",
  inputSchema: z.object({
    code: z.string().describe("Python code to execute"),
    timeout_ms: z.number().optional(),
  }),
  run: async ({ code }) => {
    // Replace with real sandbox execution
    console.error(`[TOOL] Running code:\n${code}`);
    return "Output: (sandbox not connected)";
  },
});

// ─── Structured Output Schema ─────────────────────────────────────────────────

const AnalysisResult = z.object({
  summary: z.string(),
  key_findings: z.array(z.string()),
  confidence: z.number().min(0).max(1),
  next_steps: z.array(z.string()),
});

type AnalysisResult = z.infer<typeof AnalysisResult>;

// ─── Prompt-cached system prompt ─────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an advanced research assistant with access to web search and code execution.

Your capabilities:
- Deep analytical thinking before responding
- Web research for current information
- Code execution for data analysis
- Structured, evidence-based responses

Always think deeply before answering complex questions.
Use tools proactively when they would improve answer quality.
Be precise, thorough, and honest about uncertainty.`;

// ─── Long-running conversation with compaction ────────────────────────────────

type BetaMessage = Anthropic.Beta.BetaMessage;
type BetaMessageParam = Anthropic.Beta.BetaMessageParam;

const messages: BetaMessageParam[] = [];

async function chat(userMessage: string): Promise<string> {
  messages.push({ role: "user", content: userMessage });

  const response = await client.beta.messages.create({
    betas: ["compact-2026-01-12"],
    model: "claude-opus-4-7",
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "high" },
    // Prompt caching on the system prompt (stable prefix)
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages,
    // Compaction: summarize when context grows large
    context_management: {
      edits: [{ type: "compact_20260112" }],
    },
  });

  // Must append full content (including compaction blocks)
  messages.push({ role: "assistant", content: response.content });

  const text = response.content.find(
    (b): b is Anthropic.Beta.BetaTextBlock => b.type === "text"
  );

  logUsage(response);
  return text?.text ?? "";
}

// ─── Streaming with tool runner ───────────────────────────────────────────────

async function streamWithTools(userMessage: string): Promise<void> {
  console.log("\n🤔 Thinking + streaming...\n");

  const runner = client.beta.messages.toolRunner({
    model: "claude-opus-4-7",
    max_tokens: 64000,
    thinking: { type: "adaptive" },
    output_config: { effort: "max" },
    // Prompt caching
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [searchWeb, runCode],
    messages: [{ role: "user", content: userMessage }],
    stream: true,
  });

  for await (const messageStream of runner) {
    for await (const event of messageStream) {
      if (event.type === "content_block_delta") {
        if (event.delta.type === "text_delta") {
          process.stdout.write(event.delta.text);
        } else if (event.delta.type === "thinking_delta") {
          // Uncomment to show thinking:
          // process.stdout.write(`\x1b[2m${event.delta.thinking}\x1b[0m`);
        }
      }
    }
  }

  console.log("\n");
}

// ─── Structured output extraction ─────────────────────────────────────────────

async function analyzeStructured(topic: string): Promise<AnalysisResult | null> {
  const response = await client.messages.parse({
    model: "claude-opus-4-7",
    max_tokens: 8000,
    thinking: { type: "adaptive" },
    output_config: {
      format: zodOutputFormat(AnalysisResult),
    },
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [
      {
        role: "user",
        content: `Analyze this topic and provide a structured analysis: ${topic}`,
      },
    ],
  });

  logUsage(response as Anthropic.Message);
  return response.parsed_output;
}

// ─── Usage logging ────────────────────────────────────────────────────────────

function logUsage(response: Anthropic.Message | BetaMessage): void {
  const u = response.usage as Anthropic.Usage & {
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
  };
  console.error(
    `\n[Usage] in=${u.input_tokens} out=${u.output_tokens}` +
      (u.cache_read_input_tokens ? ` cache_hit=${u.cache_read_input_tokens}` : "") +
      (u.cache_creation_input_tokens ? ` cache_write=${u.cache_creation_input_tokens}` : "")
  );
}

// ─── Error handling ───────────────────────────────────────────────────────────

function handleError(error: unknown): never {
  if (error instanceof Anthropic.RateLimitError) {
    console.error("Rate limited — retry after cooldown");
  } else if (error instanceof Anthropic.AuthenticationError) {
    console.error("Invalid API key");
  } else if (error instanceof Anthropic.BadRequestError) {
    console.error("Bad request:", (error as Anthropic.BadRequestError).message);
  } else if (error instanceof Anthropic.APIError) {
    console.error(`API error ${(error as Anthropic.APIError).status}`);
  }
  throw error;
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function main() {
  try {
    // 1. Stream with tool use
    await streamWithTools(
      "What are the latest breakthroughs in quantum computing? Search for recent news and summarize."
    );

    // 2. Multi-turn conversation with compaction
    console.log("=== Multi-turn with compaction ===");
    console.log(await chat("I'm researching AI safety. What are the key concerns?"));
    console.log(await chat("How does interpretability research help address those?"));
    console.log(await chat("What can a developer do today to build safer AI systems?"));

    // 3. Structured output
    console.log("\n=== Structured Analysis ===");
    const analysis = await analyzeStructured("the impact of LLMs on software development");
    if (analysis) {
      console.log("Summary:", analysis.summary);
      console.log("Confidence:", (analysis.confidence * 100).toFixed(0) + "%");
      console.log("Key findings:", analysis.key_findings);
      console.log("Next steps:", analysis.next_steps);
    }
  } catch (error) {
    handleError(error);
  }
}

main();
