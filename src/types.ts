export interface Env {
  AI?: Ai;
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  AI_PROVIDER?: "workers" | "local";
  LOCAL_LLM_URL?: string;
  LOCAL_LLM_MODEL?: string;
  LOCAL_LLM_API_KEY?: string;
  MEMORY_STORE?: KVNamespace;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AssistantSettings {
  tenantId?: string;
  tenantName?: string;
  companyDescription?: string;
  tenantIndustry?: string;
  tenantLanguage?: "de" | "en";
  businessHours?: string;
  addOns?: {
    phone?: boolean;
    whatsapp?: boolean;
    instagram?: boolean;
    email?: boolean;
    memory?: boolean;
    dsgvo?: boolean;
  };
  voiceGender?: "male" | "female";
  assistantName?: string;
  ttsProvider?: "none" | "elevenlabs" | "azure" | "google";
  voiceId?: string;
  voiceStyle?: string;
  voiceSpeed?: string;
  welcomeLine?: string;
  customerId?: string;
  activeChannel?: "webchat" | "phone" | "whatsapp" | "email";
  dsgvoRules?: string;
  consentGiven?: boolean;
  retentionDays?: number;
  knowledgeBase?: string;
  customInstructions?: string;
}

export interface CustomerContext {
  customerId?: string;
  channel?: string;
}
