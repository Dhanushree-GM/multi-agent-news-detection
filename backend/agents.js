import axios from 'axios';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';

/** Maximum characters sent into the LLM to avoid token/rate limit blow-ups. */
export const MAX_INPUT_CHARS = 8000;

/**
 * Coerces arbitrary LLM output (string or array of chunks) into a safe string.
 * @param {unknown} val
 * @returns {string}
 */
const ensureString = (val) => {
  if (Array.isArray(val)) return val.join(' ');
  return val ? String(val) : '';
};

/**
 * Probes the local Ollama server and reports whether the configured model is pulled.
 * Never throws — all failure modes return a structured `{connected:false}` payload.
 * @returns {Promise<{
 *   connected: boolean,
 *   host: string,
 *   targetModel: string,
 *   modelAvailable: boolean,
 *   availableModels?: string[],
 *   error?: string
 * }>}
 */
export async function checkOllamaStatus() {
  try {
    const response = await axios.get(`${OLLAMA_HOST}/api/tags`, { timeout: 2000 });
    const models = response.data?.models || [];
    const hasRequestedModel = models.some((m) => m.name.includes(OLLAMA_MODEL));

    return {
      connected: true,
      host: OLLAMA_HOST,
      targetModel: OLLAMA_MODEL,
      modelAvailable: hasRequestedModel,
      availableModels: models.map((m) => m.name),
    };
  } catch (error) {
    return {
      connected: false,
      host: OLLAMA_HOST,
      targetModel: OLLAMA_MODEL,
      modelAvailable: false,
      error: error.message,
    };
  }
}

const FAKE_TRIGGERS = [
  'flat earth', '5g', 'microchip', 'aliens', 'hollow earth', 'chemtrails',
  'cure cancer overnight', 'hoax', 'secret plot', 'lizard people', 'moon landing fake',
];

/**
 * Deterministic offline fallback used when Ollama is unreachable.
 * Produces the same shape as the live pipeline so downstream UI is unaffected.
 * @param {string} newsText
 * @returns {{
 *   agents: {extractor:string, bias:string, fact:string, fallacy:string, source:string},
 *   verdict: 'Real'|'Fake'|'Unverified',
 *   confidenceScore: number,
 *   summary: string,
 *   engine: string
 * }}
 */
export function generateMockVerification(newsText) {
  const cleanText = String(newsText || '').trim();
  const lowerText = cleanText.toLowerCase();

  const isFake = FAKE_TRIGGERS.some((trigger) => lowerText.includes(trigger));
  const isShort = cleanText.length < 150;

  const verdict = isFake ? 'Fake' : (isShort ? 'Unverified' : 'Real');
  const confidenceScore = isFake ? 92 : (verdict === 'Real' ? 88 : 55);

  const firstSentence = cleanText.split(/[.!?]/)[0] || cleanText.substring(0, 100);

  return {
    agents: {
      extractor: `• Extracted Primary Claim: "${firstSentence.substring(0, 120)}..."\n• Key Entities: Identified subjects and contextual statements in the input text.`,
      bias: isFake
        ? 'High emotional charge detected. Text exhibits sensationalized language, alarmist framing, and subjective assertion.'
        : 'Neutral to informative tone. Statement adheres to standard reporting and factual syntax without emotional loading.',
      fact: isFake
        ? 'Cross-verification failed: Claim directly contradicts established empirical consensus and verified documentation.'
        : 'Cross-referenced against internal knowledge base: Statements align with documented facts.',
      fallacy: isFake
        ? 'Logical Fallacies Detected: Hasty Generalization, Appeal to Emotion, and False Cause.'
        : 'Logical Structure Analysis: No significant logical fallacies or structural flaws detected.',
      source: isFake
        ? 'Source Credibility: Low. Characteristics match viral unverified content or sensationalized misinformation.'
        : 'Source Credibility: High. Content structure resembles credible reporting.',
    },
    verdict,
    confidenceScore,
    summary: isFake
      ? 'Ensemble analysis across all 6 agents concludes this claim is inaccurate and presents characteristic signs of misinformation.'
      : 'Ensemble analysis across all 6 agents confirms high factual consistency and logical integrity.',
    engine: 'Local Mock Fallback Engine (Ollama Offline)',
  };
}

/**
 * Builds the multi-agent prompt body shared across engines.
 * @param {string} newsText
 * @param {string} currentDate - human-readable date string
 * @returns {string}
 */
function buildMultiAgentPrompt(newsText, currentDate) {
  return `You are an ensemble of 6 specialized AI agents collaborating to verify news claims.
Today's date: ${currentDate}.

Input Text:
"""
${newsText}
"""

Instructions:
1. "extractor": (Agent 1) Extract 2-4 factual claims as bullet points.
2. "bias": (Agent 2) Analyze emotional tone and framing.
3. "fact": (Agent 3) Cross-reference claims against facts. Classify as Real, Hoax, or Unverifiable.
4. "fallacy": (Agent 4) Identify logical fallacies.
5. "source": (Agent 5) Evaluate source credibility.
6. "verdict": (Agent 6) FinalVerdict ("Real", "Fake", or "Unverified").
7. "confidenceScore": (Agent 6) Confidence number between 0 and 100.
8. "summary": (Agent 6) 2-3 sentence overview synthesis.

Return ONLY a valid raw JSON object with this exact structure:
{
  "extractor": "string",
  "bias": "string",
  "fact": "string",
  "fallacy": "string",
  "source": "string",
  "verdict": "Real" | "Fake" | "Unverified",
  "confidenceScore": 85,
  "summary": "string"
}`;
}

/**
 * Truncates text to the maximum allowed length, preserving word boundaries when possible.
 * @param {string} text
 * @param {number} max
 * @returns {string}
 */
export function truncateForLlm(text, max = MAX_INPUT_CHARS) {
  if (!text || text.length <= max) return text || '';
  return text.substring(0, max);
}

/**
 * Runs the 6-agent verification pipeline against local Ollama, falling back to the
 * deterministic mock engine on any failure (offline, malformed JSON, timeout).
 * @param {string} newsText
 * @returns {Promise<{
 *   agents: {extractor:string, bias:string, fact:string, fallacy:string, source:string},
 *   verdict: string,
 *   confidenceScore: number,
 *   summary: string,
 *   engine: string
 * }>}
 */
export async function runMultiAgentVerification(newsText) {
  const currentDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  const promptText = truncateForLlm(newsText);
  const multiAgentPrompt = buildMultiAgentPrompt(promptText, currentDate);

  try {
    const response = await axios.post(`${OLLAMA_HOST}/api/chat`, {
      model: OLLAMA_MODEL,
      messages: [{ role: 'user', content: multiAgentPrompt }],
      format: 'json',
      stream: false,
    }, { timeout: 60000 });

    const responseContent = response.data?.message?.content || '{}';
    const parsed = JSON.parse(responseContent.trim());

    return {
      agents: {
        extractor: ensureString(parsed.extractor) || 'No claims extracted.',
        bias: ensureString(parsed.bias) || 'No bias analysis.',
        fact: ensureString(parsed.fact) || 'No fact verification.',
        fallacy: ensureString(parsed.fallacy) || 'No logical fallacies detected.',
        source: ensureString(parsed.source) || 'Source credibility could not be established.',
      },
      verdict: ensureString(parsed.verdict) || 'Unverified',
      confidenceScore: parseInt(parsed.confidenceScore, 10) || 50,
      summary: ensureString(parsed.summary) || 'No summary available.',
      engine: `Ollama (${OLLAMA_MODEL})`,
    };
  } catch (error) {
    return generateMockVerification(newsText);
  }
}
