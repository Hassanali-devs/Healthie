import Foundation
@preconcurrency import HealthKit
import WatchKit

/// What the phone last said about the run.
struct PhoneRun: Equatable {
  var status = "idle"
  var elapsedMs: Double = 0
  var receivedAt = Date()
  var distance = "0.00"
  var distanceUnit = "km"
  var pace = "--:--"
  var paceUnit = "/km"
  var part = ""
  var next = ""
  var partKey = ""
  var canSkip = false
  var prompt: String?

  var active: Bool { status == "active" }
  var paused: Bool { status == "paused" }
  var live: Bool { active || paused }

  /// The clock keeps ticking between the phone's updates.
  func elapsed(at now: Date) -> TimeInterval {
    let base = elapsedMs / 1000
    return active ? base + max(0, now.timeIntervalSince(receivedAt)) : base
  }
}

/// The Watch side of a run: a workout session for live heart rate, and the remote controls.
@MainActor
final class RunSession: NSObject, ObservableObject {
  static let shared = RunSession()

  @Published private(set) var recording = false
  @Published private(set) var heartBpm: Int?
  @Published private(set) var phone = PhoneRun()

  private let store = HKHealthStore()
  private var session: HKWorkoutSession?
  private var builder: HKLiveWorkoutBuilder?
  private var lastHeartSent = Date.distantPast
  private var pending: HKWorkoutConfiguration?

  override init() {
    super.init()
    PhoneLink.shared.onMessage = { [weak self] message in
      Task { @MainActor in self?.receive(message) }
    }
    PhoneLink.shared.activate()
  }

  func start(with configuration: HKWorkoutConfiguration) {
    guard session == nil, HKHealthStore.isHealthDataAvailable() else { return }
    let heart = HKQuantityType(.heartRate)
    let energy = HKQuantityType(.activeEnergyBurned)
    let distance = HKQuantityType(.distanceWalkingRunning)
    let share: Set<HKSampleType> = [HKObjectType.workoutType(), heart, energy, distance]
    let read: Set<HKObjectType> = [heart, energy, distance]
    pending = configuration
    store.requestAuthorization(toShare: share, read: read) { [weak self] granted, _ in
      Task { @MainActor in
        if granted { self?.begin() }
      }
    }
  }

  private func begin() {
    guard session == nil, let configuration = pending else { return }
    pending = nil
    do {
      let session = try HKWorkoutSession(healthStore: store, configuration: configuration)
      let builder = session.associatedWorkoutBuilder()
      builder.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: configuration)
      session.delegate = self
      builder.delegate = self
      self.session = session
      self.builder = builder
      let now = Date()
      session.startActivity(with: now)
      builder.beginCollection(withStart: now) { _, _ in }
      recording = true
      PhoneLink.shared.send(["type": "ready"])
    } catch {
      recording = false
    }
  }

  /// A tap on the Watch. The phone decides; the Watch follows its next update.
  func command(_ action: String) {
    WKInterfaceDevice.current().play(.click)
    PhoneLink.shared.send(["type": "command", "action": action])
  }

  private func receive(_ message: [String: Any]) {
    switch message["type"] as? String {
    case "state":
      apply(message)
    case "end":
      end()
    default:
      break
    }
  }

  private func apply(_ message: [String: Any]) {
    var next = PhoneRun()
    next.status = message["status"] as? String ?? "idle"
    next.elapsedMs = message["elapsedMs"] as? Double ?? 0
    next.receivedAt = Date()
    next.distance = message["distance"] as? String ?? "0.00"
    next.distanceUnit = message["distanceUnit"] as? String ?? "km"
    next.pace = message["pace"] as? String ?? "--:--"
    next.paceUnit = message["paceUnit"] as? String ?? "/km"
    next.part = message["part"] as? String ?? ""
    next.next = message["next"] as? String ?? ""
    next.partKey = message["partKey"] as? String ?? ""
    next.canSkip = message["canSkip"] as? Bool ?? false
    let prompt = message["prompt"] as? String
    next.prompt = (prompt?.isEmpty ?? true) ? nil : prompt

    let previous = phone
    phone = next
    // A tap on the wrist for a new part, and a stronger one when the phone asks a question.
    if previous.live, !next.partKey.isEmpty, next.partKey != previous.partKey {
      WKInterfaceDevice.current().play(.notification)
    }
    if let prompt = next.prompt, prompt != previous.prompt {
      WKInterfaceDevice.current().play(.retry)
    }
    if next.paused, session?.state == .running { session?.pause() }
    if next.active, session?.state == .paused { session?.resume() }
    if next.status == "finished" { end() }
  }

  /// Saves the workout to Apple Health with heart rate and energy, so it counts toward the Activity rings.
  private func end() {
    guard let session, let builder else { return }
    self.session = nil
    self.builder = nil
    recording = false
    session.end()
    builder.endCollection(withEnd: Date()) { _, _ in
      builder.finishWorkout { _, _ in }
    }
    WKInterfaceDevice.current().play(.success)
  }

  fileprivate func heart(_ bpm: Double) {
    heartBpm = Int(bpm.rounded())
    let now = Date()
    guard now.timeIntervalSince(lastHeartSent) >= 5 else { return }
    lastHeartSent = now
    PhoneLink.shared.send(["type": "heart", "bpm": bpm, "at": now.timeIntervalSince1970 * 1000])
  }
}

extension RunSession: HKWorkoutSessionDelegate {
  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {}

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
    Task { @MainActor in self.recording = false }
  }
}

extension RunSession: HKLiveWorkoutBuilderDelegate {
  nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

  nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
    let type = HKQuantityType(.heartRate)
    guard collectedTypes.contains(type), let quantity = workoutBuilder.statistics(for: type)?.mostRecentQuantity() else { return }
    let bpm = quantity.doubleValue(for: HKUnit.count().unitDivided(by: .minute()))
    Task { @MainActor in self.heart(bpm) }
  }
}
