@preconcurrency import HealthKit
import SwiftUI
import WatchKit

/// The phone opens the Watch app with a workout configuration when a run starts.
final class FlexWatchDelegate: NSObject, WKApplicationDelegate {
  func handle(_ workoutConfiguration: HKWorkoutConfiguration) {
    Task { @MainActor in RunSession.shared.start(with: workoutConfiguration) }
  }
}

@main
struct FlexWatchApp: App {
  @WKApplicationDelegateAdaptor(FlexWatchDelegate.self) private var delegate
  @StateObject private var run = RunSession.shared

  var body: some Scene {
    WindowGroup {
      RunView().environmentObject(run)
    }
  }
}
