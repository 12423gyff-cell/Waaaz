import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.voxelfury.nextgen',
  appName: 'Voxel Fury',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#0b1018',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
