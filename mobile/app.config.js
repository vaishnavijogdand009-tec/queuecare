
// Dynamic Expo config so the Google Maps key comes from the environment.
const mapsKey = process.env.GOOGLE_MAPS_API_KEY || '';
const easProjectId =
  process.env.EAS_PROJECT_ID ||
  'cab400ae-e84e-4e93-bef3-f8a598dce539';

module.exports = {
  expo: {
    name: 'QueueCare',
    slug: 'queuecare',
    version: '1.0.0',
    orientation: 'portrait',
    scheme: 'queuecare',
    userInterfaceStyle: 'light',
    newArchEnabled: true,

    // App Icon
    icon: './assets/images/icon.png',

    ios: {
      supportsTablet: false,
      bundleIdentifier: 'com.queuecare.app',
      config: { googleMapsApiKey: mapsKey },
      infoPlist: {
        LSApplicationQueriesSchemes: ['comgooglemaps'],
        NSLocationWhenInUseUsageDescription:
          'QueueCare uses your location only while the app is open, to show providers near you.',
        NSPhotoLibraryUsageDescription:
          'QueueCare needs photo access so providers can upload organisation and service images.',
      },
    },

    android: {
      package: 'com.queuecare.app',

      // Android App Icon
      adaptiveIcon: {
        foregroundImage: './assets/images/icon.png',
        backgroundColor: '#FFFFFF',
      },

      config: {
        googleMaps: { apiKey: mapsKey },
      },

      permissions: [
        'ACCESS_FINE_LOCATION',
        'ACCESS_COARSE_LOCATION',
      ],

      googleServicesFile:
        process.env.GOOGLE_SERVICES_JSON || undefined,
    },

    plugins: [
      'expo-router',
      'expo-font',
      'expo-secure-store',
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'QueueCare uses your location only while the app is open, to show providers near you.',
        },
      ],
      ['expo-notifications', { color: '#0F766E' }],
      [
        'expo-image-picker',
        {
          photosPermission:
            'QueueCare needs photo access so providers can upload images.',
        },
      ],
    ],

    experiments: {},

    extra: {
      eas: {
        projectId: easProjectId || undefined,
      },
    },
  },
};
