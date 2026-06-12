import axios, { AxiosError } from 'axios';

const ML_SERVICE_URL = 'http://127.0.0.1:5001';
const ML_TIMEOUT = 120000; // 2 minutes timeout for model inference

interface EmbeddingResponse {
  embedding: number[];
}

interface MatchResult {
  filename: string;
  score: number;
}

interface MatchResponse {
  matches: MatchResult[];
}

interface CandidateForMatching {
  filename: string;
  embedding: number[];
}

/**
 * Generate embedding for an image using Flask ML service
 */
export async function generateEmbedding(imageName: string): Promise<number[]> {
  try {
    console.log(`🤖 [ML] Generating embedding for: ${imageName}`);

    const response = await axios.post<EmbeddingResponse>(
      `${ML_SERVICE_URL}/generate-embedding`,
      { image_name: imageName },
      { timeout: ML_TIMEOUT }
    );

    if (response.data && response.data.embedding) {
      console.log(`✅ [ML] Embedding generated, dimension: ${response.data.embedding.length}`);
      return response.data.embedding;
    }

    throw new Error('No embedding in response');
  } catch (err) {
    const axiosErr = err as AxiosError;
    console.error(`❌ [ML] Error generating embedding:`, {
      status: axiosErr.response?.status,
      message: axiosErr.message,
    });
    throw new Error(`Failed to generate embedding: ${axiosErr.message}`, { cause: err });
  }
}

/**
 * Find matching items using Flask ML service
 */
export async function findMatches(
  queryImageName: string,
  queryEmbedding: number[],
  candidates: CandidateForMatching[]
): Promise<MatchResult[]> {
  try {
    console.log(
      `🔍 [ML] Finding matches for: ${queryImageName} against ${candidates.length} candidates`
    );

    const response = await axios.post<MatchResponse>(
      `${ML_SERVICE_URL}/match`,
      {
        query_image: queryImageName,
        query_embedding: queryEmbedding,
        candidates: candidates,
      },
      { timeout: ML_TIMEOUT }
    );

    if (response.data && response.data.matches) {
      const matches = response.data.matches;
      console.log(`✅ [ML] Found ${matches.length} potential matches`);
      return matches;
    }

    return [];
  } catch (err) {
    const axiosErr = err as AxiosError;
    console.error(`❌ [ML] Error finding matches:`, {
      status: axiosErr.response?.status,
      message: axiosErr.message,
    });
    console.warn(`⚠️ [ML] Continuing without matches due to error`);
    return [];
  }
}

/**
 * Health check for ML service
 */
export async function checkMLServiceHealth(): Promise<boolean> {
  try {
    const response = await axios.get(`${ML_SERVICE_URL}/`, { timeout: 5000 });
    console.log(`✅ [ML] Service is running:`, response.data);
    return true;
  } catch (err) {
    console.error(`❌ [ML] Service health check failed:`, (err as Error).message);
    return false;
  }
}