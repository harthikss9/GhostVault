// /src/utils/detectPII.js

const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

const PHONE_REGEX = /(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/;

const CREDIT_CARD_REGEX = /\b(?:\d[ -]*?){13,16}\b/;

const SSN_REGEX = /\b\d{3}-\d{2}-\d{4}\b/;

// Very simple US-style street address heuristic: number + word + street suffix
const STREET_SUFFIXES = [
  "st", "street", "ave", "avenue", "rd", "road", "blvd", "boulevard",
  "ln", "lane", "dr", "drive", "ct", "court", "pl", "place", "way"
];

const ADDRESS_REGEX = new RegExp(
  String.raw`\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:` +
    STREET_SUFFIXES.join("|") +
    String.raw`)\b`,
  "i"
);

// Date formats like 01/02/2025, 1-2-25, 2025-01-02, or "January 2, 2025"
const NUMERIC_DATE_REGEX = /\b(?:\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})\b/;
const MONTH_NAMES = [
  "january","february","march","april","may","june",
  "july","august","september","october","november","december"
];
const MONTH_NAME_REGEX = new RegExp(
  `\\b(?:${MONTH_NAMES.join("|")})\\s+\\d{1,2}(?:,\\s*\\d{4})?\\b`,
  "i"
);

// Very lightweight medical hint keywords (not real diagnosis detection)
const MEDICAL_KEYWORDS = [
  "diagnosed with",
  "prescribed",
  "allergy to",
  "hypertension",
  "diabetes",
  "asthma",
  "depression",
  "anxiety",
  "bipolar",
  "cancer",
  "therapy",
  "medication",
  "surgery",
];

function detectFirstMatch(regex, text) {
  const match = text.match(regex);
  return match ? match[0] : null;
}

function detectAddress(text) {
  const match = text.match(ADDRESS_REGEX);
  return match ? match[0] : null;
}

function detectDate(text) {
  const m1 = detectFirstMatch(NUMERIC_DATE_REGEX, text);
  if (m1) return m1;
  const m2 = detectFirstMatch(MONTH_NAME_REGEX, text);
  return m2;
}

function detectMedicalHints(text) {
  const lower = text.toLowerCase();
  const hits = MEDICAL_KEYWORDS.filter((k) => lower.includes(k));
  return hits.length ? hits : null;
}

/**
 * Very lightweight PII detection.
 * Returns an object with possible fields (null if not found).
 */
function detectPII(text) {
  const pii = {
    name: null,
    email: null,
    phone: null,
    location: null,
    organization: null,
    address: null,
    date: null,
    creditCard: null,
    ssn: null,
    medicalHints: null,
  };

  // Email & phone
  pii.email = detectFirstMatch(EMAIL_REGEX, text);
  pii.phone = detectFirstMatch(PHONE_REGEX, text);

  // Credit card & SSN
  pii.creditCard = detectFirstMatch(CREDIT_CARD_REGEX, text);
  pii.ssn = detectFirstMatch(SSN_REGEX, text);

  // Address
  pii.address = detectAddress(text);

  // Date
  pii.date = detectDate(text);

  // Medical hints
  pii.medicalHints = detectMedicalHints(text);

  // Simple heuristics for name / location / organization.
  // These can be replaced by a proper NER model later.
  const sentences = text.split(/[.!?]\s+/);

  // Name heuristic: first sentence, first 4 words if it starts with "I am", "I'm", "My name is"
  const firstSentence = sentences[0] || "";
  const lowerFirst = firstSentence.toLowerCase();
  if (lowerFirst.startsWith("i am ") || lowerFirst.startsWith("i'm ") || lowerFirst.startsWith("i'm ") || lowerFirst.startsWith("my name is")) {
    const words = firstSentence.split(/\s+/).slice(2, 6); // skip "I am" / "My name is"
    const candidate = words.join(" ").replace(/[^A-Za-z\s']/g, "").trim();
    if (candidate && candidate.split(" ").length <= 4) {
      pii.name = candidate;
    }
  }

  // Location & organization heuristic: look for "from X", "in X", "at X"
  const LOCATION_PREPS = ["from", "in"];
  const ORG_PREPS = ["at", "for"];

  const tokens = text.split(/\s+/);
  for (let i = 0; i < tokens.length - 1; i++) {
    const t = tokens[i].toLowerCase().replace(/[^a-z]/g, "");
    const next = tokens[i + 1].replace(/[.,]/g, "");

    if (!pii.location && LOCATION_PREPS.includes(t)) {
      pii.location = next;
    }
    if (!pii.organization && ORG_PREPS.includes(t)) {
      pii.organization = next;
    }
    if (pii.location && pii.organization) break;
  }

  return pii;
}

module.exports = { detectPII };
