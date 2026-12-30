export interface UiMessage {
  id: string;
  role: "user" | "model";
  content: string;
  createdAt: string;
  status?: "streaming" | "error";
  errorText?: string;
  /** Set when the user's message never reached the server, so "try again" must resend it. */
  retryText?: string;
}
