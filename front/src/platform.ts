const capacitor = (window as any).Capacitor;

export const isNative = capacitor !== undefined && capacitor.isNativePlatform();

export function getServerUrl() {
  return localStorage.getItem("server") || "";
}

export function setServerUrl(url: string) {
  url = url.trim();
  while (url.endsWith("/")) {
    url = url.slice(0, -1);
  }
  localStorage.setItem("server", url);
}

export function getApiUrl() {
  if (isNative) {
    return getServerUrl();
  }
  return "/api";
}
