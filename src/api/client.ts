import { API_URL } from "@/constants/config";

/**
 * Error thrown for any failed request. `message` is always safe to show
 * to the user. `status` is 0 when the server couldn't be reached.
 */
export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
};

function fallbackMessage(status: number): string {
  if (status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (status >= 500) return "Something went wrong on our side. Please try again.";
  return "Request failed. Please try again.";
}

export async function apiRequest<T>(
  endpoint: string,
  { method = "GET", body, token }: RequestOptions = {}
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      "Can't reach UniSova. Check your internet connection and try again.",
      0,
      "NETWORK_ERROR"
    );
  }

  // Read as text first: rate-limit and proxy errors are not always JSON.
  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok || data?.success === false) {
    // The backend sends errors as { success: false, error: { code, message } }.
    const message =
      (typeof data?.error?.message === "string" && data.error.message) ||
      (typeof data?.message === "string" && data.message) ||
      fallbackMessage(response.status);
    throw new ApiError(message, response.status, data?.error?.code);
  }

  if (data === null) {
    throw new ApiError("Unexpected response from the server.", response.status);
  }

  return data as T;
}
