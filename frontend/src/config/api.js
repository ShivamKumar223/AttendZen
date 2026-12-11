const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

export const SERVER_ORIGIN = isLocalhost
  ? "http://localhost:5000"
  : "https://attendzen.onrender.com";

export const API_BASE_URL = `${SERVER_ORIGIN}/api`;

export const resolveMediaUrl = (mediaUrl) => {
  if (!mediaUrl) return "";
  if (/^https?:\/\//i.test(mediaUrl) || mediaUrl.startsWith("blob:")) return mediaUrl;
  return `${SERVER_ORIGIN}${mediaUrl.startsWith("/") ? "" : "/"}${mediaUrl}`;
};
