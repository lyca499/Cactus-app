/**
 * Screenshot Watcher Service
 * Monitors device for new screenshots and triggers processing
 */

import {Platform, PermissionsAndroid} from 'react-native';
import RNFS from 'react-native-fs';
import {request, PERMISSIONS, RESULTS} from 'react-native-permissions';
import {cactusService} from './cactusService';
import {memoryStorage} from './memoryStorage';

export interface ScreenshotMemory {
  id: string;
  imagePath: string;
  extractedText: string;
  timestamp: number;
  processedLocally: boolean;
  embedding?: number[];
}

class ScreenshotWatcher {
  private watchInterval: NodeJS.Timeout | null = null;
  private lastChecked: number = Date.now();
  private screenshotPaths: Set<string> = new Set();
  private isWatching: boolean = false;

  /**
   * Request necessary permissions for screenshot access
   */
  async requestPermissions(): Promise<boolean> {
    try {
      if (Platform.OS === 'android') {
        // Request storage permission for Android
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
          {
            title: 'Screenshot Access',
            message: 'This app needs access to your screenshots to extract memory.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );

        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          console.warn('Storage permission denied');
          return false;
        }

        // Android 13+ requires READ_MEDIA_IMAGES
        if (Platform.Version >= 33) {
          const mediaGranted = await request(PERMISSIONS.ANDROID.READ_MEDIA_IMAGES);
          return mediaGranted === RESULTS.GRANTED;
        }
      } else if (Platform.OS === 'ios') {
        // Request photo library permission for iOS
        const result = await request(PERMISSIONS.IOS.PHOTO_LIBRARY);
        return result === RESULTS.GRANTED;
      }

      return true;
    } catch (error) {
      console.error('Permission request failed:', error);
      return false;
    }
  }

  /**
   * Get screenshot directory path based on platform
   */
  private getScreenshotDirectory(): string {
    if (Platform.OS === 'android') {
      // Common Android screenshot paths
      return `${RNFS.PicturesDirectoryPath}/Screenshots`;
    } else {
      // iOS screenshots are in Photos app, need different approach
      return `${RNFS.DocumentDirectoryPath}/Screenshots`;
    }
  }

  /**
   * Scan for new screenshots
   */
  private async scanForScreenshots(): Promise<string[]> {
    try {
      const screenshotDir = this.getScreenshotDirectory();
      const exists = await RNFS.exists(screenshotDir);

      if (!exists) {
        console.warn('Screenshot directory does not exist:', screenshotDir);
        return [];
      }

      const files = await RNFS.readDir(screenshotDir);
      const newScreenshots: string[] = [];

      for (const file of files) {
        // Filter for image files
        if (
          file.isFile() &&
          (file.name.toLowerCase().endsWith('.png') ||
            file.name.toLowerCase().endsWith('.jpg') ||
            file.name.toLowerCase().endsWith('.jpeg'))
        ) {
          // Check if it's a new screenshot (created after last check)
          const stats = await RNFS.stat(file.path);
          const modifiedTime = stats.mtime || stats.ctime;

          if (
            modifiedTime > this.lastChecked &&
            !this.screenshotPaths.has(file.path)
          ) {
            newScreenshots.push(file.path);
            this.screenshotPaths.add(file.path);
          }
        }
      }

      return newScreenshots;
    } catch (error) {
      console.error('Error scanning for screenshots:', error);
      return [];
    }
  }

  /**
   * Process a new screenshot: extract text and store in memory
   */
  private async processScreenshot(imagePath: string): Promise<ScreenshotMemory> {
    try {
      console.log('Processing screenshot:', imagePath);

      // Extract text using OCR/Vision model
      const ocrResult = await cactusService.extractTextFromImage(
        imagePath,
        true // prefer local
      );

      // Generate embedding for the extracted text
      const embeddingResult = await cactusService.generateEmbedding(
        ocrResult.text,
        true // prefer local
      );

      // Create memory item
      const memory: ScreenshotMemory = {
        id: `screenshot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        imagePath,
        extractedText: ocrResult.text,
        timestamp: Date.now(),
        processedLocally: ocrResult.mode === 'local',
        embedding: embeddingResult.embedding,
      };

      // Store in memory storage
      await memoryStorage.addMemory(memory);

      console.log('Screenshot processed:', memory.id);
      return memory;
    } catch (error) {
      console.error('Error processing screenshot:', error);
      throw error;
    }
  }

  /**
   * Start watching for new screenshots
   */
  async startWatching(intervalMs: number = 5000): Promise<void> {
    if (this.isWatching) {
      console.warn('Screenshot watcher already running');
      return;
    }

    // Request permissions first
    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      throw new Error('Screenshot access permission denied');
    }

    this.isWatching = true;
    this.lastChecked = Date.now();

    // Initial scan
    const initialScreenshots = await this.scanForScreenshots();
    for (const screenshot of initialScreenshots) {
      this.processScreenshot(screenshot).catch(console.error);
    }

    // Set up periodic scanning
    this.watchInterval = setInterval(async () => {
      const newScreenshots = await this.scanForScreenshots();
      for (const screenshot of newScreenshots) {
        this.processScreenshot(screenshot).catch(console.error);
      }
      this.lastChecked = Date.now();
    }, intervalMs);

    console.log('Screenshot watcher started');
  }

  /**
   * Stop watching for screenshots
   */
  stopWatching(): void {
    if (this.watchInterval) {
      clearInterval(this.watchInterval);
      this.watchInterval = null;
    }
    this.isWatching = false;
    console.log('Screenshot watcher stopped');
  }

  /**
   * Manually process a screenshot (for testing or manual selection)
   */
  async processManualScreenshot(imagePath: string): Promise<ScreenshotMemory> {
    return this.processScreenshot(imagePath);
  }

  /**
   * Check if watcher is active
   */
  isActive(): boolean {
    return this.isWatching;
  }
}

export const screenshotWatcher = new ScreenshotWatcher();

