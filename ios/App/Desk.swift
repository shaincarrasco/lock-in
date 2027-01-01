import FamilyControls
import SwiftUI
import UserNotifications
import WebKit

/// Everything the page can ask for (`src/lib/native.ts`). Each ask is answered with how things are now.
@MainActor @Observable
final class Desk: NSObject, WKScriptMessageHandlerWithReply {
    weak var web: WKWebView?
    var picking = false
    var picked = Gate.picked
    @ObservationIgnored private var why: String?
    @ObservationIgnored private var waiting: CheckedContinuation<Void, Never>?
    private let bell = UNUserNotificationCenter.current()

    func userContentController(_: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        guard message.frameInfo.securityOrigin.protocol == Files.scheme, let ask = message.body as? [String: Any] else { return (nil, "no") }
        await handle(ask)
        if ask["act"] as? String == "status" { await look() }
        return (await status(), nil)
    }

    private func handle(_ ask: [String: Any]) async {
        switch ask["act"] as? String {
        case "waits":
            let list = (ask["list"] as? [[Double]] ?? []).prefix(8)
            Gate.plan.waits = list.filter { $0.count == 2 && $0[0] < $0[1] }
            await settle()
        case "block": await turn(ask["on"] as? Bool ?? false)
        case "pick": await pick()
        case "nags": await nag(ask["list"] as? [[String: Any]] ?? [])
        case "notify": _ = try? await bell.requestAuthorization(options: [.alert, .sound, .badge])
        case "badge": try? await bell.setBadgeCount(ask["count"] as? Int ?? 0)
        case "keep": if let text = ask["text"] as? String { Kept.save(text) }
        case "buzz": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "settings": if let url = URL(string: UIApplication.openSettingsURLString) { await UIApplication.shared.open(url) }
        default: break
        }
    }

    /// What iOS said last about Screen Time. Asking can stall for a minute, so it never happens on the main thread, and only once at a time.
    @ObservationIgnored private var access: AuthorizationStatus?
    @ObservationIgnored private var looking: Task<AuthorizationStatus, Never>?
    private var allowed: Bool { access == .approved }

    private func look() async {
        let task = looking ?? Task.detached { AuthorizationCenter.shared.authorizationStatus }
        looking = task
        access = await task.value
        looking = nil
    }
    private func settle() async {
        if access == nil { await look() }
        follow()
    }

    private func turn(_ on: Bool) async {
        why = nil
        await look()
        if on, !allowed {
            do {
                try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
                access = .approved
            } catch {
                if case FamilyControlsError.authorizationCanceled = error { why = nil } else {
                    why = "Your phone did not allow this. Screen Time has to be on, and a child's phone needs a parent to allow it."
                }
                return
            }
        }
        Gate.plan.on = on
        follow()
    }

    private func follow() {
        guard allowed else { return }
        Gate.apply()
        do { try Gate.schedule() } catch { why = "Your phone did not start the lock. Turn it off and on again." }
    }

    private func pick() async {
        if access == nil { await look() }
        guard allowed, waiting == nil else { return }
        picked = Gate.picked
        picking = true
        await withCheckedContinuation { waiting = $0 }
    }
    func donePicking() {
        Gate.picked = picked
        follow()
        waiting?.resume()
        waiting = nil
    }

    private func nag(_ list: [[String: Any]]) async {
        let old = await bell.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix("nag-") }
        bell.removePendingNotificationRequests(withIdentifiers: old)
        for one in list.prefix(60) {
            guard let at = one["at"] as? Double, let title = one["title"] as? String, let body = one["body"] as? String else { continue }
            let seconds = at / 1000 - Date.now.timeIntervalSince1970
            guard seconds > 1 else { continue }
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = body
            content.sound = .default
            content.threadIdentifier = "nag"
            content.badge = (one["count"] as? Int).map(NSNumber.init)
            try? await bell.add(.init(identifier: "nag-\(Int(at))", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)))
        }
    }

    private func status() async -> [String: Any] {
        let notify = switch await bell.notificationSettings().authorizationStatus {
        case .notDetermined: "unasked"
        case .denied: "no"
        default: "yes"
        }
        let screen = switch access {
        case .approved: "yes"
        case .denied: "no"
        default: "unasked"
        }
        let now = Gate.picked
        var out: [String: Any] = [
            "on": Gate.plan.on && allowed,
            "picked": now.applicationTokens.count + now.categoryTokens.count + now.webDomainTokens.count,
            "allowed": screen, "notify": notify,
        ]
        if let why { out["why"] = why }
        return out
    }

    /// Back in front: old reminders go, and someone who came from a locked app lands on the page about it.
    func awake() {
        bell.removeAllDeliveredNotifications()
        Task {
            await look()
            follow()
        }
        let knocked = Gate.knocked.map { $0.timeIntervalSinceNow > -120 } ?? false
        if knocked { Gate.knocked = nil }
        web?.evaluateJavaScript("\(knocked ? "location.hash='/first';" : "")window.dispatchEvent(new Event('lock-awake'))")
    }
}
