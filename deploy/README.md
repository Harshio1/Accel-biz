# Deploying Accel Biz to Azure

Everything lives in one resource group, `rg-accelbiz` (Central India), on the smallest tiers.
The database password is in `deploy/.secrets.env` (git-ignored, never share it).

| Piece | Azure service |
|---|---|
| Customer app + console | Static Web Apps (Free) |
| API (FastAPI container) | Container Apps (scales to zero, up to 3 copies) |
| Live updates to the console | Web PubSub (Free): holds the consoles' connections, so any API copy can reach them |
| Event queue | Service Bus (Basic), queue `journey-events`: API → queue → worker → Web PubSub; retries, then dead-letter |
| Backup document reader | AI Document Intelligence (Free F0): reads a photo only when the phone could not, after consent; nothing stored |
| Secrets | Key Vault: database URL, storage, Gemini key, registry, Service Bus and Web PubSub keys, read by the API with its own identity |
| Database | PostgreSQL Flexible Server (Burstable B1ms) |
| KYC photos | Blob Storage: private, HTTPS only, encrypted, auto-delete after 90 days |
| API image | Container Registry (Basic) |
| Logs | Log Analytics (capped at 0.2 GB a day) |

## Update after a change
- Backend: build and push a new image tag, then redeploy `main.bicep` with `deployApp=true imageTag=<new tag>`.
- Secrets: change them in Key Vault (`kv-accelbiz-quzp54`), then restart the API revision. The Container App holds only Key Vault references.
- Without `WEBPUBSUB_CONNECTION_STRING` and `SERVICEBUS_CONNECTION_STRING` (as on a laptop) the API uses its own live stream and broadcasts directly. Never point a laptop at the live queue: it would take events meant for Azure.
- Web app / console: `python deploy/build_web.py`, then deploy `deploy/dist/web` with the Static Web Apps CLI.

## After the finale
`az group delete -n rg-accelbiz` removes everything in one step. The subscription is a free trial with the
spending limit on: never click "Upgrade" in the portal.
