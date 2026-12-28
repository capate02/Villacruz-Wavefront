/* Use the local API during development and the same-origin API after deployment. */
(function configureWavefrontApi() {
  const configuredBase = document.querySelector('meta[name="wavefront-api-base"]')?.content?.trim();
  const isLocalHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const defaultBase = isLocalHost
    ? `${window.location.protocol}//${window.location.hostname}:5000/api`
    : `${window.location.origin}/api`;
  const base = (configuredBase || defaultBase).replace(/\/+$/, "");

  window.WavefrontApi = Object.freeze({ base });
})();
