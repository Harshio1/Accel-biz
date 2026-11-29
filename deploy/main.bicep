// Accel Biz on Azure: everything in one resource group, smallest tiers.
// Deploy (twice: first without the app, then with it once the image is pushed):
//   az deployment group create -g rg-accelbiz -f deploy/main.bicep -p dbPassword=... deployApp=true imageTag=v1
// Delete everything after the demo:  az group delete -n rg-accelbiz

@description('Short name used in every resource name')
param appName string = 'accelbiz'
@secure()
@description('Gemini API key for the advisor (server only). Empty = advisor uses the offline reader.')
param geminiKey string = ''
param location string = resourceGroup().location
@description('Static Web Apps runs in a few regions only; content is served worldwide')
param swaLocation string = 'eastasia'
@secure()
param dbPassword string
param deployApp bool = false
param imageTag string = 'v1'
@description('Days after which KYC photos are deleted automatically (DPDP storage limitation)')
param kycRetentionDays int = 90
@description('Region and zone for PostgreSQL (some sizes are full in some zones)')
param pgLocation string = location
param pgZone string = ''
param pgName string = '${appName}-db-${uniqueString(resourceGroup().id)}'

var sfx = uniqueString(resourceGroup().id)
var tags = { project: 'accel-biz', purpose: 'airtel-sync-demo' }

// ---------- logs (capped so they can never cost much) ----------
resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${appName}-logs-${sfx}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
    workspaceCapping: { dailyQuotaGb: json('0.2') }
  }
}

// ---------- container registry (holds the API image) ----------
resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: '${appName}acr${sfx}'
  location: location
  tags: tags
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: true }
}

// ---------- PostgreSQL (orders, consent register, journey log) ----------
resource pg 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: pgName
  location: pgLocation
  tags: tags
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    availabilityZone: empty(pgZone) ? null : pgZone
    version: '16'
    administratorLogin: 'acceladmin'
    administratorLoginPassword: dbPassword
    storage: { storageSizeGB: 32 }
    backup: { backupRetentionDays: 7, geoRedundantBackup: 'Disabled' }
    highAvailability: { mode: 'Disabled' }
  }
}

resource pgDb 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: pg
  name: 'accel'
  properties: { charset: 'UTF8', collation: 'en_US.utf8' }
}

resource pgAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2024-08-01' = {
  parent: pg
  name: 'AllowAzureServices'
  properties: { startIpAddress: '0.0.0.0', endIpAddress: '0.0.0.0' }
}

// ---------- web app + console (Static Web Apps, free plan) ----------
resource swa 'Microsoft.Web/staticSites@2023-12-01' = {
  name: '${appName}-web-${sfx}'
  location: swaLocation
  tags: tags
  sku: { name: 'Free', tier: 'Free' }
  properties: {}
}

// ---------- KYC document storage: private, HTTPS only, auto-delete ----------
resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: '${appName}st${sfx}'
  location: location
  tags: tags
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    encryption: { services: { blob: { enabled: true } }, keySource: 'Microsoft.Storage' }
  }
}

resource blobSvc 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: st
  name: 'default'
  properties: {
    cors: {
      corsRules: [
        {
          allowedOrigins: [ 'https://${swa.properties.defaultHostname}', 'http://localhost:8080', 'https://localhost' ]
          allowedMethods: [ 'PUT', 'OPTIONS' ]
          allowedHeaders: [ '*' ]
          exposedHeaders: [ '*' ]
          maxAgeInSeconds: 600
        }
      ]
    }
  }
}

resource kycContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobSvc
  name: 'kyc-documents'
  properties: { publicAccess: 'None' }
}

resource retention 'Microsoft.Storage/storageAccounts/managementPolicies@2023-05-01' = {
  parent: st
  name: 'default'
  properties: {
    policy: {
      rules: [
        {
          name: 'delete-kyc-photos'
          enabled: true
          type: 'Lifecycle'
          definition: {
            filters: { blobTypes: [ 'blockBlob' ], prefixMatch: [ 'kyc-documents/' ] }
            actions: { baseBlob: { delete: { daysAfterModificationGreaterThan: kycRetentionDays } } }
          }
        }
      ]
    }
  }
}

// ---------- API on Container Apps ----------
resource cae 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${appName}-env-${sfx}'
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

var webOrigin = 'https://${swa.properties.defaultHostname}'

// ---------- Live updates, event queue and secrets ----------
// Web PubSub holds the consoles' live connections, so the API can run several copies.
resource wps 'Microsoft.SignalRService/webPubSub@2024-03-01' = {
  name: 'wps-${appName}-${take(sfx, 6)}'
  location: location
  tags: tags
  sku: { name: 'Free_F1', capacity: 1 }
}

// Service Bus queue between the API and the live broadcast: bursts wait, failures are retried,
// then parked in the dead-letter queue.
resource sb 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {
  name: 'sb-${appName}-${take(sfx, 6)}'
  location: location
  tags: tags
  sku: { name: 'Basic', tier: 'Basic' }
}
resource sbQueue 'Microsoft.ServiceBus/namespaces/queues@2022-10-01-preview' = {
  parent: sb
  name: 'journey-events'
  properties: { maxDeliveryCount: 5, defaultMessageTimeToLive: 'PT1H', deadLetteringOnMessageExpiration: true }
}
resource sbApiRule 'Microsoft.ServiceBus/namespaces/queues/authorizationRules@2022-10-01-preview' = {
  parent: sbQueue
  name: 'api'
  properties: { rights: [ 'Send', 'Listen' ] }   // this queue only, no manage rights
}

// Backup document reader (free tier): used only when the phone cannot read a sharp document.
resource di 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: 'di-${appName}-${take(sfx, 6)}'
  location: location
  tags: tags
  kind: 'FormRecognizer'
  sku: { name: 'F0' }
  properties: { customSubDomainName: 'di-${appName}-${take(sfx, 6)}', publicNetworkAccess: 'Enabled' }
}

// Key Vault holds every secret the API uses. The API reads them with its own identity.
resource apiId 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${appName}-api-id'
  location: location
  tags: tags
}
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-${appName}-${take(sfx, 6)}'
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: false
    softDeleteRetentionInDays: 7
    accessPolicies: [
      { tenantId: subscription().tenantId, objectId: apiId.properties.principalId, permissions: { secrets: [ 'get', 'list' ] } }
    ]
  }
}
var kvSecrets = {
  'acr-pass': acr.listCredentials().passwords[0].value
  'db-url': 'postgresql+asyncpg://acceladmin:${dbPassword}@${pg.properties.fullyQualifiedDomainName}:5432/accel?ssl=require'
  'gemini-key': empty(geminiKey) ? 'unset' : geminiKey
  'blob-conn': 'DefaultEndpointsProtocol=https;AccountName=${st.name};AccountKey=${st.listKeys().keys[0].value};EndpointSuffix=${environment().suffixes.storage}'
  'servicebus-conn': sbApiRule.listKeys().primaryConnectionString
  'webpubsub-conn': wps.listKeys().primaryConnectionString
  'docintel-key': di.listKeys().key1
}
var kvNames = [ 'acr-pass', 'db-url', 'gemini-key', 'blob-conn', 'servicebus-conn', 'webpubsub-conn', 'docintel-key' ]
resource kvSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = [for n in kvNames: {
  parent: kv
  name: n
  properties: { value: kvSecrets[n] }
}]
var kvRef = [for n in kvNames: { name: n, keyVaultUrl: 'https://${kv.name}${environment().suffixes.keyvaultDns}/secrets/${n}', identity: apiId.id }]

resource api 'Microsoft.App/containerApps@2024-03-01' = if (deployApp) {
  name: '${appName}-api'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${apiId.id}': {} } }
  properties: {
    managedEnvironmentId: cae.id
    configuration: {
      ingress: { external: true, targetPort: 8000, transport: 'auto', allowInsecure: false }
      registries: [
        { server: acr.properties.loginServer, username: acr.listCredentials().username, passwordSecretRef: 'acr-pass' }
      ]
      secrets: kvRef   // every secret is a Key Vault reference, never a value
    }
    template: {
      containers: [
        {
          name: 'api'
          image: '${acr.properties.loginServer}/accel-api:${imageTag}'
          resources: { cpu: json('0.25'), memory: '0.5Gi' }
          env: [
            { name: 'DATABASE_URL', secretRef: 'db-url' }
            { name: 'BLOB_CONNECTION_STRING', secretRef: 'blob-conn' }
            { name: 'CORS_ORIGINS', value: '${webOrigin},http://localhost:8080,http://127.0.0.1:8080,https://localhost,capacitor://localhost' }
            { name: 'ALLOW_DEMO_RESET', value: 'true' }
            { name: 'AI_PROVIDER', value: empty(geminiKey) ? 'none' : 'gemini' }
            { name: 'GEMINI_API_KEY', secretRef: 'gemini-key' }
            { name: 'GEMINI_MODEL', value: 'gemini-3.5-flash-lite' }
            { name: 'GEMINI_FALLBACK_MODELS', value: 'gemini-flash-lite-latest,gemini-3.1-flash-lite' }
            { name: 'WEBPUBSUB_CONNECTION_STRING', secretRef: 'webpubsub-conn' }
            { name: 'SERVICEBUS_CONNECTION_STRING', secretRef: 'servicebus-conn' }
            { name: 'DOCINTEL_ENDPOINT', value: di.properties.endpoint }
            { name: 'DOCINTEL_KEY', secretRef: 'docintel-key' }
          ]
          probes: [
            { type: 'Liveness', httpGet: { path: '/api/health', port: 8000 }, periodSeconds: 30 }
          ]
        }
      ]
      // Live connections are in Web PubSub and events go through Service Bus, so it can run several copies.
      // One copy always awake, so the first owner never waits for a cold start (the AI advisor would time out).
      scale: { minReplicas: 1, maxReplicas: 3 }
    }
  }
  dependsOn: [ pgDb, pgAzure, kycContainer, kvSecret ]
}

output acrName string = acr.name
output acrServer string = acr.properties.loginServer
output webName string = swa.name
output webUrl string = webOrigin
output apiUrl string = deployApp ? 'https://${api!.properties.configuration.ingress.fqdn}' : ''
