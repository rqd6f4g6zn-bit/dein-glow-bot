import { Env, ChatMessage, AssistantSettings, CustomerContext } from "./types";

const MODEL_ID = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const BASE_SYSTEM_PROMPT =
  "Du bist URBAN.AI, ein Premium-Business-Assistant für Support, Vertrieb und Telefon.";

type MemoryEntry = { channel: string; summary: string; at: string; tenant?: string };
const memoryFallback = new Map<string, MemoryEntry[]>();

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/" || !url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      return handleChatRequest(request, env);
    }
    if (url.pathname === "/api/memory" && request.method === "POST") {
      return saveMemory(request, env);
    }
    if (url.pathname === "/api/memory" && request.method === "DELETE") {
      return deleteMemory(request, env);
    }
    if (url.pathname === "/api/tts/preview" && request.method === "POST") {
      return ttsPreview(request);
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

async function handleChatRequest(request: Request, env: Env): Promise<Response> {
  try {
    const { messages = [], settings, customerContext } = (await request.json()) as {
      messages: ChatMessage[];
      settings?: AssistantSettings;
      customerContext?: CustomerContext;
    };

    const memory = await loadCustomerMemory(settings, customerContext?.customerId, env);
    const enrichedMessages = [...messages];
    if (!enrichedMessages.some((m) => m.role === "system")) {
      enrichedMessages.unshift({
        role: "system",
        content: buildSystemPrompt(settings, memory, customerContext),
      });
    }

    if (usesLocalProvider(env)) return runLocalModel(enrichedMessages, env);
    if (!env.AI) return jsonError("AI binding missing: use local mode or configure AI binding.", 500);

    return env.AI.run(
      MODEL_ID,
      { messages: enrichedMessages, max_tokens: 1024 },
      { returnRawResponse: true },
    );
  } catch (error) {
    console.error(error);
    return jsonError("Failed to process request", 500);
  }
}

async function saveMemory(request: Request, env: Env): Promise<Response> {
  try {
    const { customerId, channel = "unknown", summary, settings } = (await request.json()) as {
      customerId?: string;
      channel?: string;
      summary?: string;
      settings?: AssistantSettings;
    };

    if (!customerId || !summary) return jsonError("customerId and summary are required", 400);
    if (!settings?.addOns?.memory) return jsonError("Memory add-on is not active", 403);
    if (!settings?.consentGiven) return jsonError("DSGVO consent required before storing memory", 403);

    const entry: MemoryEntry = {
      channel,
      summary,
      at: new Date().toISOString(),
      tenant: settings?.tenantName,
    };
    const key = memoryKey(settings, customerId);

    const retentionDays = clampInt(settings?.retentionDays ?? 30, 1, 365);

    if (env.MEMORY_STORE) {
      const existing = await env.MEMORY_STORE.get(key, "json");
      const list = Array.isArray(existing) ? existing : [];
      list.push(entry);
      await env.MEMORY_STORE.put(key, JSON.stringify(filterByRetention(list.slice(-100), retentionDays)));
    } else {
      const list = memoryFallback.get(key) ?? [];
      list.push(entry);
      memoryFallback.set(key, filterByRetention(list.slice(-100), retentionDays));
    }

    return json({ ok: true });
  } catch (error) {
    console.error(error);
    return jsonError("Failed to save memory", 500);
  }
}

async function deleteMemory(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const customerId = url.searchParams.get("customerId") || undefined;
  const tenantId = url.searchParams.get("tenantId") || "default";
  if (!customerId) return jsonError("customerId is required", 400);

  const key = `memory:${tenantId}:${customerId}`;
  if (env.MEMORY_STORE) await env.MEMORY_STORE.delete(key);
  memoryFallback.delete(key);
  return json({ ok: true, deleted: key });
}

async function loadCustomerMemory(
  settings: AssistantSettings | undefined,
  customerId: string | undefined,
  env: Env,
): Promise<string> {
  if (!customerId || !settings?.addOns?.memory) return "Keine Kundenerinnerung vorhanden.";

  const key = memoryKey(settings, customerId);
  const raw = env.MEMORY_STORE ? await env.MEMORY_STORE.get(key, "json") : memoryFallback.get(key);
  const entries = Array.isArray(raw) ? raw : [];
  if (!entries.length) return "Keine Kundenerinnerung vorhanden.";

  return entries
    .slice(-8)
    .map((e) => `[${e.at}] Kanal=${e.channel}: ${e.summary}`)
    .join("\n");
}

function memoryKey(settings: AssistantSettings | undefined, customerId: string): string {
  const tenantId = settings?.tenantId?.trim() || "default";
  return `memory:${tenantId}:${customerId}`;
}

function deriveAssistantName(settings?: AssistantSettings): string {
  if (settings?.voiceGender === "female") return "Ilaria";
  if (settings?.voiceGender === "male") return "Gulio";
  return settings?.assistantName || "Gulio";
}

function buildSystemPrompt(
  settings?: AssistantSettings,
  memory = "Keine Kundenerinnerung vorhanden.",
  context?: CustomerContext,
): string {
  const assistantName = deriveAssistantName(settings);
  const addOns = settings?.addOns || {};

  const lines = [
    BASE_SYSTEM_PROMPT,
    `Tenant-ID: ${settings?.tenantId || "default"}`,
    `Betreutes Unternehmen: ${settings?.tenantName || "Nicht angegeben"}`,
    `Unternehmensbeschreibung: ${settings?.companyDescription || "Nicht angegeben"}`,
    `Branche: ${settings?.tenantIndustry || "Nicht angegeben"}`,
    `Sprache: ${settings?.tenantLanguage || "de"}`,
    `Öffnungszeiten: ${settings?.businessHours || "Nicht angegeben"}`,
    `Aktiver Kanal: ${context?.channel || settings?.activeChannel || "webchat"}`,
    `Kunden-ID: ${context?.customerId || settings?.customerId || "unbekannt"}`,
    `KI-Name: ${assistantName} (male=Gulio / female=Ilaria)`,
    `TTS: Provider=${settings?.ttsProvider || "none"}, VoiceID=${settings?.voiceId || "-"}, Stil=${settings?.voiceStyle || "warm"}, Tempo=${settings?.voiceSpeed || "normal"}`,
    `Telefonbegrüßung: ${settings?.welcomeLine || `Hallo, hier ist ${assistantName}. Wie kann ich helfen?`}`,
    `Add-ons aktiv: ${JSON.stringify(addOns)}`,
    `DSGVO aktiv: ${addOns.dsgvo ? "ja" : "nein"}, Einwilligung: ${settings?.consentGiven ? "ja" : "nein"}, Retention-Tage: ${settings?.retentionDays ?? 30}`,
    `DSGVO-Regeln: ${settings?.dsgvoRules || "Keine sensiblen Daten ohne Rechtsgrundlage verarbeiten. Datenminimierung anwenden."}`,
    `Wissensbasis: ${settings?.knowledgeBase || "Keine Zusatzdaten"}`,
    `Zusätzliche Regeln: ${settings?.customInstructions || "Keine"}`,
    "Kundenerinnerung kanalübergreifend (Chat/Telefon/etc):",
    memory,
    "Wenn ein Add-on nicht aktiv ist, sage klar, dass dieses Modul optional zubuchbar ist.",
  ];

  return lines.join("\n");
}

async function ttsPreview(request: Request): Promise<Response> {
  const { settings } = (await request.json()) as { settings?: AssistantSettings };
  const assistantName = deriveAssistantName(settings);

  return json({
    ok: true,
    provider: settings?.ttsProvider || "none",
    voiceId: settings?.voiceId || "",
    previewText: settings?.welcomeLine || `Hallo, hier ist ${assistantName} von URBAN.AI. Wie kann ich helfen?`,
    note: "TTS Preview Endpoint ist vorbereitet. Hier die echte Provider-Integration (ElevenLabs/Azure/Google) anschließen.",
  });
}

function usesLocalProvider(env: Env): boolean {
  return !env.AI_PROVIDER || env.AI_PROVIDER === "local";
}

async function runLocalModel(messages: ChatMessage[], env: Env): Promise<Response> {
  if (!env.LOCAL_LLM_URL || !env.LOCAL_LLM_MODEL) {
    return jsonError("LOCAL_LLM_URL and LOCAL_LLM_MODEL are required for local mode", 500);
  }

  const response = await fetch(new URL("/v1/chat/completions", env.LOCAL_LLM_URL), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(env.LOCAL_LLM_API_KEY ? { Authorization: `Bearer ${env.LOCAL_LLM_API_KEY}` } : {}),
    },
    body: JSON.stringify({ model: env.LOCAL_LLM_MODEL, messages, stream: false }),
  });

  if (!response.ok) {
    const details = await response.text();
    return new Response(JSON.stringify({ error: "Local model request failed", details }), {
      status: 502,
      headers: { "content-type": "application/json" },
    });
  }

  const completion = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = completion.choices?.[0]?.message?.content?.trim() ?? "";

  return new Response(`${JSON.stringify({ response: content })}\n`, {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function filterByRetention(entries: MemoryEntry[], retentionDays: number): MemoryEntry[] {
  const cutoff = Date.now() - retentionDays * 86400000;
  return entries.filter((e) => new Date(e.at).getTime() >= cutoff);
}

function clampInt(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function jsonError(error: string, status: number): Response {
  return json({ error }, status);
}
