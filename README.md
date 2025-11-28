# Cactus Memory App

A React Native mobile app that automatically extracts memory from screenshots using the Cactus SDK. The app uses local OCR/vision models (Liquid/Smol) and stores embeddings in local memory (Qwen3 or Cactus embedding model) for querying.

## Features

- **Automatic Screenshot Detection**: Background watcher monitors device for new screenshots
- **Local OCR Processing**: Extracts text from screenshots using local vision models (Liquid/Smol)
- **Embedding Storage**: Stores text embeddings using Qwen3 or Cactus embedding models
- **Chat Interface**: Query your screenshot memories with streaming responses
- **Local/Cloud Routing**: Shows whether each response was processed locally or routed to cloud
- **Clean UI**: Simple, modern interface with Home and Chat screens

## Tech Stack

- **React Native** 0.73.0
- **Cactus SDK** - For local and cloud model inference
- **React Navigation** - For screen routing
- **AsyncStorage** - For local memory persistence
- **React Native FS** - For file system access
- **React Native Permissions** - For screenshot access permissions

## Setup

### Prerequisites

- Node.js >= 18
- React Native development environment set up
- Android Studio (for Android) or Xcode (for iOS)

### Installation

1. Install dependencies:
```bash
npm install
```

2. For iOS (if developing on macOS):
```bash
cd ios && pod install && cd ..
```

3. Start Metro bundler:
```bash
npm start
```

4. Run on Android:
```bash
npm run android
```

5. Run on iOS:
```bash
npm run ios
```

## Project Structure

```
Cactus-app/
├── src/
│   ├── screens/
│   │   ├── HomeScreen.tsx      # Displays screenshot memories
│   │   └── ChatScreen.tsx       # Chat interface for querying
│   ├── services/
│   │   ├── cactusService.ts     # Cactus SDK integration
│   │   ├── screenshotWatcher.ts # Screenshot detection service
│   │   └── memoryStorage.ts     # Memory storage and retrieval
│   ├── components/              # Reusable UI components
│   └── utils/                   # Utility functions
├── App.tsx                      # Main app component
├── index.js                     # App entry point
└── package.json
```

## Cactus SDK Integration

The app uses the official `cactus-react-native` package. The integration is already implemented in `src/services/cactusService.ts`.

### Package Installation

The package is already listed in `package.json`:
```json
"cactus-react-native": "^1.2.0"
```

After running `npm install`, the Cactus SDK will be available.

### Configuration (Optional)

To enable cloud fallback (hybrid mode), add your Cactus token in `App.tsx`:

```typescript
cactusService.configure(
  'your-cactus-token-here', // For hybrid mode (cloud fallback)
  'your-telemetry-token-here' // For telemetry (optional)
);
```

### Model Selection

The default model is `qwen2.5-3b-instruct-q4_k_m`. To use a different model:

```typescript
await cactusService.initializeLocalModels('your-model-name');
```

Available models can be checked:
```typescript
const models = await cactusService.getAvailableModels();
```

### How It Works

- **Local Inference**: Uses `CactusLM` class for on-device model inference
- **Hybrid Mode**: Automatically falls back to cloud if local fails (requires Cactus token)
- **Model Download**: Automatically downloads models on first use
- **Streaming**: Supports token-by-token streaming for chat responses

The service handles:
- Model initialization and downloading
- Text embeddings via `embed()`
- Image embeddings via `imageEmbed()` (for vision/OCR)
- Chat completion via `complete()` with streaming support

## Permissions

The app requires the following permissions:

- **Android**: `READ_EXTERNAL_STORAGE` or `READ_MEDIA_IMAGES` (Android 13+)
- **iOS**: `PHOTO_LIBRARY` access

Permissions are requested automatically when the screenshot watcher starts.

## Features in Detail

### Screenshot Watcher

- Monitors device screenshot directory
- Automatically processes new screenshots
- Extracts text using OCR/Vision models
- Generates embeddings and stores in memory

### Memory Storage

- Stores up to 1000 memories locally
- Automatic cleanup of oldest memories
- Supports text search and semantic search (embeddings)
- Persists to AsyncStorage

### Chat Interface

- Streaming responses for better UX
- Shows local vs cloud processing mode
- Searches relevant memories for context
- Clean, modern chat UI

## Development Notes

### Adding New Models

To add support for additional Cactus models:

1. Add model type to `ModelType` in `cactusService.ts`
2. Update `initializeLocalModels()` to load the new model
3. Add inference methods as needed

### Customizing UI

The app uses React Native StyleSheet for styling. To customize:

- Update styles in individual screen files
- Modify color scheme in `styles` objects
- Adjust layout in component JSX

### Testing

Currently, the app uses placeholder responses. To test with real Cactus SDK:

1. Install and configure Cactus SDK
2. Update service methods with actual SDK calls
3. Test with real screenshots

## Troubleshooting

### Screenshot Watcher Not Working

- Check permissions are granted
- Verify screenshot directory path is correct for your device
- Check console logs for errors

### Models Not Loading

- Ensure Cactus SDK is properly installed
- Check model files are available locally
- Verify SDK initialization in `cactusService.ts`

### Memory Not Persisting

- Check AsyncStorage is working
- Verify storage key is correct
- Check for storage quota limits

## License

MIT

## Contributing

This is a sample implementation. Feel free to extend and customize for your needs.

