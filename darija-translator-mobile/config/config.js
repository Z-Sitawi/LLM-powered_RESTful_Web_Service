import { Platform } from 'react-native';
import Constants from 'expo-constants';

const API_PATH = '/mini_llm_project-1.0-SNAPSHOT/api';
const API_PORT = 8080;

// In development the JS bundle is served by your computer, so the same address
// is where the API runs. This makes a real phone work without any setup.
function devServerHost() {
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  return hostUri ? hostUri.split(':')[0] : null;
}


const fallbackHost = Platform.OS === 'android' ? '10.0.2.2' : 'localhost'; // emulator / simulator

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${devServerHost() ?? fallbackHost}:${API_PORT}${API_PATH}`;
