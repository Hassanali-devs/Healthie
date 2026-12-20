import Foundation
import WatchConnectivity

/// Messages to and from the iPhone. The phone is in charge of the run; the Watch reads the heart and acts as a remote.
final class PhoneLink: NSObject, WCSessionDelegate {
  static let shared = PhoneLink()

  var onMessage: (([String: Any]) -> Void)?

  func activate() {
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  /// Heart readings are only worth sending live. Taps on the controls are queued if the phone is out of reach.
  func send(_ message: [String: Any]) {
    let session = WCSession.default
    guard session.activationState == .activated else { return }
    if session.isReachable {
      session.sendMessage(message, replyHandler: nil) { _ in
        if message["type"] as? String == "command" { session.transferUserInfo(message) }
      }
    } else if message["type"] as? String == "command" {
      session.transferUserInfo(message)
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if activationState == .activated, !session.receivedApplicationContext.isEmpty {
      onMessage?(session.receivedApplicationContext)
    }
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    onMessage?(message)
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    onMessage?(applicationContext)
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    onMessage?(userInfo)
  }
}
