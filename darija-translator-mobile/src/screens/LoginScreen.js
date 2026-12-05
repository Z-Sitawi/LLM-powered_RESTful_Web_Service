import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Band from '../components/Band';
import { Message, PrimaryButton } from '../components/ui';
import { basicAuth, getMe } from '../../config/api';
import { colors } from '../../assets/theme';

export default function LoginScreen({ initialMessage = null, onLoggedIn }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(initialMessage);
  const passwordRef = useRef(null);

  async function submit() {
    const user = username.trim();

    if (!user || !password) {
      setMessage({ text: 'Enter your username and password.', type: 'error' });
      return;
    }

    setLoading(true);
    setMessage({ text: 'Signing in…', type: 'info' });

    try {
      const authorization = basicAuth(user, password);
      const me = await getMe(authorization); // validates the credentials
      onLoggedIn({ authorization, username: me.username ?? user }); // this screen unmounts
    } catch (error) {
      setMessage({ text: error.message, type: 'error' });
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <Band title="Moroccan Darija Translator" tall />

        <View style={styles.form}>
          <Text style={styles.subtitle}>Sign in to start translating.</Text>

          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            placeholder="Your username"
            placeholderTextColor="#9c9488"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            editable={!loading}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            ref={passwordRef}
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            placeholderTextColor="#9c9488"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
            editable={!loading}
          />

          <View style={styles.gap}>
            <PrimaryButton title="Sign in" onPress={submit} loading={loading} />
          </View>

          <Message message={message} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.ivory },
  scroll: { flexGrow: 1 },
  form: { padding: 24, gap: 6 },
  subtitle: { color: colors.soft, fontSize: 15, marginBottom: 14 },
  label: { color: colors.soft, fontSize: 13, fontWeight: '700', marginTop: 8 },
  input: {
    marginTop: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: colors.black,
  },
  gap: { marginVertical: 18 },
});
