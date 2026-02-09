import { getGeminiModel } from "./client";
import type { ExtractedClaim, FactCheckResult, Verdict } from "@/lib/types";

const CLAIM_EXTRACTION_PROMPT = `You are a claim extraction expert. Your task is to identify factual claims from social media posts that can be fact-checked.

Analyze the following tweet and extract any verifiable factual claims. Focus on:
- Statistics and numbers
- Historical facts
- Scientific claims
- Claims about events, people, or organizations
- Attributions and quotes

Do NOT include:
- Opinions or subjective statements
- Predictions about the future
- Jokes or sarcasm
- Questions

For each claim, provide:
1. The exact claim text (paraphrased if needed for clarity)
2. A category (politics, science, health, economics, history, sports, entertainment, technology, other)

Respond in JSON format:
{
  "claims": [
    {
      "claim_text": "The exact factual claim",
      "category": "category_name"
    }
  ]
}

If there are no verifiable claims, respond with:
{
  "claims": []
}

Tweet to analyze:
`;

const FACT_CHECK_PROMPT = `You are a fact-checker. Your task is to verify the following claim using your knowledge and reasoning.

IMPORTANT: Be thorough and accurate. Consider multiple perspectives and sources.

For the claim below, provide:
1. verdict: One of "TRUE", "FALSE", "MISLEADING", or "UNVERIFIABLE"
   - TRUE: The claim is accurate and supported by evidence
   - FALSE: The claim is demonstrably incorrect
   - MISLEADING: The claim contains some truth but is presented in a deceptive way, lacks important context, or exaggerates
   - UNVERIFIABLE: Cannot be confirmed or denied with available information

2. confidence: A number from 0.0 to 1.0 indicating how certain you are (1.0 = completely certain)

3. explanation: A clear, concise explanation (2-4 sentences) of why this verdict was reached

4. sources: 2-4 credible sources that support your verdict. For each source:
   - url: The source URL (use real, verifiable URLs from known news/fact-check sites)
   - title: Article or page title
   - snippet: A brief relevant quote or summary
   - supports_claim: Whether this source supports (true) or contradicts (false) the claim

Respond in JSON format:
{
  "verdict": "TRUE|FALSE|MISLEADING|UNVERIFIABLE",
  "confidence": 0.85,
  "explanation": "Your explanation here",
  "sources": [
    {
      "url": "https://example.com/article",
      "title": "Article Title",
      "snippet": "Relevant quote or summary",
      "supports_claim": true
    }
  ]
}

Claim to verify:
`;

interface ClaimExtractionResponse {
  claims: ExtractedClaim[];
}

interface FactCheckResponse {
  verdict: Verdict;
  confidence: number;
  explanation: string;
  sources: {
    url: string;
    title: string;
    snippet: string;
    supports_claim: boolean;
  }[];
}

/**
 * Extract factual claims from a tweet
 */
export async function extractClaims(tweetText: string): Promise<ExtractedClaim[]> {
  const model = getGeminiModel();

  try {
    const result = await model.generateContent(CLAIM_EXTRACTION_PROMPT + tweetText);
    const response = result.response.text();

    // Parse JSON from response (handle potential markdown code blocks)
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("No JSON found in claim extraction response:", response);
      return [];
    }

    const parsed: ClaimExtractionResponse = JSON.parse(jsonMatch[0]);
    return parsed.claims || [];
  } catch (error) {
    console.error("Error extracting claims:", error);
    return [];
  }
}

/**
 * Fact-check a single claim
 */
export async function factCheckClaim(claimText: string): Promise<FactCheckResult | null> {
  const model = getGeminiModel();

  try {
    const result = await model.generateContent(FACT_CHECK_PROMPT + claimText);
    const response = result.response.text();

    // Parse JSON from response
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("No JSON found in fact-check response:", response);
      return null;
    }

    const parsed: FactCheckResponse = JSON.parse(jsonMatch[0]);

    // Validate verdict
    const validVerdicts: Verdict[] = ["TRUE", "FALSE", "MISLEADING", "UNVERIFIABLE"];
    if (!validVerdicts.includes(parsed.verdict)) {
      console.error("Invalid verdict:", parsed.verdict);
      return null;
    }

    // Ensure confidence is in valid range
    const confidence = Math.max(0, Math.min(1, parsed.confidence || 0.5));

    return {
      claim_text: claimText,
      verdict: parsed.verdict,
      confidence,
      explanation: parsed.explanation || "No explanation provided.",
      sources: parsed.sources || [],
    };
  } catch (error) {
    console.error("Error fact-checking claim:", error);
    return null;
  }
}

/**
 * Extract and fact-check all claims from a tweet
 */
export async function factCheckTweet(
  tweetText: string,
  category?: string
): Promise<FactCheckResult[]> {
  // Extract claims
  const claims = await extractClaims(tweetText);

  if (claims.length === 0) {
    return [];
  }

  // Fact-check each claim (in parallel for speed)
  const results = await Promise.all(
    claims.map(async (claim) => {
      const result = await factCheckClaim(claim.claim_text);
      if (result) {
        result.category = claim.category || category;
      }
      return result;
    })
  );

  // Filter out null results
  return results.filter((r): r is FactCheckResult => r !== null);
}
