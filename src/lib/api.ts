/**
 * Flask API client. Set VITE_API_URL for a separately hosted API. When it is
 * unset, production uses the same origin (reverse proxy) and development falls
 * back to Flask's local port.
 */
const API_URL = (
  import.meta.env["VITE_API_URL"] ?? (import.meta.env.PROD ? "" : "http://127.0.0.1:5000")
).replace(/\/$/, "");

export type ApiUser = { id: number; username: string; role: "buyer" | "vendor" | "admin"; created_at: string };
export type AuthResponse = { token: string; user: ApiUser };

/** Broadcast when the API rejects a saved session so the store can clear it. */
export const UNAUTHORIZED_EVENT = "grey:unauthorized";

export async function api<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API_URL}/api${path}`, { ...init, headers });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string };
    if (response.status === 401 && token && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT, { detail: token }));
    }
    throw new Error(payload.error ?? `Request failed (${response.status})`);
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export const loginRequest = (username: string, password: string) => api<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
export const registerRequest = (username: string, password: string) => api<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify({ username, password }) });

export type ApiOrder = { id: string; status: string; total_usd: number; created_at: string; vendor?: string | null; items?: { listing_id: string; title: string; quantity: number; unit_price: number }[] };
export const ordersRequest = (token: string) => api<ApiOrder[]>("/orders", {}, token);
export const checkoutRequest = (token: string) => api<ApiOrder>("/orders", { method: "POST" }, token);
export const updateOrderRequest = (id: string, status: "finalized" | "disputed" | "cancelled", token: string) => api<void>(`/orders/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }, token);
