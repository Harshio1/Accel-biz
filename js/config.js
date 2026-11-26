/* Accel Biz: where the backend API lives.
   - On this laptop (http://localhost:8080) the backend is http://localhost:8000.
   - On the Azure web address (Static Web Apps) it is the Azure Container App.
   - For one page load, ?api=https://... uses another backend and ?api=off uses none.
   With no backend the app and console work exactly as before, in this browser only. */
window.ACCEL_API_AZURE = 'https://accelbiz-api.agreeabletree-7a91b142.centralindia.azurecontainerapps.io';
window.ACCEL_API_DEFAULT =
  (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ? window.ACCEL_API_AZURE  /* Android app */
  : (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port) ? 'http://localhost:8000'
  : /\.azurestaticapps\.net$/.test(location.hostname) ? window.ACCEL_API_AZURE
  : '';
