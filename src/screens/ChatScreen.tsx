/**
 * Chat Screen
 * Allows user to query memory with streaming responses
 * Shows local vs cloud processing indicators
 */

import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {cactusService} from '../services/cactusService';
import {memoryStorage} from '../services/memoryStorage';
import {InferenceResult} from '../services/cactusService';

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  mode?: 'local' | 'cloud';
  timestamp: number;
  streaming?: boolean;
}

interface ChatScreenProps {
  navigation: any;
  route?: {
    params?: {
      initialQuery?: string;
    };
  };
}

export const ChatScreen: React.FC<ChatScreenProps> = ({navigation, route}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    // Set initial query if provided
    if (route?.params?.initialQuery) {
      setInputText(route.params.initialQuery);
    }
  }, [route]);

  useEffect(() => {
    // Scroll to bottom when new messages arrive
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({animated: true});
      }, 100);
    }
  }, [messages]);

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user_${Date.now()}`,
      text: inputText.trim(),
      isUser: true,
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsLoading(true);

    // Get relevant context from memory
    const relevantMemories = memoryStorage.searchMemories(inputText);
    const context = relevantMemories
      .slice(0, 5)
      .map(m => m.extractedText);

    // Create streaming response message
    const responseId = `response_${Date.now()}`;
    let responseText = '';
    let responseMode: 'local' | 'cloud' = 'local';

    try {
      // Stream the response
      for await (const chunk of cactusService.streamQuery(
        inputText,
        context,
        true // prefer local
      )) {
        responseText += chunk;

        // Update message with streaming text
        setMessages(prev => {
          const updated = [...prev];
          const responseIndex = updated.findIndex(m => m.id === responseId);
          if (responseIndex === -1) {
            // First chunk - create new message
            updated.push({
              id: responseId,
              text: responseText,
              isUser: false,
              mode: 'local', // Will be updated when complete
              timestamp: Date.now(),
              streaming: true,
            });
          } else {
            // Update existing message
            updated[responseIndex] = {
              ...updated[responseIndex],
              text: responseText,
              streaming: true,
            };
          }
          return updated;
        });
      }

      // Get final result to determine mode
      const finalResult = await cactusService.queryMemory(
        inputText,
        context,
        true
      );
      responseMode = finalResult.mode;

      // Update final message
      setMessages(prev => {
        const updated = [...prev];
        const responseIndex = updated.findIndex(m => m.id === responseId);
        if (responseIndex !== -1) {
          updated[responseIndex] = {
            ...updated[responseIndex],
            text: responseText || finalResult.text,
            mode: responseMode,
            streaming: false,
          };
        }
        return updated;
      });
    } catch (error) {
      console.error('Error querying memory:', error);
      setMessages(prev => [
        ...prev,
        {
          id: responseId,
          text: 'Sorry, I encountered an error. Please try again.',
          isUser: false,
          mode: 'cloud',
          timestamp: Date.now(),
          streaming: false,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderMessage = ({item}: {item: Message}) => (
    <View
      style={[
        styles.messageContainer,
        item.isUser ? styles.userMessage : styles.assistantMessage,
      ]}>
      <Text style={styles.messageText}>{item.text}</Text>
      {!item.isUser && (
        <View style={styles.messageFooter}>
          <View style={styles.modeIndicator}>
            <View
              style={[
                styles.modeDot,
                item.mode === 'local'
                  ? styles.modeDotLocal
                  : styles.modeDotCloud,
              ]}
            />
            <Text style={styles.modeText}>
              {item.mode === 'local' ? 'Processed locally' : 'Boost mode activated'}
            </Text>
            {item.streaming && (
              <ActivityIndicator
                size="small"
                color="#4CAF50"
                style={styles.streamingIndicator}
              />
            )}
          </View>
        </View>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Memory Chat</Text>
        <Text style={styles.headerSubtitle}>
          Query your screenshot memories
        </Text>
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.messagesList}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>
              Ask me anything about your screenshots
            </Text>
            <Text style={styles.emptySubtext}>
              I'll search through your memories and respond
            </Text>
          </View>
        }
      />

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Ask about your screenshots..."
          placeholderTextColor="#9E9E9E"
          multiline
          maxLength={500}
          editable={!isLoading}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!inputText.trim() || isLoading) && styles.sendButtonDisabled]}
          onPress={sendMessage}
          disabled={!inputText.trim() || isLoading}>
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.sendButtonText}>Send</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#757575',
  },
  messagesList: {
    padding: 16,
    paddingBottom: 8,
  },
  messageContainer: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  userMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#4CAF50',
  },
  assistantMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  messageText: {
    fontSize: 15,
    color: '#212121',
    lineHeight: 20,
  },
  messageFooter: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  modeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  modeDotLocal: {
    backgroundColor: '#4CAF50',
  },
  modeDotCloud: {
    backgroundColor: '#2196F3',
  },
  modeText: {
    fontSize: 11,
    color: '#757575',
    fontWeight: '500',
  },
  streamingIndicator: {
    marginLeft: 4,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
    color: '#212121',
  },
  sendButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#BDBDBD',
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    marginTop: 100,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#757575',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9E9E9E',
    textAlign: 'center',
  },
});

