import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

/// When the picked apps wait. The page works it out (`src/lib/gate.ts`) and this keeps to it while Lock is closed.
struct Plan: Codable, Equatable {
    var on = false
    /// From and to, in milliseconds since 1970, at most a week ahead. After the last one everything is open.
    var waits: [[Double]] = []

    func waiting(_ now: Date) -> Bool {
        let ms = now.timeIntervalSince1970 * 1000
        return on && waits.contains { $0.count == 2 && $0[0] <= ms && ms < $0[1] }
    }

    /// The next time it locks later today, which is when minutes earned with push-ups run out.
    func again(after now: Date, calendar: Calendar = .current) -> Date? {
        guard on else { return nil }
        return waits.compactMap(\.first)
            .map { Date(timeIntervalSince1970: ($0 / 1000).rounded(.up)) }
            .filter { $0 > now && calendar.isDate($0, inSameDayAs: now) }
            .min()
    }
}

enum Gate {
    private static let store = ManagedSettingsStore(named: .init("lock"))
    static var folder: URL? {
        (Bundle.main.object(forInfoDictionaryKey: "LockGroup") as? String)
            .flatMap { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) }
    }

    static var plan: Plan {
        get { read("plan") ?? Plan() }
        set { write(newValue, "plan") }
    }
    static var picked: FamilyActivitySelection {
        get { read("picked") ?? FamilyActivitySelection() }
        set { write(newValue, "picked") }
    }
    /// Set by the lock screen of an app, so Lock opens on the right page.
    static var knocked: Date? {
        get { read("knocked") }
        set { write(newValue, "knocked") }
    }

    /// The wake-up that was asked for last, so the same one is not asked for twice.
    private static var planned: Date? {
        get { read("planned") }
        set { write(newValue, "planned") }
    }

    /// Makes the phone match the plan right now. Safe to call as often as anything happens.
    static func apply(_ now: Date = .now) {
        let picked = picked
        guard plan.waiting(now) else { return store.clearAllSettings() }
        store.shield.applications = picked.applicationTokens.isEmpty ? nil : picked.applicationTokens
        store.shield.applicationCategories = picked.categoryTokens.isEmpty ? nil : .specific(picked.categoryTokens)
        store.shield.webDomains = picked.webDomainTokens.isEmpty ? nil : picked.webDomainTokens
    }

    /// Asks iOS to wake the monitor at 4 AM and midnight every day, and when earned minutes run out.
    static func schedule(_ now: Date = .now) throws {
        let center = DeviceActivityCenter()
        guard plan.on else { return center.stopMonitoring() }
        if !center.activities.contains(.day) {
            try center.startMonitoring(.day, during: DeviceActivitySchedule(
                intervalStart: DateComponents(hour: 4, minute: 0, second: 0),
                intervalEnd: DateComponents(hour: 23, minute: 59, second: 59),
                repeats: true
            ))
        }
        guard let again = plan.again(after: now) else { return center.stopMonitoring([.again]) }
        // iOS refuses anything shorter than 15 minutes, so this starts when the minutes are up and ends 16 later.
        // The warning, 5 seconds after the start, is a second try in case the first is missed.
        let parts: Set<Calendar.Component> = [.hour, .minute, .second]
        let schedule = DeviceActivitySchedule(
            intervalStart: Calendar.current.dateComponents(parts, from: again),
            intervalEnd: Calendar.current.dateComponents(parts, from: again.addingTimeInterval(16 * 60)),
            repeats: false,
            warningTime: DateComponents(minute: 15, second: 55)
        )
        guard planned != again || !center.activities.contains(.again) else { return }
        try center.startMonitoring(.again, during: schedule)
        planned = again
    }

    private static func read<T: Decodable>(_ name: String) -> T? {
        guard let url = folder?.appending(path: name + ".json"), let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(T.self, from: data)
    }
    private static func write<T: Encodable>(_ value: T, _ name: String) {
        guard let url = folder?.appending(path: name + ".json"), let data = try? JSONEncoder().encode(value) else { return }
        // Readable while the phone is locked, because the monitor also runs then.
        try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}

extension DeviceActivityName {
    static let day = Self("day")
    static let again = Self("again")
}
