import FamilyControls
import SwiftUI
import UserNotifications

@main
struct LockApp: App {
    @UIApplicationDelegateAdaptor private var delegate: Delegate
    @Environment(\.scenePhase) private var phase
    @State private var desk = Desk()

    var body: some Scene {
        WindowGroup {
            WebPage(desk: desk)
                .ignoresSafeArea()
                .background(Color("Slate").ignoresSafeArea())
                .familyActivityPicker(
                    headerText: "Pick the apps that wait for your workout",
                    isPresented: $desk.picking,
                    selection: $desk.picked
                )
                .onChange(of: desk.picking) { _, open in if !open { desk.donePicking() } }
        }
        .onChange(of: phase) { _, now in if now == .active { desk.awake() } }
    }
}

final class Delegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_: UIApplication, didFinishLaunchingWithOptions _: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }
    /// With Lock open there is nothing to nag about, so a reminder only goes to the list.
    func userNotificationCenter(_: UNUserNotificationCenter, willPresent _: UNNotification) async -> UNNotificationPresentationOptions { [.list] }
}
