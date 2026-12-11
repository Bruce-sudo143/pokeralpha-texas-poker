import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pokeralpha.trainer',
  appName: 'PokerAlpha',
  webDir: 'dist',
  android: {
    backgroundColor: '#0b101b',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b101b',
    },
  },
};

export default config;
