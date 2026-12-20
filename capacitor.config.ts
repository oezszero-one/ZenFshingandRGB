export interface CapacitorConfigLite {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  backgroundColor?: string;
  plugins?: Record<string, Record<string, unknown>>;
}

const config: CapacitorConfigLite = {
  appId: 'com.zenrgbfishing.app',
  appName: '禪・光釣',
  webDir: 'dist',
  backgroundColor: '#020409',
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      backgroundColor: '#020409',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#020409',
      overlaysWebView: true,
    },
  },
};

export default config;
