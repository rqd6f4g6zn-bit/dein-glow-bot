# URBAN.AI Studio

URBAN.AI ist eine vermietbare KI-Plattform mit Add-on-Prinzip, Voice-Setup und kanalübergreifender Erinnerung.

## Neu umgesetzt

- **Add-on Gating im Backend** (Features nicht automatisch verfügbar)
- **DSGVO Controls**: Einwilligung (`consentGiven`), Speicherfrist (`retentionDays`), Memory-Delete Endpoint
- **Tenant-isolierte Memory Keys**: `memory:{tenantId}:{customerId}`
- **Cross-Channel Erinnerung**: Chat + Telefon + andere Kanäle über gemeinsame Kunden-ID
- **Voice/TTS Setup** mit Vorschau-Endpoint (`/api/tts/preview`)
- **Stimmenname fest**: männlich = Gulio, weiblich = Ilaria

## APIs

- `POST /api/chat` → `messages`, `settings`, `customerContext`
- `POST /api/memory` → speichert Erinnerung (nur bei aktivem Memory-Add-on + Consent)
- `DELETE /api/memory?tenantId=...&customerId=...` → löscht Erinnerungen DSGVO-konform
- `POST /api/tts/preview` → prüft TTS-Konfig und gibt Preview-Metadaten zurück

## Production Hinweis

Für persistente Erinnerung in Produktion `MEMORY_STORE` (KV) binden. Ohne KV wird In-Memory-Fallback genutzt.

## Start

```bash
npm install
npm run dev
```
