import axios from "axios";

export function getAuthErrorMessage(error: unknown) {
  if (!axios.isAxiosError(error)) {
    return "Something went wrong. Please try again.";
  }

  const data: unknown = error.response?.data;
  if (data && typeof data === "object" && "message" in data) {
    const message = data.message;
    if (Array.isArray(message)) return message.filter(Boolean).join(" ");
    if (typeof message === "string") return message;
  }

  if (!error.response) {
    return "We couldn’t reach the server. Check your connection and try again.";
  }
  return "Something went wrong. Please try again.";
}
