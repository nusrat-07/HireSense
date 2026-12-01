const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8001/api";

export async function apiRequest(
  endpoint,
  options = {}
) {
  const {
    method = "GET",
    body,
    token,
    headers = {},
  } = options;

  const requestHeaders = {
    Accept: "application/json",
    ...headers,
  };

  const isFormData = body instanceof FormData;

  if (body !== undefined && !isFormData) {
    requestHeaders["Content-Type"] =
      "application/json";
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        method,
        headers: requestHeaders,
        body:
          body === undefined
            ? undefined
            : isFormData
              ? body
              : JSON.stringify(body),
      }
    );
  } catch {
    throw new Error(
      "Unable to connect to the backend server."
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    let message = "Something went wrong.";

    if (typeof data?.detail === "string") {
      message = data.detail;
    } else if (Array.isArray(data?.detail)) {
      message = data.detail
        .map((error) => error.msg)
        .join(", ");
    }

    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}


// Register API
export function registerUser(userData) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: userData,
  });
}


// Login API
export function loginUser(credentials) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: credentials,
  });
}


// Current user API
export function getMyAccount(token) {
  return apiRequest("/auth/me", {
    method: "GET",
    token,
  });
}


// Backend health check
export function checkBackendHealth() {
  return apiRequest("/health");
}