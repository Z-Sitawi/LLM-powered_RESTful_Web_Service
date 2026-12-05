import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import LoginScreen from './src/screens/LoginScreen';
import TranslatorScreen from './src/screens/TranslatorScreen';
import { clearSession, loadSession, saveSession } from './src/storage/storage';
import { colors } from './assets/theme';

export default function App() {
  const [session, setSession] = useState(null); // { authorization, username } | null
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState(null); // message shown on the next screen

  // Restore a previous login.
  useEffect(() => {
    loadSession()
      .then(setSession)
      .finally(() => setReady(true));
  }, []);

  async function handleLoggedIn(newSession) {
    await saveSession(newSession);
    setNotice({ text: `Welcome, ${newSession.username}!`, type: 'success' });
    setSession(newSession);
  }

  async function signOut(text, type) {
    await clearSession();
    setNotice({ text, type });
    setSession(null);
  }

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.ivory }} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {session ? (
        <TranslatorScreen
          session={session}
          initialMessage={notice}
          onLogout={() => signOut('Logged out.', 'info')}
          onSessionExpired={() => signOut('Session expired. Please sign in again.', 'error')}
        />
      ) : (
        <LoginScreen initialMessage={notice} onLoggedIn={handleLoggedIn} />
      )}
    </SafeAreaProvider>
  );
}
