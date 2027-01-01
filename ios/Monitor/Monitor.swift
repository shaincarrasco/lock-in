import DeviceActivity
import Foundation

/// iOS wakes this with Lock closed. Every call does the same thing: make the phone match the plan.
final class Monitor: DeviceActivityMonitor {
    override func intervalDidStart(for activity: DeviceActivityName) {
        super.intervalDidStart(for: activity)
        // It can come a moment early, and a moment early would read as still open.
        Gate.apply(.now.addingTimeInterval(2))
    }
    override func intervalWillEndWarning(for activity: DeviceActivityName) {
        super.intervalWillEndWarning(for: activity)
        Gate.apply()
    }
    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)
        Gate.apply(.now.addingTimeInterval(2))
    }
}
