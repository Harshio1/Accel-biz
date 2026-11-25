// Accel Biz on Azure: everything in one resource group, smallest tiers.
// Deploy (twice: first without the app, then with it once the image is pushed):
//   az deployment group create -g rg-accelbiz -f deploy/main.bicep -p dbPassword=... deployApp=true imageTag=v1
// Delete everything after the demo:  az group delete -n rg-accelbiz

@description('Short name used in every resource name')
param appName string = 'accelbiz'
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

resource api 'Microsoft.App/containerApps@2024-03-01' = if (deployApp) {
  name: '${appName}-api'
  location: location
  tags: tags
  properties: {
    managedEnvironmentId: cae.id
    configuration: {
      ingress: { external: true, targetPort: 8000, transport: 'auto', allowInsecure: false }
      registries: [
        { server: acr.properties.loginServer, username: acr.listCredentials().username, passwordSecretRef: 'acr-pass' }
      ]
      secrets: [
        { name: 'acr-pass', value: acr.listCredentials().passwords[0].value }
        { name: 'db-url', value: 'postgresql+asyncpg://acceladmin:${dbPassword}@${pg.properties.fullyQualifiedDomainName}:5432/accel?ssl=require' }
        { name: 'blob-conn', value: 'DefaultEndpointsProtocol=https;AccountName=${st.name};AccountKey=${st.listKeys().keys[0].value};EndpointSuffix=${environment().suffixes.storage}' }
      ]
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
            { name: 'AI_PROVIDER', value: 'none' }
          ]
          probes: [
            { type: 'Liveness', httpGet: { path: '/api/health', port: 8000 }, periodSeconds: 30 }
          ]
        }
      ]
      // One copy for now: live updates are held in memory. Azure Web PubSub lifts this limit.
      scale: { minReplicas: 0, maxReplicas: 1 }
    }
  }
  dependsOn: [ pgDb, pgAzure, kycContainer ]
}

output acrName string = acr.name
output acrServer string = acr.properties.loginServer
output webName string = swa.name
output webUrl string = webOrigin
output apiUrl string = deployApp ? 'https://${api!.properties.configuration.ingress.fqdn}' : ''
