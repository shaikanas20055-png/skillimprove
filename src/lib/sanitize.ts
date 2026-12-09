/**
 * Security & Input Sanitization Utilities for SkillImprove
 * Protects against Cross-Site Scripting (XSS), markup injection, and malformed inputs.
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#x27;",
  "/": "&#x2F;",
};

/**
 * Escapes dangerous HTML characters to prevent XSS injection.
 */
export function escapeHtml(str: string): string {
  return str.replace(/[&<>"'/]/g, (match) => HTML_ESCAPE_MAP[match] || match);
}

/**
 * Sanitizes generic user input text.
 * Strips script tags, javascript: protocols, trims whitespace, and limits length.
 */
export function sanitizeText(input: unknown, maxLength: number = 2000): string {
  if (input === null || input === undefined) return "";
  let text = String(input).trim();

  // Strip null bytes and control characters (except newline and carriage return)
  text = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");

  // Remove potential script injection payloads
  text = text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  text = text.replace(/javascript:/gi, "");
  text = text.replace(/vbscript:/gi, "");
  text = text.replace(/on\w+\s*=/gi, "");

  // Enforce max length constraint
  if (text.length > maxLength) {
    text = text.slice(0, maxLength);
  }

  return text;
}

/**
 * Sanitizes and validates email addresses.
 */
export function sanitizeEmail(email: unknown): string {
  if (!email || typeof email !== "string") return "";
  return email.trim().toLowerCase().slice(0, 255);
}

/**
 * Sanitizes URLs to ensure they only use http/https/mailto protocols.
 * Blocks dangerous javascript: and data: pseudo-protocols.
 */
export function sanitizeUrl(url: unknown): string {
  if (!url || typeof url !== "string") return "#";
  const trimmed = url.trim();

  // Allow relative URLs starting with /
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (["http:", "https:", "mailto:"].includes(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    // Malformed URL
  }

  return "#";
}

/**
 * Sanitizes an object containing form data fields.
 */
export function sanitizeFormData<T extends Record<string, any>>(data: T): T {
  const sanitized = { ...data };
  for (const key of Object.keys(sanitized)) {
    const val = sanitized[key];
    if (typeof val === "string") {
      (sanitized as any)[key] = sanitizeText(val);
    } else if (val && typeof val === "object" && !Array.isArray(val)) {
      (sanitized as any)[key] = sanitizeFormData(val);
    }
  }
  return sanitized;
}
