const config = require('../config');
let clientLib;
try {
  clientLib = require('@google/genai');
} catch (e) {
  clientLib = null;
}
const axios = require('axios');

const model = config.GEMINI_MODEL;

async function callGeminiWithSDK(prompt) {
  // Using @google/genai SDK (quickstart pattern)
  const genai = require('@google/genai');
  const client = new genai.Client({ apiKey: config.GEMINI_API_KEY });
  // generateContent API (text)
  const res = await client.models.generateContent({
    model,
    // simple text-only example - you can extend with messages etc.
    content: prompt
  });
  // the SDK returns structured response; adapt to your version
  // pick text from res (SDK may vary, check installed version)
  // Here we assume res.text or similar.
  return res?.text ?? JSON.stringify(res);
}

async function callGeminiWithREST(prompt) {
  // Fallback: direct call to the public REST endpoint (example).
  // Many deployments prefer the SDK; this is indicative.
  const url = `https://api.generativeai.googleapis.com/v1/models/${model}:generateContent`;
  const body = {
    text: prompt
  };
  const { data } = await axios.post(url, body, {
    headers: {
      'Authorization': `Bearer ${config.GEMINI_API_KEY}`,
      'Content-Type': 'application/json'
    }
  });
  // adapt according to actual REST response shape
  return data?.candidates?.[0]?.content ?? JSON.stringify(data);
}

/**
 * generateReply - returns assistant reply string
 * history: array of {role, text} messages - we pass recent context to Gemini
 * inputText: latest user prompt
 */
async function generateReply(history = [], inputText = '') {
  // basic prompt building: you can craft a system instruction + last N messages
  const N = 10;
  const recent = history.slice(-N);
  let prompt = 'You are a helpful customer support assistant.\n';
  recent.forEach(m => {
    prompt += `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}\n`;
  });
  prompt += `User: ${inputText}\nAssistant:`;

  if (clientLib) {
    return await callGeminiWithSDK(prompt);
  } else {
    return await callGeminiWithREST(prompt);
  }
}

module.exports = { generateReply };
