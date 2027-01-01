module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Reanimated 4 split the worklet plugin into the standalone
    // `react-native-worklets` package — the old path throws "Cannot find
    // module 'react-native-worklets/plugin'" at babel load time.
    plugins: ['react-native-worklets/plugin'],
  };
};
