import { BadRequestException, Inject, Injectable, Optional } from "@nestjs/common";
import { AiProviderClient } from "./ai-provider.client.js";

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantChatRequest {
  message: string;
  page?: string;
  history?: AssistantMessage[];
}

function buildDeterministicFallbackReply(message: string, page?: string): string {
  const q = message.toLowerCase();

  if (q.includes("sql") || q.includes("join") || q.includes("query")) {
    return "In SQL Workspace, keep queries read-only (SELECT / WITH). Prefer filtering early in WHERE before GROUP BY, and check the Query Plan tab to verify index usage (SEARCH / USING INDEX) instead of full table scans.";
  }

  if (q.includes("index") || q.includes("b-tree") || q.includes("btree") || q.includes("isolation") || q.includes("deadlock") || q.includes("dbms")) {
    return "In DBMS design: (1) B-Tree composite indexes follow the leftmost prefix rule, (2) Repeatable Read stops Non-Repeatable Reads while Serializable stops Phantom Reads, and (3) acquiring locks in canonical ID order eliminates deadlocks.";
  }

  if (q.includes("system design") || q.includes("scale") || q.includes("cache") || q.includes("load balancer") || page?.includes("system-design")) {
    return "For scalable System Design: start with Client -> Load Balancer -> API Gateway -> stateless Services. Add a Redis Cache for read-heavy hot keys, a Message Queue (Kafka/SQS) for async jobs, and Monitoring for p95 latency and error rates.";
  }

  if (q.includes("roadmap") || q.includes("interview") || q.includes("tier")) {
    return "Focus on building Core DSA mastery first (Arrays, Hash Tables, Two Pointers), then advance to Trees, Graphs, and Dynamic Programming. Use your Personalized Roadmap daily checklist and Aim for 75%+ Interview Readiness.";
  }

  return "I am your SkillDrillCode AI Assistant. Ask me about DSA problem-solving approaches, SQL query optimization, DBMS transactions/isolation, System Design trade-offs, or your Personalized Roadmap.";
}

@Injectable()
export class AiAssistantService {
  constructor(
    @Optional()
    @Inject(AiProviderClient)
    private readonly aiClient?: AiProviderClient,
  ) {}

  async chat(input: AssistantChatRequest) {
    const message = input.message?.trim();
    if (!message) {
      throw new BadRequestException("Message cannot be empty.");
    }

    const recentHistory = (input.history ?? [])
      .slice(-6)
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n");

    const systemPrompt =
      "You are the SkillDrillCode Engineering Assistant. Help learners concisely and clearly with DSA, SQL, DBMS internals, System Design architecture, and interview preparation. Keep answers practical, structured, and under 180 words.";

    const userPrompt = [
      input.page ? `Current workspace page: ${input.page}` : "",
      recentHistory ? `Recent conversation:\n${recentHistory}` : "",
      `User question: ${message}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    if (this.aiClient?.getRuntimeMetadata?.().configured) {
      try {
        const completion = await this.aiClient.complete(systemPrompt, userPrompt, 512);
        if (completion.output?.trim()) {
          return {
            reply: completion.output.trim(),
            provider: `${completion.provider}:${completion.model}`,
          };
        }
      } catch {
        // Fall back to deterministic engineering helper below
      }
    }

    return {
      reply: buildDeterministicFallbackReply(message, input.page),
      provider: "algoarena-assistant-fallback",
    };
  }
}
