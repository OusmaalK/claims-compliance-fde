// Partie 2 (FDE) : Masquage des données sensibles (PII) avant envoi au modèle

const PATTERNS = {
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  phone: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)?\d{2,3}[\s.-]?\d{2}[\s.-]?\d{2}/g,
  iban: /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g,
};

export function redactPiiText(input: string): string {
  return input
    .replace(PATTERNS.iban, "[IBAN_MASQUE]")
    .replace(PATTERNS.email, "[EMAIL_MASQUE]")
    .replace(PATTERNS.phone, "[TELEPHONE_MASQUE]");
}

export function redactPiiObject<T>(data: T): T {
  const serialized = JSON.stringify(data);
  const redacted = redactPiiText(serialized);
  return JSON.parse(redacted) as T;
}
