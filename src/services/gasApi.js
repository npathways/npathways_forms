/**
 * Hosting this page on your own site:
 * Set VITE_GAS_API_URL in .env (or paste the Google Apps Script /exec URL below).
 */
const API_URL = import.meta.env.VITE_GAS_API_URL || "";

const OFFLINE = { message: "Could not reach the server. Check your connection." };

export function runGas(fn, ...args) {
  if (!(window.google && window.google.script)) {
    if (!API_URL) {
      return Promise.reject({
        message: "This page is not connected yet. The API_URL line has to be filled in.",
      });
    }
    return fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ fn, args }),
    })
      .then((r) => r.json())
      .catch(() => {
        throw OFFLINE;
      });
  }
  return new Promise((ok, no) => {
    window.google.script.run
      .withSuccessHandler(ok)
      .withFailureHandler(() => no(OFFLINE))
      [fn](...args);
  });
}

export async function callApi(token, action, d, onSessionExpired) {
  const o = await runGas("api", token, action, d || {});
  if (o && o.ok !== undefined && !o.error) return o.ok;
  if (o && o.error === "signin") {
    onSessionExpired("Your sign-in has ended. Please sign in again.");
    throw { message: "Please sign in again." };
  }
  throw { message: (o && o.error) || "The server did not answer." };
}
