const BASE_URL = 'http://localhost:3000'

export interface IngestResponse {
  status: string
  memoryId?: string
  error?: string
}

export interface ChatResponse {
  answer: string
  reflectionSummary: {
    score: number
    missingInfo: string | null
    usedMemories: string[]
  }
}

/**
 * Ingests text with PII detection and tokenization
 * @param baseUrl - Base URL of the backend API
 * @param userId - User ID
 * @param text - Text to ingest
 * @returns Promise with ingest response
 * @throws Error if request fails
 */
export async function ingestMemory(
  baseUrl: string = BASE_URL,
  userId: string,
  text: string
): Promise<IngestResponse> {
  try {
    const response = await fetch(`${baseUrl}/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId,
        text,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || `Failed to ingest: ${response.status} ${response.statusText}`)
    }

    return data
  } catch (error) {
    if (error instanceof Error) {
      throw error
    }
    throw new Error('Failed to ingest memory: Unknown error')
  }
}

/**
 * Chats with memory context
 * @param baseUrl - Base URL of the backend API
 * @param userId - User ID
 * @param query - User query
 * @returns Promise with chat response
 * @throws Error if request fails
 */
export async function chatWithMemory(
  baseUrl: string = BASE_URL,
  userId: string,
  query: string
): Promise<ChatResponse> {
  try {
    const response = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId,
        query,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || `Failed to chat: ${response.status} ${response.statusText}`)
    }

    return data
  } catch (error) {
    if (error instanceof Error) {
      throw error
    }
    throw new Error('Failed to chat with memory: Unknown error')
  }
}

