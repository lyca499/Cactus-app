/**
 * Main App Component
 * Sets up navigation and initializes services
 */

import React, {useEffect, useState} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {StatusBar, View, Text, StyleSheet, ActivityIndicator} from 'react-native';
import {HomeScreen} from './src/screens/HomeScreen';
import {ChatScreen} from './src/screens/ChatScreen';
import {cactusService} from './src/services/cactusService';
import {memoryStorage} from './src/services/memoryStorage';
import {screenshotWatcher} from './src/services/screenshotWatcher';

const Tab = createBottomTabNavigator();

const App: React.FC = () => {
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      console.log('Initializing app...');

      // 0. Configure Cactus SDK (optional - add your tokens here)
      // cactusService.configure(
      //   'your-cactus-token-here', // For hybrid mode (cloud fallback)
      //   'your-telemetry-token-here' // For telemetry (optional)
      // );

      // 1. Initialize memory storage
      await memoryStorage.initialize();
      console.log('Memory storage initialized');

      // 2. Initialize Cactus SDK and load local models
      await cactusService.initializeLocalModels();
      console.log('Cactus models initialized');

      // 3. Start screenshot watcher
      try {
        await screenshotWatcher.startWatching(5000); // Check every 5 seconds
        console.log('Screenshot watcher started');
      } catch (error) {
        console.warn('Screenshot watcher failed to start:', error);
        // Continue without watcher - user can manually process screenshots
      }

      setIsInitializing(false);
    } catch (error) {
      console.error('App initialization failed:', error);
      setInitError(error instanceof Error ? error.message : 'Unknown error');
      setIsInitializing(false);
    }
  };

  if (isInitializing) {
    return (
      <View style={styles.initContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.initText}>Initializing Cactus Memory...</Text>
        <Text style={styles.initSubtext}>Loading models and services</Text>
      </View>
    );
  }

  if (initError) {
    return (
      <View style={styles.initContainer}>
        <Text style={styles.errorText}>Initialization Error</Text>
        <Text style={styles.errorSubtext}>{initError}</Text>
        <Text style={styles.errorSubtext}>
          Some features may not be available
        </Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: '#4CAF50',
          tabBarInactiveTintColor: '#9E9E9E',
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            borderTopWidth: 1,
            borderTopColor: '#E0E0E0',
            height: 60,
            paddingBottom: 8,
            paddingTop: 8,
          },
          headerShown: false,
        }}>
        <Tab.Screen
          name="Home"
          component={HomeScreen}
          options={{
            tabBarLabel: 'Memories',
            tabBarIcon: ({color, size}) => (
              <View
                style={[
                  styles.tabIcon,
                  {backgroundColor: color, width: size, height: size},
                ]}
              />
            ),
          }}
        />
        <Tab.Screen
          name="Chat"
          component={ChatScreen}
          options={{
            tabBarLabel: 'Chat',
            tabBarIcon: ({color, size}) => (
              <View
                style={[
                  styles.tabIcon,
                  {backgroundColor: color, width: size, height: size},
                ]}
              />
            ),
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  initContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 40,
  },
  initText: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: '600',
    color: '#212121',
  },
  initSubtext: {
    marginTop: 8,
    fontSize: 14,
    color: '#757575',
  },
  errorText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F44336',
    marginBottom: 12,
  },
  errorSubtext: {
    fontSize: 14,
    color: '#757575',
    textAlign: 'center',
    marginBottom: 4,
  },
  tabIcon: {
    borderRadius: 4,
  },
});

export default App;

