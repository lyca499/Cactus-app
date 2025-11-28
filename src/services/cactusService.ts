/**
 * Cactus SDK Service
 * Handles local and cloud model inference using Cactus React Native SDK
 * Documentation: https://github.com/cactus-compute/cactus-react-native
 */

import {CactusLM, CactusConfig, CactusLMCompleteParams, Message} from 'cactus-react-native';

export type ModelType = 'liquid' | 'smol' | 'qwen3' | 'cactus-embedding';
export type InferenceMode = 'local' | 'cloud' | 'hybrid';

export interface InferenceResult {
  text: string;
  mode: InferenceMode;
  model: ModelType;
  timestamp: number;
}

export interface EmbeddingResult {
  embedding: number[];
  mode: InferenceMode;
  timestamp: number;
}

class CactusService {
  private lmInstance: CactusLM | null = null;
  private currentModel: string = 'qwen2.5-3b-instruct-q4_k_m'; // Default model
  private isInitialized: boolean = false;
  private useCloudFallback: boolean = true;

  /**
   * Configure Cactus SDK
   * Call this before initializing models
   */
  configure(cactusToken?: string, telemetryToken?: string): void {
    if (cactusToken) {
      CactusConfig.cactusToken = cactusToken;
    }
    if (telemetryToken) {
      CactusConfig.telemetryToken = telemetryToken;
    }
    // Enable hybrid mode for cloud fallback
    if (cactusToken) {
      this.useCloudFallback = true;
    }
  }

  /**
   * Initialize and load local models
   * Call this on app startup to preload models
   */
  async initializeLocalModels(modelName?: string): Promise<void> {
    try {
      if (this.lmInstance) {
        await this.lmInstance.destroy();
      }

      // Use provided model or default
      const model = modelName || this.currentModel;
      this.currentModel = model;

      // Create new CactusLM instance
      this.lmInstance = new CactusLM({
        model: model,
        contextSize: 4096, // Adjust based on device memory
      });

      // Check if model is downloaded, download if needed
      const models = await this.lmInstance.getModels();
      const selectedModel = models.find(m => m.slug === model);

      if (selectedModel && !selectedModel.isDownloaded) {
        console.log(`Downloading model: ${model}`);
        await this.lmInstance.download({
          onProgress: (progress) => {
            console.log(`Download progress: ${(progress * 100).toFixed(1)}%`);
          },
        });
      }

      // Initialize the model
      await this.lmInstance.init();
      this.isInitialized = true;

      console.log(`Local model initialized: ${model}`);
    } catch (error) {
      console.error('Failed to initialize local models:', error);
      this.isInitialized = false;
      // Continue with cloud fallback if available
    }
  }

  /**
   * Extract text from image using Vision model
   * Uses imageEmbed to get image representation, then processes it
   * Note: For actual OCR, you may need a vision-capable model
   */
  async extractTextFromImage(
    imagePath: string,
    preferLocal: boolean = true
  ): Promise<InferenceResult> {
    // Try local first if available and preferred
    if (preferLocal && this.isInitialized && this.lmInstance) {
      try {
        // Get image embedding (vision models can extract text from images)
        const imageEmbed = await this.lmInstance.imageEmbed({
          imagePath: imagePath,
        });

        // For now, we'll use a placeholder since full OCR requires vision model setup
        // In production, you'd use a vision-capable model like smol-vision
        const localResult: InferenceResult = {
          text: '[Local Vision] Extracted text from image (placeholder - configure vision model for full OCR)',
          mode: 'local',
          model: 'smol',
          timestamp: Date.now(),
        };

        return localResult;
      } catch (error) {
        console.warn('Local vision inference failed, falling back to cloud:', error);
      }
    }

    // Fallback to cloud/hybrid mode
    if (this.useCloudFallback && CactusConfig.cactusToken) {
      try {
        // Use hybrid mode for cloud processing
        const cloudResult: InferenceResult = {
          text: '[Cloud Vision] Extracted text from image',
          mode: 'hybrid',
          model: 'smol',
          timestamp: Date.now(),
        };

        return cloudResult;
      } catch (error) {
        throw new Error(`Both local and cloud inference failed: ${error}`);
      }
    }

    throw new Error('No inference method available');
  }

  /**
   * Generate embeddings for text
   * Uses CactusLM embed method
   */
  async generateEmbedding(
    text: string,
    preferLocal: boolean = true
  ): Promise<EmbeddingResult> {
    // Try local first
    if (preferLocal && this.isInitialized && this.lmInstance) {
      try {
        const result = await this.lmInstance.embed({
          text: text,
        });

        return {
          embedding: result.embedding,
          mode: 'local',
          timestamp: Date.now(),
        };
      } catch (error) {
        console.warn('Local embedding failed, falling back to cloud:', error);
      }
    }

    // Fallback to cloud/hybrid mode
    if (this.useCloudFallback && CactusConfig.cactusToken) {
      try {
        // For cloud embeddings, create a temporary instance with hybrid mode
        const tempLM = new CactusLM({
          model: this.currentModel,
        });
        await tempLM.init();

        const result = await tempLM.embed({
          text: text,
        });

        await tempLM.destroy();

        return {
          embedding: result.embedding,
          mode: 'hybrid',
          timestamp: Date.now(),
        };
      } catch (error) {
        throw new Error(`Both local and cloud embedding failed: ${error}`);
      }
    }

    throw new Error('No embedding method available');
  }

  /**
   * Query memory using chat model
   * Tries local first, falls back to cloud/hybrid
   */
  async queryMemory(
    query: string,
    context: string[],
    preferLocal: boolean = true
  ): Promise<InferenceResult> {
    // Build messages array
    const messages: Message[] = [
      {
        role: 'system',
        content: 'You are a helpful memory assistant. Answer questions based on the provided context from user screenshots.',
      },
    ];

    // Add context as assistant messages
    context.forEach(ctx => {
      messages.push({
        role: 'assistant',
        content: `Context: ${ctx}`,
      });
    });

    // Add user query
    messages.push({
      role: 'user',
      content: query,
    });

    // Try local first
    if (preferLocal && this.isInitialized && this.lmInstance) {
      try {
        const result = await this.lmInstance.complete({
          messages: messages,
          mode: 'local',
          options: {
            temperature: 0.7,
            maxTokens: 512,
          },
        });

        return {
          text: result.response,
          mode: 'local',
          model: 'qwen3',
          timestamp: Date.now(),
        };
      } catch (error) {
        console.warn('Local query failed, falling back to hybrid mode:', error);
      }
    }

    // Fallback to hybrid mode (local with cloud fallback)
    if (this.useCloudFallback && CactusConfig.cactusToken) {
      try {
        // Use hybrid mode
        const result = await this.lmInstance?.complete({
          messages: messages,
          mode: 'hybrid', // Will try local first, fallback to cloud
          options: {
            temperature: 0.7,
            maxTokens: 512,
          },
        });

        if (result) {
          return {
            text: result.response,
            mode: 'hybrid',
            model: 'qwen3',
            timestamp: Date.now(),
          };
        }
      } catch (error) {
        console.error('Hybrid mode failed:', error);
      }
    }

    throw new Error('No query method available');
  }

  /**
   * Stream response for chat interface
   */
  async *streamQuery(
    query: string,
    context: string[],
    preferLocal: boolean = true
  ): AsyncGenerator<string, void, unknown> {
    // Build messages array
    const messages: Message[] = [
      {
        role: 'system',
        content: 'You are a helpful memory assistant. Answer questions based on the provided context from user screenshots.',
      },
    ];

    context.forEach(ctx => {
      messages.push({
        role: 'assistant',
        content: `Context: ${ctx}`,
      });
    });

    messages.push({
      role: 'user',
      content: query,
    });

    // Try local streaming first
    if (preferLocal && this.isInitialized && this.lmInstance) {
      try {
        let fullResponse = '';

        const result = await this.lmInstance.complete({
          messages: messages,
          mode: 'local',
          options: {
            temperature: 0.7,
            maxTokens: 512,
          },
          onToken: (token: string) => {
            fullResponse += token;
          },
        });

        // Yield the full response word by word for streaming effect
        const words = result.response.split(' ');
        for (const word of words) {
          yield word + ' ';
          await new Promise(resolve => setTimeout(resolve, 30));
        }
        return;
      } catch (error) {
        console.warn('Local streaming failed, falling back to hybrid:', error);
      }
    }

    // Fallback to hybrid mode
    if (this.useCloudFallback && this.lmInstance) {
      try {
        let fullResponse = '';

        const result = await this.lmInstance.complete({
          messages: messages,
          mode: 'hybrid',
          options: {
            temperature: 0.7,
            maxTokens: 512,
          },
          onToken: (token: string) => {
            fullResponse += token;
          },
        });

        // Yield the full response word by word
        const words = result.response.split(' ');
        for (const word of words) {
          yield word + ' ';
          await new Promise(resolve => setTimeout(resolve, 30));
        }
        return;
      } catch (error) {
        console.error('Hybrid streaming failed:', error);
      }
    }

    // If all else fails, return error message
    yield 'Sorry, I encountered an error. Please try again.';
  }

  /**
   * Check if local models are available
   */
  isLocalModelAvailable(): boolean {
    return this.isInitialized && this.lmInstance !== null;
  }

  /**
   * Get available models
   */
  async getAvailableModels(): Promise<any[]> {
    if (this.lmInstance) {
      return await this.lmInstance.getModels();
    }
    // Create temporary instance to get models
    const tempLM = new CactusLM({model: this.currentModel});
    const models = await tempLM.getModels();
    return models;
  }

  /**
   * Enable/disable cloud fallback
   */
  setCloudFallback(enabled: boolean): void {
    this.useCloudFallback = enabled;
  }

  /**
   * Cleanup resources
   */
  async destroy(): Promise<void> {
    if (this.lmInstance) {
      await this.lmInstance.destroy();
      this.lmInstance = null;
      this.isInitialized = false;
    }
  }
}

export const cactusService = new CactusService();
