/**
 * Memory Storage Service
 * Manages local storage of screenshot memories and embeddings
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {ScreenshotMemory} from './screenshotWatcher';

const STORAGE_KEY = '@cactus_memory_storage';
const MAX_MEMORIES = 1000; // Limit stored memories

class MemoryStorage {
  private memories: Map<string, ScreenshotMemory> = new Map();

  /**
   * Initialize storage and load existing memories
   */
  async initialize(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        this.memories = new Map(data);
        console.log(`Loaded ${this.memories.size} memories from storage`);
      }
    } catch (error) {
      console.error('Failed to load memories:', error);
    }
  }

  /**
   * Add a new memory
   */
  async addMemory(memory: ScreenshotMemory): Promise<void> {
    this.memories.set(memory.id, memory);

    // Enforce max memories limit (remove oldest)
    if (this.memories.size > MAX_MEMORIES) {
      const sorted = Array.from(this.memories.values()).sort(
        (a, b) => a.timestamp - b.timestamp
      );
      const toRemove = sorted.slice(0, this.memories.size - MAX_MEMORIES);
      toRemove.forEach(m => this.memories.delete(m.id));
    }

    await this.persist();
  }

  /**
   * Get a memory by ID
   */
  getMemory(id: string): ScreenshotMemory | undefined {
    return this.memories.get(id);
  }

  /**
   * Get all memories, sorted by timestamp (newest first)
   */
  getAllMemories(): ScreenshotMemory[] {
    return Array.from(this.memories.values()).sort(
      (a, b) => b.timestamp - a.timestamp
    );
  }

  /**
   * Get recent memories (last N)
   */
  getRecentMemories(limit: number = 20): ScreenshotMemory[] {
    return this.getAllMemories().slice(0, limit);
  }

  /**
   * Search memories by text (simple text matching)
   * TODO: Implement semantic search using embeddings
   */
  searchMemories(query: string): ScreenshotMemory[] {
    const lowerQuery = query.toLowerCase();
    return this.getAllMemories().filter(memory =>
      memory.extractedText.toLowerCase().includes(lowerQuery)
    );
  }

  /**
   * Semantic search using embeddings
   * TODO: Implement cosine similarity search
   */
  async semanticSearch(
    queryEmbedding: number[],
    limit: number = 10
  ): Promise<ScreenshotMemory[]> {
    // Placeholder: simple text search for now
    // TODO: Calculate cosine similarity between queryEmbedding and memory.embedding
    // Return top N most similar memories

    return this.getAllMemories().slice(0, limit);
  }

  /**
   * Delete a memory
   */
  async deleteMemory(id: string): Promise<void> {
    this.memories.delete(id);
    await this.persist();
  }

  /**
   * Clear all memories
   */
  async clearAll(): Promise<void> {
    this.memories.clear();
    await this.persist();
  }

  /**
   * Get memory count
   */
  getCount(): number {
    return this.memories.size;
  }

  /**
   * Persist memories to AsyncStorage
   */
  private async persist(): Promise<void> {
    try {
      const data = Array.from(this.memories.entries());
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Failed to persist memories:', error);
    }
  }
}

export const memoryStorage = new MemoryStorage();

