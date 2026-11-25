# Deploying Accel Biz to Azure

Everything lives in one resource group, `rg-accelbiz` (Central India), on the smallest tiers.
The database password is in `deploy/.secrets.env` (git-ignored, never share it).

| Piece | Azure service |
|---|---|
| Customer app + console | Static Web Apps (Free) |
| API (FastAPI container) | Container Apps (scales to zero, one copy for now) |
| Database | PostgreSQL Flexible Server (Burstable B1ms) |
| KYC photos | Blob Storage: private, HTTPS only, encrypted, auto-delete after 90 days |
| API image | Container Registry (Basic) |
| Logs | Log Analytics (capped at 0.2 GB a day) |

## Update after a change
- Backend: build and push a new image tag, then redeploy `main.bicep` with `deployApp=true imageTag=<new tag>`.
- Web app / console: `python deploy/build_web.py`, then deploy `deploy/dist/web` with the Static Web Apps CLI.

## After the finale
`az group delete -n rg-accelbiz` removes everything in one step. The subscription is a free trial with the
spending limit on: never click "Upgrade" in the portal.
