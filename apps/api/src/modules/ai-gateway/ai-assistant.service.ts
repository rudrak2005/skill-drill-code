import { BadRequestException, Inject, Injectable, Optional } from "@nestjs/common";
import { AiProviderClient } from "./ai-provider.client.js";

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantPageContext {
  path?: string;
  title?: string;
  heading?: string;
  excerpt?: string;
  theme?: "light" | "dark";
}

export interface AssistantProposedAction {
  id: string;
  type: "navigate" | "search" | "set_theme" | "scroll";
  label: string;
  path?: string;
  query?: string;
  theme?: "light" | "dark";
  target?: "top" | "bottom";
}

export interface AssistantChatRequest {
  message: string;
  page?: string;
  pageContext?: AssistantPageContext;
  preferredProvider?: "auto" | "openrouter" | "groq" | "gemini" | "mistral";
  history?: AssistantMessage[];
}

const ALLOWED_NAV_PATHS = [
  "/home",
  "/problems",
  "/simulation-arena",
  "/daily-challenge",
  "/company-bank",
  "/contests",
  "/assessments",
  "/sql-workspace",
  "/dbms",
  "/oop",
  "/system-design",
  "/engineering-lab",
  "/interview",
  "/collaboration",
  "/visualization",
  "/workspace",
  "/roadmap",
  "/skill-graph",
  "/recommendations",
  "/progress",
  "/passport",
  "/community",
  "/forums",
  "/study-groups",
  "/jobs",
  "/settings",
  "/profile",
];

function buildDeterministicFallbackReply(
  message: string,
  page?: string,
  pageContext?: AssistantPageContext,
): { reply: string; proposedActions: AssistantProposedAction[] } {
  const q = message.toLowerCase();
  const actions: AssistantProposedAction[] = [];

  if (q.includes("dark mode") || q.includes("dark theme")) {
    actions.push({
      id: "act-theme-dark",
      type: "set_theme",
      theme: "dark",
      label: "Switch website to Dark theme",
    });
  } else if (q.includes("light mode") || q.includes("light theme")) {
    actions.push({
      id: "act-theme-light",
      type: "set_theme",
      theme: "light",
      label: "Switch website to Light theme",
    });
  }

  for (const route of ALLOWED_NAV_PATHS) {
    const keyword = route.slice(1).replace(/-/g, " ");
    if (
      (q.includes("open ") || q.includes("go to ") || q.includes("show ") || q.includes("kholo") || q.includes("jao")) &&
      q.includes(keyword)
    ) {
      actions.push({
        id: `act-nav-${route.slice(1)}`,
        type: "navigate",
        path: route,
        label: `Open ${route}`,
      });
      break;
    }
  }

  if (actions.length > 0) {
    return {
      reply: "I can perform that action for you on the website. Please review and allow it below.",
      proposedActions: actions,
    };
  }

  if (q.includes("sql") || q.includes("join") || q.includes("query")) {
    return {
      reply:
        "In SQL Workspace, keep queries read-only (SELECT / WITH). Prefer filtering early in WHERE before GROUP BY, and check the Query Plan tab to verify index usage (SEARCH / USING INDEX) instead of full table scans.",
      proposedActions: [],
    };
  }

  if (q.includes("index") || q.includes("b-tree") || q.includes("btree") || q.includes("isolation") || q.includes("deadlock") || q.includes("dbms")) {
    return {
      reply:
        "In DBMS design: (1) B-Tree composite indexes follow the leftmost prefix rule, (2) Repeatable Read stops Non-Repeatable Reads while Serializable stops Phantom Reads, and (3) acquiring locks in canonical ID order eliminates deadlocks.",
      proposedActions: [],
    };
  }

  if (q.includes("system design") || q.includes("scale") || q.includes("cache") || q.includes("load balancer") || page?.includes("system-design")) {
    return {
      reply:
        "For scalable System Design: start with Client -> Load Balancer -> API Gateway -> stateless Services. Add a Redis Cache for read-heavy hot keys, a Message Queue (Kafka/SQS) for async jobs, and Monitoring for p95 latency and error rates.",
      proposedActions: [],
    };
  }

  if (q.includes("roadmap") || q.includes("interview") || q.includes("tier")) {
    return {
      reply:
        "Focus on building Core DSA mastery first (Arrays, Hash Tables, Two Pointers), then advance to Trees, Graphs, and Dynamic Programming. Use your Personalized Roadmap daily checklist and aim for 75%+ Interview Readiness.",
      proposedActions: [],
    };
  }

  const currentPath = pageContext?.path || page || "/home";
  const pageHeading = pageContext?.heading || pageContext?.title || currentPath;

  if (/^(hi|hello|hey|namaste|hlo)\b/.test(q.trim())) {
    return {
      reply: `Hi! You're on **${pageHeading}** (\`${currentPath}\`). Ask me anything about this page, DSA, SQL, System Design, or tell me to open any section (like Simulation Arena, Skill Graph, or Problems).`,
      proposedActions: [],
    };
  }

  if (
    q.includes("kya kya") ||
    q.includes("what can you do") ||
    q.includes("help") ||
    q.includes("capabilities") ||
    q.includes("features")
  ) {
    return {
      reply: [
        `I can help you across all of SkillDrillCode:`,
        `• **Explain any page** you're currently on (\`${currentPath}\`)`,
        `• **Solve doubts** in DSA, Simulation Arena, SQL/DBMS, OOP, and System Design`,
        `• **Navigate & control the site** (e.g. "Open Simulation Arena", "Search binary search", "Switch to dark mode") with your permission.`,
      ].join("\n"),
      proposedActions: [],
    };
  }

  if (
    q.includes("this page") ||
    q.includes("is page") ||
    q.includes("yaha kya") ||
    q.includes("explain what")
  ) {
    const excerpt = pageContext?.excerpt?.slice(0, 220);
    return {
      reply: excerpt
        ? `You're viewing **${pageHeading}** (\`${currentPath}\`). Summary from this page: ${excerpt}...`
        : `You're currently on **${pageHeading}** (\`${currentPath}\`). Tell me what you want to explore or open next!`,
      proposedActions: [],
    };
  }

  return {
    reply: `You're on **${pageHeading}** (\`${currentPath}\`). Ask me about DSA/SQL/System Design concepts, what's on this page, or say "Open <page>" (e.g. Problems, Simulation Arena, Skill Graph, Daily Challenge) to navigate.`,
    proposedActions: [],
  };
}

function parseAssistantOutput(rawOutput: string): {
  reply: string;
  proposedActions: AssistantProposedAction[];
} {
  const marker = "<<<ACTIONS>>>";
  const idx = rawOutput.indexOf(marker);
  if (idx === -1) {
    return { reply: rawOutput.trim(), proposedActions: [] };
  }

  const reply = rawOutput.slice(0, idx).trim();
  const jsonPart = rawOutput.slice(idx + marker.length).trim();
  const proposedActions: AssistantProposedAction[] = [];

  try {
    const parsed = JSON.parse(jsonPart) as unknown;
    if (Array.isArray(parsed)) {
      for (let i = 0; i < Math.min(parsed.length, 3); i += 1) {
        const item = parsed[i] as Record<string, unknown> | null;
        if (!item || typeof item !== "object") continue;
        const type = String(item.type ?? "");
        const label = String(item.label ?? "").trim().slice(0, 80);
        if (type === "navigate" && typeof item.path === "string" && item.path.startsWith("/")) {
          proposedActions.push({
            id: `act-${Date.now()}-${i}`,
            type: "navigate",
            path: item.path,
            label: label || `Navigate to ${item.path}`,
          });
        } else if (type === "search" && typeof item.query === "string" && item.query.trim()) {
          proposedActions.push({
            id: `act-${Date.now()}-${i}`,
            type: "search",
            query: item.query.trim().slice(0, 80),
            label: label || `Search "${item.query.trim()}"`,
          });
        } else if (type === "set_theme" && (item.theme === "light" || item.theme === "dark")) {
          proposedActions.push({
            id: `act-${Date.now()}-${i}`,
            type: "set_theme",
            theme: item.theme,
            label: label || `Switch to ${item.theme} theme`,
          });
        } else if (type === "scroll" && (item.target === "top" || item.target === "bottom")) {
          proposedActions.push({
            id: `act-${Date.now()}-${i}`,
            type: "scroll",
            target: item.target,
            label: label || `Scroll to ${item.target}`,
          });
        }
      }
    }
  } catch {
    // Ignore malformed action JSON and keep the natural-language reply.
  }

  return {
    reply: reply || "Please review the requested action below.",
    proposedActions,
  };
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

    const ctx = input.pageContext;
    const contextSummary = [
      `Current path: ${ctx?.path || input.page || "/"}`,
      ctx?.title ? `Page title: ${ctx.title}` : "",
      ctx?.heading ? `Main heading: ${ctx.heading}` : "",
      ctx?.theme ? `Current theme: ${ctx.theme}` : "",
      ctx?.excerpt ? `Visible page content:\n${ctx.excerpt.slice(0, 1600)}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const systemPrompt = [
      "You are the SkillDrillCode Website AI Assistant with full awareness of the user's current page and the entire SkillDrillCode platform.",
      "Reply in the same language/style as the user (English or Hinglish) clearly and concisely (under 180 words).",
      "Answer directly about what the current page does, what SkillDrillCode offers (DSA Problem Library, Simulation Arena, SQL & DBMS Labs, OOP, System Design, Engineering Lab, Daily Challenge, Skill Graph, Recommendations, Progress, Contests, Community), and coding/algorithm questions.",
      "If the user asks you to perform a website action (open a page, search problems, switch light/dark theme, or scroll), append <<<ACTIONS>>> followed by a JSON array of up to 2 actions.",
      `Allowed routes for navigate: ${ALLOWED_NAV_PATHS.join(", ")}.`,
      'Action schemas: {"type":"navigate","path":"/problems","label":"Open Problems"}, {"type":"search","query":"dp","label":"Search DP"}, {"type":"set_theme","theme":"dark","label":"Switch to dark mode"}, {"type":"scroll","target":"top","label":"Scroll to top"}.',
      "Only emit <<<ACTIONS>>> when the user asks to navigate, search, change theme, or scroll.",
    ].join(" ");

    const userPrompt = [
      contextSummary,
      recentHistory ? `Recent conversation:\n${recentHistory}` : "",
      `User question: ${message}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const preferred = input.preferredProvider;
    const allProviders = ["gemini", "groq", "openrouter", "mistral"] as const;
    const excludeProviders =
      preferred && preferred !== "auto"
        ? allProviders.filter((p) => p !== preferred)
        : undefined;

    if (this.aiClient?.getRuntimeMetadata?.().configured) {
      try {
        const completion =
          preferred && preferred !== "auto"
            ? await this.aiClient.completeForTask("default", systemPrompt, userPrompt, 768, {
                excludeProviders,
              })
            : await this.aiClient.completeForTask("default", systemPrompt, userPrompt, 768);

        if (completion.output?.trim()) {
          const parsed = parseAssistantOutput(completion.output);
          return {
            reply: parsed.reply,
            proposedActions: parsed.proposedActions,
            provider: `${completion.provider}:${completion.model}`,
          };
        }
      } catch {
        // If preferred provider failed, auto-switch across all configured providers!
        if (preferred && preferred !== "auto") {
          try {
            const fallbackCompletion = await this.aiClient.complete(
              systemPrompt,
              userPrompt,
              512,
            );
            if (fallbackCompletion.output?.trim()) {
              const parsed = parseAssistantOutput(fallbackCompletion.output);
              return {
                reply: parsed.reply,
                proposedActions: parsed.proposedActions,
                provider: `${fallbackCompletion.provider}:${fallbackCompletion.model}`,
                autoSwitched: true,
              };
            }
          } catch {
            // Fall back to deterministic helper below
          }
        }
      }
    }

    const fallback = buildDeterministicFallbackReply(
      message,
      input.page,
      input.pageContext,
    );
    return {
      reply: fallback.reply,
      proposedActions: fallback.proposedActions,
      provider: "skilldrill-assistant-smart",
    };
  }
}
