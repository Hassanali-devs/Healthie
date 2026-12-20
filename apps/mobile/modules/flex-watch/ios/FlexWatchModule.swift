import ExpoModulesCore

public class FlexWatchModule: Module {
  private lazy var link = WatchLink { [weak self] message in
    self?.sendEvent("onWatchMessage", message)
  }

  public func definition() -> ModuleDefinition {
    Name("FlexWatch")

    Events("onWatchMessage")

    Function("activate") {
      self.link.activate()
    }

    Function("status") { () -> [String: Bool] in
      self.link.status
    }

    Function("send") { (message: [String: Any]) in
      self.link.send(message)
    }
  }
}
