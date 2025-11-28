# Quick Setup Guide

## Installation Steps

1. **Navigate to the app directory:**
```bash
cd Cactus-app
```

2. **Install dependencies:**
```bash
npm install
```

3. **For iOS (macOS only):**
```bash
cd ios && pod install && cd ..
```

4. **Start Metro bundler:**
```bash
npm start
```

5. **Run on device/emulator:**

   **Android:**
   ```bash
   npm run android
   ```
   (Make sure Android Studio is set up with an emulator or device connected)

   **iOS:**
   ```bash
   npm run ios
   ```
   (Requires macOS with Xcode installed)

## First Run

1. The app will initialize and download the default model (`qwen2.5-3b-instruct-q4_k_m`) on first launch
2. Grant screenshot permissions when prompted
3. The app will start monitoring for new screenshots automatically

## Optional: Enable Cloud Fallback

To enable hybrid mode (local with cloud fallback), edit `App.tsx` and uncomment:

```typescript
cactusService.configure(
  'your-cactus-token-here',
  'your-telemetry-token-here' // optional
);
```

Get your tokens from: https://cactuscompute.com

## Troubleshooting

### "Module not found" errors
- Make sure you're in the `Cactus-app` directory
- Run `npm install` again
- Clear Metro cache: `npm start -- --reset-cache`

### Android build errors
- Make sure Android SDK is properly configured
- Check that `ANDROID_HOME` environment variable is set
- Try: `cd android && ./gradlew clean && cd ..`

### iOS build errors
- Run `pod install` in the `ios` directory
- Make sure Xcode command line tools are installed: `xcode-select --install`

### Model download issues
- Check internet connection (models are downloaded on first use)
- Models can be large (several GB), ensure sufficient storage space

