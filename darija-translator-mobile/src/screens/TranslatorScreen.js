import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Band from '../components/Band';
import { ChipButton, Message, PrimaryButton } from '../components/ui';
import { AuthError, MAX_TEXT_LENGTH, translate } from '../../config/api';
import { colors } from '../../assets/theme';

const hasArabic = (text) => /[\u0600-\u06FF]/.test(text);

// Prefer a Moroccan Arabic voice, then any Arabic voice.
// What exists depends on the phone's installed text-to-speech voices.
async function pickSpeechLanguage() {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const lang = (v) => (v.language || '').toLowerCase().replace('_', '-');
    const voice = voices.find((v) => lang(v).startsWith('ar-ma')) ?? voices.find((v) => lang(v).startsWith('ar'));
    return voice?.language ?? 'ar-MA';
  } catch {
    return 'ar-MA';
  }
}

export default function TranslatorScreen({ session, initialMessage = null, onLogout, onSessionExpired }) {
  const insets = useSafeAreaInsets();

  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(initialMessage);
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      Speech.stop();
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    Speech.stop();
    setSpeaking(false);
  }, []);

  async function runTranslation() {
    const input = text.trim();

    if (!input) {
      setMessage({ text: 'Type or paste some text first.', type: 'error' });
      return;
    }

    stopSpeaking();
    setResult('');
    setMessage(null);
    setLoading(true);

    try {
      const output = await translate(session.authorization, input);
      if (!mounted.current) return;
      setResult(output); // the speak button appears only now
      setMessage({ text: 'Translation ready.', type: 'success' });
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof AuthError) {
        onSessionExpired();
        return;
      }
      setMessage({ text: error.message, type: 'error' });
    } finally {
      if (mounted.current) setLoading(false);
    }
  }

  async function toggleSpeech() {
    if (speaking) {
      stopSpeaking();
      return;
    }

    const language = await pickSpeechLanguage();
    Speech.speak(result, {
      language,
      rate: 0.9,
      onStart: () => setSpeaking(true),
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  }

  async function copyResult() {
    await Clipboard.setStringAsync(result);
    setCopied(true);
    setTimeout(() => mounted.current && setCopied(false), 1500);
  }

  async function pasteText() {
    const pasted = await Clipboard.getStringAsync();
    if (pasted) {
      setText(pasted.slice(0, MAX_TEXT_LENGTH));
      setResult('');
      setMessage(null);
    }
  }

  const rtl = hasArabic(result);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Band
        title="Darija Translator"
        right={
          <Pressable onPress={onLogout} accessibilityRole="button" style={styles.logout}>
            <Text style={styles.logoutText}>Log out</Text>
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Source */}
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Original text</Text>
          <Text style={styles.counter}>
            {text.length} / {MAX_TEXT_LENGTH}
          </Text>
        </View>
        <View style={styles.card}>
          <TextInput
            style={styles.source}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={MAX_TEXT_LENGTH}
            placeholder="Type or paste text in any language"
            placeholderTextColor="#9c9488"
            textAlignVertical="top"
            editable={!loading}
          />
          <View style={styles.sourceActions}>
            <ChipButton
              title="Paste"
              onPress={pasteText}
              icon={<Ionicons name="clipboard-outline" size={15} color={colors.black} />}
            />
            {text.length > 0 && (
              <ChipButton
                title="Clear"
                onPress={() => {
                  setText('');
                  setResult('');
                  setMessage(null);
                  stopSpeaking();
                }}
                icon={<Ionicons name="close-circle-outline" size={15} color={colors.black} />}
              />
            )}
          </View>
        </View>

        <View style={styles.gap}>
          <PrimaryButton title="Translate to Darija" onPress={runTranslation} loading={loading} />
        </View>

        {/* Result */}
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Darija translation</Text>

          {result !== '' && (
            <View style={styles.resultActions}>
              <ChipButton title={copied ? 'Copied' : 'Copy'} onPress={copyResult} />
              <Pressable
                onPress={toggleSpeech}
                accessibilityRole="button"
                accessibilityLabel={speaking ? 'Stop' : 'Listen to pronunciation'}
                style={({ pressed }) => [
                  styles.speak,
                  speaking && styles.speakActive,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Ionicons name={speaking ? 'stop' : 'volume-high'} size={20} color={colors.white} />
              </Pressable>
            </View>
          )}
        </View>
        <View style={[styles.card, styles.resultCard]}>
          {result ? (
            <Text
              selectable
              style={[styles.resultText, rtl && { textAlign: 'right', writingDirection: 'rtl' }]}
            >
              {result}
            </Text>
          ) : (
            <Text style={styles.placeholder}>Your translation appears here</Text>
          )}
        </View>

        <View style={styles.gap}>
          <Message message={message} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.ivory },
  scroll: { padding: 18, paddingTop: 14 },
  logout: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  logoutText: { color: colors.white, fontSize: 13, fontWeight: '600' },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  cardTitle: { color: colors.soft, fontSize: 13, fontWeight: '700' },
  counter: { color: colors.soft, fontSize: 12 },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    overflow: 'hidden',
  },
  source: {
    minHeight: 130,
    paddingHorizontal: 14,
    paddingTop: 12,
    fontSize: 16,
    lineHeight: 24,
    color: colors.black,
  },
  sourceActions: { flexDirection: 'row', gap: 8, padding: 10 },
  gap: { marginVertical: 14 },
  resultCard: { backgroundColor: colors.resultBg, borderColor: colors.gold, borderWidth: 1.5, minHeight: 130 },
  resultText: { padding: 16, fontSize: 21, lineHeight: 34, color: colors.black },
  placeholder: { padding: 16, fontSize: 15, color: '#9c9488' },
  resultActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  speak: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.green,
    borderWidth: 2,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakActive: { backgroundColor: colors.red },
});
