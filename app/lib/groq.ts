// Groq API client
// Model: meta-llama/llama-4-scout-17b-16e-instruct

import { Platform } from 'react-native';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';

// Token limits per use case
export const TOKEN_LIMITS = {
  doubt_solver: 1000,
  vision_question: 1500,
  answer_grader: 1200,
  quiz_generator: 2000,
  notes_generator: 1500,
  ai_nudge: 200,
  concept_explainer: 800,
} as const;

// Temperature per use case
export const TEMPERATURES = {
  quiz: 0.2,
  grading: 0.2,
  notes: 0.2,
  doubt_solver: 0.4,
  nudge: 0.7,
  motivation: 0.7,
} as const;

export type GroqUseCase = keyof typeof TOKEN_LIMITS;

async function getApiConfig(): Promise<{ key: string, url: string, model: string }> {
  let groqKey, orKey, customModel;

  if (Platform.OS === 'web') {
    groqKey = localStorage.getItem('groq_api_key');
    orKey = localStorage.getItem('openrouter_api_key');
    customModel = localStorage.getItem('custom_model');
  } else {
    try {
      const SecureStore = require('expo-secure-store');
      groqKey = await SecureStore.getItemAsync('groq_api_key');
      orKey = await SecureStore.getItemAsync('openrouter_api_key');
      customModel = await SecureStore.getItemAsync('custom_model');
    } catch {
      // Fallback
    }
  }

  // Fallback to env
  if (!groqKey) groqKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
  if (!orKey) orKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;

  if (orKey) {
    return {
      key: orKey,
      url: 'https://openrouter.ai/api/v1/chat/completions',
      model: customModel || 'meta-llama/llama-3.1-8b-instruct:free',
    };
  } else if (groqKey) {
    return {
      key: groqKey,
      url: GROQ_API_URL,
      model: customModel || MODEL,
    };
  }

  throw new Error('API key not configured. Add Groq or OpenRouter key in Settings.');
}

export interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
}

export interface GroqResponse {
  choices: Array<{
    message: {
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Call Groq API with retry logic.
 * Never shows raw API errors — returns user-friendly messages.
 */
export async function callGroq(
  messages: GroqMessage[],
  useCase: GroqUseCase,
  temperature?: number
): Promise<string> {
  const config = await getApiConfig();
  const maxTokens = TOKEN_LIMITS[useCase];
  const temp = temperature ?? getTemperatureForUseCase(useCase);

  let lastError = '';

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(config.url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${config.key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://studymate.ai',
          'X-Title': 'StudyMate AI',
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          max_tokens: maxTokens,
          temperature: temp,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        console.error(`AI API error (${response.status}):`, errorBody);
        if (response.status === 429) {
          // Rate limited — wait and retry
          await new Promise(r => setTimeout(r, 2000));
          continue;
        }
        if (response.status === 401) {
          throw new Error('Invalid API key. Please check your Groq API key in Settings.');
        }
        lastError = `API error ${response.status}`;
        continue;
      }

      const data: GroqResponse = await response.json();
      const content = data.choices?.[0]?.message?.content;

      if (!content) {
        lastError = 'Empty response from AI';
        continue;
      }

      return content;
    } catch (error: any) {
      if (error.message?.includes('API key') || error.message?.includes('not configured')) {
        throw error;
      }
      lastError = error.message || 'Unknown error';
      if (attempt === 0) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }
  }

  throw new Error('AI is taking too long — tap to retry');
}

/**
 * Call Groq with vision (image) support
 */
export async function callGroqVision(
  systemPrompt: string,
  imageBase64: string,
  textPrompt: string,
  useCase: GroqUseCase
): Promise<string> {
  const messages: GroqMessage[] = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: [
        {
          type: 'image_url',
          image_url: {
            url: `data:image/jpeg;base64,${imageBase64}`,
          },
        },
        {
          type: 'text',
          text: textPrompt,
        },
      ],
    },
  ];

  return callGroq(messages, useCase);
}

/**
 * Parse JSON from Groq response with cleanup and retry
 */
export function parseGroqJSON<T>(response: string): T {
  // Try direct parse first
  try {
    return JSON.parse(response);
  } catch {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1].trim());
      } catch {
        // continue to next attempt
      }
    }

    // Try to find JSON array or object
    const arrayMatch = response.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
      try {
        return JSON.parse(arrayMatch[0]);
      } catch {
        // continue
      }
    }

    const objMatch = response.match(/\{[\s\S]*\}/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[0]);
      } catch {
        // continue
      }
    }

    throw new Error('Failed to parse AI response as JSON');
  }
}

function getTemperatureForUseCase(useCase: GroqUseCase): number {
  switch (useCase) {
    case 'quiz_generator':
    case 'answer_grader':
    case 'notes_generator':
      return TEMPERATURES.quiz;
    case 'doubt_solver':
    case 'concept_explainer':
      return TEMPERATURES.doubt_solver;
    case 'ai_nudge':
      return TEMPERATURES.nudge;
    case 'vision_question':
      return TEMPERATURES.doubt_solver;
    default:
      return 0.4;
  }
}
