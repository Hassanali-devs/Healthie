Pod::Spec.new do |s|
  s.name           = 'FlexWatch'
  s.version        = '1.0.0'
  s.summary        = 'Talks to the FLEX Watch app during a run'
  s.description    = 'Sends the run to the FLEX Watch app and passes back its heart rate and button taps.'
  s.license        = 'MIT'
  s.author         = 'FLEX'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'WatchConnectivity'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
