const STORAGE_KEY = "urban-ai-settings-v5";
const VOICE_NAMES = { male: "Gulio", female: "Ilaria" };

const $ = (id) => document.getElementById(id);
const chatMessages = $("chat-messages");
const userInput = $("user-input");
const sendButton = $("send-button");
const typingIndicator = $("typing-indicator");
const settingsStatus = $("settings-status");

const fields = {
  tenantId: $("tenant-id"),
  tenantName: $("tenant-name"),
  companyDescription: $("company-description"),
  tenantIndustry: $("tenant-industry"),
  tenantLanguage: $("tenant-language"),
  businessHours: $("business-hours"),
  addonPhone: $("addon-phone"),
  addonWhatsapp: $("addon-whatsapp"),
  addonInstagram: $("addon-instagram"),
  addonEmail: $("addon-email"),
  addonMemory: $("addon-memory"),
  addonDsgvo: $("addon-dsgvo"),
  voiceGender: $("voice-gender"),
  assistantName: $("assistant-name"),
  ttsProvider: $("tts-provider"),
  voiceId: $("voice-id"),
  voiceStyle: $("voice-style"),
  voiceSpeed: $("voice-speed"),
  welcomeLine: $("welcome-line"),
  customerId: $("customer-id"),
  activeChannel: $("active-channel"),
  memorySummary: $("memory-summary"),
  consentGiven: $("consent-given"),
  retentionDays: $("retention-days"),
  dsgvoRules: $("dsgvo-rules"),
  knowledgeBase: $("knowledge-base"),
  customInstructions: $("custom-instructions"),
};

let chatHistory = [{ role: "assistant", content: "Hi! Ich bin Gulio von URBAN.AI 👋" }];
let isProcessing = false;

function defaults() {
  return {
    tenantId: "urbanai-demo",
    tenantName: "USC Urbanbooks",
    companyDescription: "",
    tenantIndustry: "",
    tenantLanguage: "de",
    businessHours: "",
    addOns: { phone: true, whatsapp: false, instagram: false, email: false, memory: true, dsgvo: true },
    voiceGender: "male",
    assistantName: VOICE_NAMES.male,
    ttsProvider: "none",
    voiceId: "",
    voiceStyle: "warm",
    voiceSpeed: "normal",
    welcomeLine: "Hallo, hier ist Gulio von URBAN.AI. Wie kann ich helfen?",
    customerId: "kunde-demo-001",
    activeChannel: "webchat",
    consentGiven: true,
    retentionDays: 30,
    dsgvoRules: "",
    knowledgeBase: "",
    customInstructions: "",
  };
}

function applyVoiceIdentity() {
  const name = VOICE_NAMES[fields.voiceGender.value] || VOICE_NAMES.male;
  fields.assistantName.value = name;
  fields.welcomeLine.value = `Hallo, hier ist ${name} von URBAN.AI. Wie kann ich helfen?`;
}

function read() {
  return {
    tenantId: fields.tenantId.value.trim(),
    tenantName: fields.tenantName.value.trim(),
    companyDescription: fields.companyDescription.value.trim(),
    tenantIndustry: fields.tenantIndustry.value.trim(),
    tenantLanguage: fields.tenantLanguage.value,
    businessHours: fields.businessHours.value.trim(),
    addOns: {
      phone: fields.addonPhone.checked,
      whatsapp: fields.addonWhatsapp.checked,
      instagram: fields.addonInstagram.checked,
      email: fields.addonEmail.checked,
      memory: fields.addonMemory.checked,
      dsgvo: fields.addonDsgvo.checked,
    },
    voiceGender: fields.voiceGender.value,
    assistantName: fields.assistantName.value.trim(),
    ttsProvider: fields.ttsProvider.value,
    voiceId: fields.voiceId.value.trim(),
    voiceStyle: fields.voiceStyle.value,
    voiceSpeed: fields.voiceSpeed.value,
    welcomeLine: fields.welcomeLine.value.trim(),
    customerId: fields.customerId.value.trim(),
    activeChannel: fields.activeChannel.value,
    consentGiven: fields.consentGiven.checked,
    retentionDays: Number(fields.retentionDays.value || 30),
    dsgvoRules: fields.dsgvoRules.value.trim(),
    knowledgeBase: fields.knowledgeBase.value.trim(),
    customInstructions: fields.customInstructions.value.trim(),
  };
}

function write(s) {
  fields.tenantId.value = s.tenantId;
  fields.tenantName.value = s.tenantName;
  fields.companyDescription.value = s.companyDescription;
  fields.tenantIndustry.value = s.tenantIndustry;
  fields.tenantLanguage.value = s.tenantLanguage;
  fields.businessHours.value = s.businessHours;
  fields.addonPhone.checked = s.addOns.phone;
  fields.addonWhatsapp.checked = s.addOns.whatsapp;
  fields.addonInstagram.checked = s.addOns.instagram;
  fields.addonEmail.checked = s.addOns.email;
  fields.addonMemory.checked = s.addOns.memory;
  fields.addonDsgvo.checked = s.addOns.dsgvo;
  fields.voiceGender.value = s.voiceGender;
  fields.assistantName.value = s.assistantName;
  fields.ttsProvider.value = s.ttsProvider;
  fields.voiceId.value = s.voiceId;
  fields.voiceStyle.value = s.voiceStyle;
  fields.voiceSpeed.value = s.voiceSpeed;
  fields.welcomeLine.value = s.welcomeLine;
  fields.customerId.value = s.customerId;
  fields.activeChannel.value = s.activeChannel;
  fields.consentGiven.checked = s.consentGiven;
  fields.retentionDays.value = s.retentionDays;
  fields.dsgvoRules.value = s.dsgvoRules;
  fields.knowledgeBase.value = s.knowledgeBase;
  fields.customInstructions.value = s.customInstructions;
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaults(), ...JSON.parse(raw) } : defaults();
  } catch {
    return defaults();
  }
}

function notify(text) {
  settingsStatus.textContent = text;
  setTimeout(() => (settingsStatus.textContent = ""), 1800);
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(read()));
  notify("✅ Einstellungen gespeichert");
}

async function saveMemory() {
  const settings = read();
  const summary = fields.memorySummary.value.trim();
  if (!settings.customerId || !summary) return;

  const res = await fetch("/api/memory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customerId: settings.customerId,
      channel: settings.activeChannel,
      summary,
      settings,
    }),
  });

  notify(res.ok ? "✅ Erinnerungsnotiz gespeichert" : "⚠️ Erinnerung konnte nicht gespeichert werden");
}

async function deleteMemory() {
  const settings = read();
  if (!settings.customerId) return;
  const qp = new URLSearchParams({ customerId: settings.customerId, tenantId: settings.tenantId || "default" });
  const res = await fetch(`/api/memory?${qp.toString()}`, { method: "DELETE" });
  notify(res.ok ? "✅ Erinnerung gelöscht" : "⚠️ Löschen fehlgeschlagen");
}

async function ttsPreview() {
  const res = await fetch("/api/tts/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ settings: read() }),
  });
  const data = await res.json();
  notify(res.ok ? `🔊 TTS bereit: ${data.provider}` : "⚠️ TTS Vorschau fehlgeschlagen");
}

function init() {
  write(load());
  fields.voiceGender.addEventListener("change", applyVoiceIdentity);
  $("save-settings").addEventListener("click", saveSettings);
  $("reset-settings").addEventListener("click", () => {
    const d = defaults();
    write(d);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
    notify("✅ Auf Standard zurückgesetzt");
  });
  $("save-memory").addEventListener("click", saveMemory);
  $("delete-memory").addEventListener("click", deleteMemory);
  $("tts-preview").addEventListener("click", ttsPreview);
}

userInput.addEventListener("input", function () {
  this.style.height = "auto";
  this.style.height = `${this.scrollHeight}px`;
});
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
sendButton.addEventListener("click", sendMessage);

async function sendMessage() {
  const message = userInput.value.trim();
  if (!message || isProcessing) return;
  isProcessing = true;
  userInput.disabled = true;
  sendButton.disabled = true;

  addMessageToChat("user", message);
  userInput.value = "";
  userInput.style.height = "auto";
  typingIndicator.classList.add("visible");
  chatHistory.push({ role: "user", content: message });

  try {
    const assistantMessageEl = document.createElement("div");
    assistantMessageEl.className = "message assistant-message";
    assistantMessageEl.innerHTML = "<p></p>";
    chatMessages.appendChild(assistantMessageEl);

    const settings = read();
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: chatHistory,
        settings,
        customerContext: { customerId: settings.customerId, channel: settings.activeChannel },
      }),
    });
    if (!response.ok) throw new Error("failed");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let responseText = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of decoder.decode(value, { stream: true }).split("\n")) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed.response) {
            responseText += parsed.response;
            assistantMessageEl.querySelector("p").textContent = responseText;
            chatMessages.scrollTop = chatMessages.scrollHeight;
          }
        } catch {
          // partial JSON chunks
        }
      }
    }
    chatHistory.push({ role: "assistant", content: responseText });
  } catch (error) {
    console.error(error);
    addMessageToChat("assistant", "Fehler bei der Anfrage.");
  } finally {
    typingIndicator.classList.remove("visible");
    isProcessing = false;
    userInput.disabled = false;
    sendButton.disabled = false;
    userInput.focus();
  }
}

function addMessageToChat(role, content) {
  const messageEl = document.createElement("div");
  messageEl.className = `message ${role}-message`;
  messageEl.innerHTML = `<p>${content}</p>`;
  chatMessages.appendChild(messageEl);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

init();
