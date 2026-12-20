/** The FLEX Watch app: live heart rate and wrist controls for a run started on the iPhone. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'watch',
  name: 'FLEXWatch',
  displayName: 'FLEX',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/flex/app-icons/ios/flex-default.png',
  colors: { $accent: '#C7FF32' },
  frameworks: ['SwiftUI', 'HealthKit', 'WatchConnectivity'],
  entitlements: {
    'com.apple.developer.healthkit': true,
    'com.apple.developer.healthkit.access': [],
  },
});
