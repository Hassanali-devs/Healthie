import Foundation
import WatchConnectivity

/// The iPhone's side of the conversation with the FLEX Watch app.
final class WatchLink: NSObject, WCSessionDelegate {
  private let onMessage: ([String: Any]) -> Void

  init(onMessage: @escaping ([String: Any]) -> Void) {
    self.onMessage = onMessage
    super.init()
  }

  func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    if session.delegate !== self { session.delegate = self }
    if session.activationState != .activated { session.activate() }
  }

  var status: [String: Bool] {
    guard WCSession.isSupported() else { return ["paired": false, "installed": false, "reachable": false] }
    let session = WCSession.default
    let on = session.activationState == .activated
    return ["paired": on && session.isPaired, "installed": on && session.isWatchAppInstalled, "reachable": on && session.isReachable]
  }

  /// The latest run state is also kept as the application context, so a Watch that wakes up later sees it at once.
  func send(_ message: [String: Any]) {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
    let type = message["type"] as? String
    if type == "state" { try? session.updateApplicationContext(message) }
    if session.isReachable {
      session.sendMessage(message, replyHandler: nil, errorHandler: nil)
    } else if type == "end" {
      session.transferUserInfo(message)
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    // A different Watch was paired: listen to that one.
    session.activate()
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    onMessage(message)
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    onMessage(userInfo)
  }
}
