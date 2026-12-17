import { GoogleGenAI } from "@google/genai";
import type { AIAnalysis, Incident, RecalledMemory } from "../src/types.ts";

const MODEL_ID = "gemini-4-hydrogen";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

const ANALYSIS_SCHEMA = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description: "Concise executive summary of what is failing based on the logs and description.",
    },
    plainLanguageExplanation: {
      type: "string",
      description:
        "Clear explanation of the technical issue in simple, approachable language for engineers and stakeholders.",
    },
    possibleRootCauses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          hypothesis: { type: "string" },
          confidence: { type: "string", enum: ["High", "Medium", "Low"] },
          evidence: { type: "string" },
        },
        required: ["hypothesis", "confidence", "evidence"],
      },
    },
    troubleshootingSteps: {
      type: "array",
      items: { type: "string" },
    },
    recommendedSolutions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          steps: { type: "array", items: { type: "string" } },
          riskLevel: { type: "string", enum: ["Low", "Medium", "High"] },
          groundedInMemory: { type: "boolean" },
        },
        required: ["title", "steps", "riskLevel", "groundedInMemory"],
      },
    },
    estimatedSeverity: {
      type: "string",
      enum: ["Critical", "High", "Medium", "Low"],
    },
    impactAssessment: {
      type: "string",
    },
    memoryInfluenceSummary: {
      type: "string",
      description:
        "Explicitly describe whether Hindsight historical memories influenced this recommendation or state clearly that no historical memories were available.",
    },
    similarIncidents: {
      type: "array",
      items: {
        type: "object",
        properties: {
          incidentId: { type: "string" },
          title: { type: "string" },
          previousRootCause: { type: "string" },
          verifiedResolution: { type: "string" },
          relevanceExplanation: { type: "string" },
        },
        required: [
          "title",
          "previousRootCause",
          "verifiedResolution",
          "relevanceExplanation",
        ],
      },
    },
  },
  required: [
    "summary",
    "plainLanguageExplanation",
    "possibleRootCauses",
    "troubleshootingSteps",
    "recommendedSolutions",
    "estimatedSeverity",
    "impactAssessment",
    "memoryInfluenceSummary",
    "similarIncidents",
  ],
};

interface GeminiRawAnalysis {
  summary: string;
  plainLanguageExplanation: string;
  possibleRootCauses: Array<{
    hypothesis: string;
    confidence: "High" | "Medium" | "Low";
    evidence: string;
  }>;
  troubleshootingSteps: string[];
  recommendedSolutions: Array<{
    title: string;
    steps: string[];
    riskLevel: "Low" | "Medium" | "High";
    groundedInMemory: boolean;
  }>;
  estimatedSeverity: "Critical" | "High" | "Medium" | "Low";
  impactAssessment: string;
  memoryInfluenceSummary: string;
  similarIncidents: Array<{
    incidentId?: string;
    title: string;
    previousRootCause: string;
    verifiedResolution: string;
    relevanceExplanation: string;
  }>;
}

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("429") || msg.includes("503") || msg.includes("RESOURCE_EXHAUSTED");
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * 2 ** (attempt - 1)));
    }
  }
  throw lastErr;
}

export async function analyzeIncidentWithGemini(params: {
  incident: Pick<
    Incident,
    "id" | "title" | "description" | "errorLogs" | "affectedService" | "severity" | "timestamp"
  >;
  hindsightAvailable: boolean;
  recalledMemories: RecalledMemory[];
  rawMemoryPromptContext: string;
  hindsightReflection?: string;
  hindsightError?: string;
}): Promise<AIAnalysis> {
  const ai = getGeminiClient();

  const memoryBlock =
    params.hindsightAvailable && params.recalledMemories.length > 0
      ? `HINDSIGHT RETRIEVED MEMORIES (${params.recalledMemories.length} matches from persistent memory):
${params.rawMemoryPromptContext || JSON.stringify(params.recalledMemories, null, 2)}

${params.hindsightReflection ? `HINDSIGHT REFLECT SYNTHESIS:\n${params.hindsightReflection}\n` : ""}`
      : params.hindsightAvailable
        ? "HINDSIGHT RETRIEVED MEMORIES: 0 matching historical memories were found in the Hindsight memory bank for this incident."
        : `HINDSIGHT MEMORY STATUS: Unavailable (${params.hindsightError || "not connected"}). Analyze strictly from the submitted logs and description without fabricating historical memories.`;

  const systemInstruction = `You are RecallOps AI, a senior Site Reliability Engineer and Incident Response Specialist.
Your responsibilities:
1. Analyze the submitted incident description and error logs carefully.
2. NEVER present an unverified hypothesis as a confirmed root cause. Always frame root causes as hypotheses backed by concrete log evidence that require engineer verification.
3. Explain the technical issue in clear, simple language alongside actionable troubleshooting steps and safe remediation solutions.
4. When Hindsight retrieved memories are provided, cite them accurately in similarIncidents and explain why each historical incident is relevant and how its verified resolution informs your recommended solutions (set groundedInMemory: true when directly supported by Hindsight memory).
5. When NO Hindsight memories are provided (0 matches or unavailable), keep similarIncidents empty ([]), set groundedInMemory: false on recommendedSolutions, and explicitly state in memoryInfluenceSummary that no historical memory context was available.`;

  const userPrompt = `CURRENT INCIDENT DETAILS:
- Incident ID: ${params.incident.id}
- Title: ${params.incident.title}
- Affected Service: ${params.incident.affectedService}
- Reported Severity: ${params.incident.severity}
- Timestamp: ${params.incident.timestamp}
- Description: ${params.incident.description}

ERROR LOGS:
${params.incident.errorLogs || "(No error logs provided)"}

${memoryBlock}

Produce a structured JSON incident investigation report matching the schema.`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: MODEL_ID,
      system_instruction: systemInstruction,
      input: userPrompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: ANALYSIS_SCHEMA,
      },
    })
  );

  const jsonText = interaction.output_text?.trim();
  if (!jsonText) {
    throw new Error("Gemini returned an empty analysis response.");
  }

  const parsed = JSON.parse(jsonText) as GeminiRawAnalysis;
  const hasMemories = params.hindsightAvailable && params.recalledMemories.length > 0;

  return {
    summary: parsed.summary,
    plainLanguageExplanation: parsed.plainLanguageExplanation,
    possibleRootCauses: (parsed.possibleRootCauses ?? []).map((item) => ({
      ...item,
      verified: false, // Never present an unverified hypothesis as confirmed
    })),
    troubleshootingSteps: parsed.troubleshootingSteps ?? [],
    recommendedSolutions: (parsed.recommendedSolutions ?? []).map((sol) => ({
      ...sol,
      groundedInMemory: hasMemories ? Boolean(sol.groundedInMemory) : false,
    })),
    estimatedSeverity: parsed.estimatedSeverity || params.incident.severity,
    impactAssessment: parsed.impactAssessment,
    memoryInfluenceSummary: parsed.memoryInfluenceSummary,
    similarIncidents: hasMemories
      ? (parsed.similarIncidents ?? []).map((sim, index) => ({
          ...sim,
          source: "hindsight" as const,
          score: params.recalledMemories[index]?.score ?? null,
        }))
      : [],
    analyzedAt: new Date().toISOString(),
    modelUsed: MODEL_ID,
    hindsightUsed: hasMemories,
    hindsightStatusMessage: params.hindsightAvailable
      ? hasMemories
        ? `Retrieved ${params.recalledMemories.length} memory match(es) from Hindsight.`
        : "Hindsight connected; 0 matching historical memories found."
      : `Hindsight unavailable: ${params.hindsightError || "not configured"}`,
  };
}
