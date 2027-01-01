import Foundation
import ManagedSettings
import UserNotifications

/// The two buttons on that screen.
final class Action: ShieldActionDelegate {
    override func handle(action: ShieldAction, for application: ApplicationToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
        answer(action, completionHandler)
    }
    override func handle(action: ShieldAction, for webDomain: WebDomainToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
        answer(action, completionHandler)
    }
    override func handle(action: ShieldAction, for category: ActivityCategoryToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
        answer(action, completionHandler)
    }

    private func answer(_ action: ShieldAction, _ done: @escaping (ShieldActionResponse) -> Void) {
        guard action == .primaryButtonPressed else { return done(.close) }
        Gate.knocked = .now
        if #available(iOS 26.5, *) { return done(.openParentalControlsApp) }
        // Before 26.5 nothing here may open an app, so a notification does it with one more tap.
        let content = UNMutableNotificationContent()
        content.title = "Workout first"
        content.body = "Tap to open Lock."
        content.sound = .default
        UNUserNotificationCenter.current().add(.init(identifier: "knock", content: content, trigger: nil)) { _ in done(.close) }
    }
}
