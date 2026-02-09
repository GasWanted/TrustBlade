import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY!;

let genAI: GoogleGenerativeAI | null = null;
let model: GenerativeModel | null = null;

export function getGeminiClient(): GoogleGenerativeAI {
  if (!genAI) {
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

export function getGeminiModel(): GenerativeModel {
  if (!model) {
    const client = getGeminiClient();
    // Use model from env or default to gemini-3-flash-preview
    const modelName = process.env.GEMINI_MODEL || "gemini-3-flash-preview";
    console.log("Using Gemini model:", modelName);
    model = client.getGenerativeModel({
      model: modelName,
    });
  }
  return model;
}

export default getGeminiModel;
