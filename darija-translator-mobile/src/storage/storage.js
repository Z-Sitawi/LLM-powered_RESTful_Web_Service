import * as SecureStore from 'expo-secure-store';

// Credentials live in the iOS Keychain / Android Keystore.
const KEY = 'darija_session';

export async function loadSession() {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveSession(session) {
  try {
    await SecureStore.setItemAsync(KEY, JSON.stringify(session));
  } catch {
    /* the user simply has to sign in again next time */
  }
}

export async function clearSession() {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    /* nothing to clear */
  }
}