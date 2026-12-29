import Foundation
import Capacitor
import WatchConnectivity

@objc(NimatWatchBridgePlugin)
public class NimatWatchBridgePlugin: CAPPlugin, CAPBridgedPlugin, WCSessionDelegate {
    public let identifier = "NimatWatchBridgePlugin"
    public let jsName = "NimatWatchBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pushPrayerSchedule", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        super.load()
        if WCSession.isSupported() {
            let session = WCSession.default
            session.delegate = self
            session.activate()
        }
    }

    @objc func pushPrayerSchedule(_ call: CAPPluginCall) {
        guard WCSession.isSupported() else {
            call.resolve(["synced": false])
            return
        }
        let session = WCSession.default
        if session.activationState != .activated {
            session.activate()
        }
        var context: [String: Any] = [
            "cityName": call.getString("cityName") ?? "Makkah",
            "cityLabel": call.getString("cityName") ?? "Makkah",
            "nextPrayerName": call.getString("nextPrayerName") ?? "Dhuhr",
            "nextPrayerTime": call.getString("nextPrayerTime") ?? "12:20",
            "qiblaBearing": call.getDouble("qiblaBearing") ?? 0.0,
            "latitude": call.getDouble("latitude") ?? 21.4225,
            "longitude": call.getDouble("longitude") ?? 39.8262,
            "updatedAt": Date().timeIntervalSince1970,
        ]
        if let prayers = call.getArray("prayers") as? [[String: Any]] {
            context["prayers"] = prayers
        }
        do {
            try session.updateApplicationContext(context)
            call.resolve(["synced": true])
        } catch {
            call.resolve(["synced": false])
        }
    }

    public func session(
        _ session: WCSession,
        activationDidCompleteWith activationState: WCSessionActivationState,
        error: Error?
    ) {}

    public func sessionDidBecomeInactive(_ session: WCSession) {}

    public func sessionDidDeactivate(_ session: WCSession) {
        session.activate()
    }

    public func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        forwardTasbeeh(applicationContext)
    }

    public func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        forwardTasbeeh(userInfo)
    }

    private func forwardTasbeeh(_ payload: [String: Any]) {
        var out: [String: Any] = [:]
        out["phraseId"] = payload["phraseId"] ?? payload["phrase"] ?? "subhanallah"
        out["count"] = payload["count"] ?? 0
        out["delta"] = payload["delta"] ?? 0
        out["resetEpoch"] = payload["resetEpoch"] ?? 0
        out["timestamp"] = payload["timestamp"] ?? payload["updatedAt"] ?? Int(Date().timeIntervalSince1970 * 1000)
        if let daily = payload["dailyPhraseCounts"] as? [String: Int] {
            out["dailyPhraseCounts"] = daily
        }
        notifyListeners("tasbeehUpdate", data: out)
    }
}
