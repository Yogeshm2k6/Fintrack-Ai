import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.VITE_GEMINI_API_KEY });
async function run() {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: 'Respond with a simple JSON object like {"status": "ok"}',
      config: { responseMimeType: 'application/json' },
    });
    console.log("Raw text response:", response.text);
  } catch (err) {
    console.error("AI Error:", err);
  }
}
run();
