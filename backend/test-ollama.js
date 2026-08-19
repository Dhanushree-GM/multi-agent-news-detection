import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { checkOllamaStatus, runMultiAgentVerification } from './agents.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

/**
 * CLI diagnostic: prints Ollama status and runs a single verification sample.
 * Useful for first-run setup checks. Intentionally uses `console.log` — this
 * is a developer tool, not the application runtime.
 */
async function diagnoseOllama() {
  console.log('==========================================');
  console.log('Diagnosing Local Ollama LLM Configuration...');
  console.log('==========================================');

  const status = await checkOllamaStatus();
  console.log(`Host: ${status.host}`);
  console.log(`Target Model: ${status.targetModel}`);
  console.log(`Ollama Server Connected: ${status.connected ? 'YES' : 'NO'}`);

  if (status.connected) {
    console.log(`Models Installed: ${status.availableModels.join(', ') || 'None'}`);
    console.log(`Target Model Available: ${status.modelAvailable ? 'YES' : 'NO (Run: ollama pull llama3.2)'}`);
  } else {
    console.log(`Reason: ${status.error}`);
    console.log(`FIX: Install Ollama from https://ollama.com and run: ollama pull ${status.targetModel}`);
    console.log(`Note: Pipeline will automatically use Mock Fallback engine if Ollama is offline.`);
  }

  console.log('\nRunning sample multi-agent verification test...');
  const sampleClaim = 'The Earth revolves around the Sun.';
  const result = await runMultiAgentVerification(sampleClaim);

  console.log('==========================================');
  console.log(`Engine Used: ${result.engine || 'Ollama / Mock'}`);
  console.log(`Verdict: ${result.verdict}`);
  console.log(`Confidence Score: ${result.confidenceScore}%`);
  console.log(`Summary: ${result.summary}`);
  console.log('==========================================');
}

diagnoseOllama();
