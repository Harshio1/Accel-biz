/* Accel Biz: where the backend API lives.
   - On this laptop (http://localhost:8080) the backend is http://localhost:8000.
   - After deploying to Azure, put the Container App's address in ACCEL_API_DEFAULT.
   - For one page load, ?api=https://... uses another backend and ?api=off uses none.
   With no backend the app and console work exactly as before, in this browser only. */
window.ACCEL_API_DEFAULT = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port)
  ? 'http://localhost:8000' : '';
