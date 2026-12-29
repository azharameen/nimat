import Foundation
import Combine
#if canImport(WatchConnectivity)
import WatchConnectivity
#endif

// MARK: - Watch Sync Manager

/// Manages `WatchConnectivity` (`WCSession`) synchronization between the
/// companion iOS app (`com.ibdalabs.nimat`) and Apple Watch, with offline caching.
final class WatchSyncManager: NSObject, ObservableObject {
    @Published var prayers: [WatchPrayerItem]
    @Published var nextPrayerName: String
    @Published var qiblaBearing: Double
    @Published var cityLabel: String
    @Published var isSyncedFromPhone: Bool

    private enum StorageKeys {
        static let cachedPayload = "nimat_watch_cached_sync_payload_v1"
    }

    private static let kaabaLatitude = 21.4225
    private static let kaabaLongitude = 39.8262

    private static let arabicNamesByKey: [String: String] = [
        "fajr": "الفجر",
        "dhuhr": "الظهر",
        "asr": "العصر",
        "maghrib": "المغرب",
        "isha": "العشاء"
    ]

    static let defaultPrayers: [WatchPrayerItem] = [
        WatchPrayerItem(id: "fajr", name: "Fajr", arabicName: "الفجر", time: "05:18", isNext: false),
        WatchPrayerItem(id: "dhuhr", name: "Dhuhr", arabicName: "الظهر", time: "12:24", isNext: false),
        WatchPrayerItem(id: "asr", name: "Asr", arabicName: "العصر", time: "15:46", isNext: true),
        WatchPrayerItem(id: "maghrib", name: "Maghrib", arabicName: "المغرب", time: "18:19", isNext: false),
        WatchPrayerItem(id: "isha", name: "Isha", arabicName: "العشاء", time: "19:42", isNext: false)
    ]

    override init() {
        self.prayers = Self.defaultPrayers
        self.nextPrayerName = "Asr"
        self.qiblaBearing = Self.computeMakkahBearing(lat: 21.4225, lon: 39.8262)
        self.cityLabel = "Offline Schedule"
        self.isSyncedFromPhone = false
        super.init()

        restoreCachedPayload()
        activateSession()
    }

    // MARK: - Qibla Calculation

    /// Computes the initial great-circle bearing in degrees `[0, 360)` from
    /// the given coordinates to the Kaaba in Makkah (`21.4225, 39.8262`).
    static func computeMakkahBearing(lat: Double, lon: Double) -> Double {
        let lat1 = lat * .pi / 180.0
        let lon1 = lon * .pi / 180.0
        let lat2 = kaabaLatitude * .pi / 180.0
        let lon2 = kaabaLongitude * .pi / 180.0

        let deltaLon = lon2 - lon1
        let y = sin(deltaLon) * cos(lat2)
        let x = cos(lat1) * sin(lat2) - sin(lat1) * cos(lat2) * cos(deltaLon)

        if abs(x) < 1e-12 && abs(y) < 1e-12 {
            return 0.0
        }

        let radians = atan2(y, x)
        let degrees = radians * 180.0 / .pi
        let normalized = degrees.truncatingRemainder(dividingBy: 360.0)
        return normalized < 0 ? normalized + 360.0 : normalized
    }

    // MARK: - Outbound Tasbeeh Sync

    /// Sends a Tasbeeh counter update to the paired iPhone app via `WCSession`.
    func sendTasbeehUpdate(phrase: String, count: Int) {
        let payload: [String: Any] = [
            "type": "tasbeeh_update",
            "phrase": phrase,
            "count": count,
            "updatedAt": Date().timeIntervalSince1970
        ]

        #if canImport(WatchConnectivity)
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        guard session.activationState == .activated else { return }

        if session.isReachable {
            session.sendMessage(payload, replyHandler: nil) { _ in
                try? session.updateApplicationContext(payload)
            }
        } else {
            try? session.updateApplicationContext(payload)
        }
        #endif
    }

    // MARK: - Session Activation & Persistence

    private func activateSession() {
        #if canImport(WatchConnectivity)
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        session.delegate = self
        session.activate()

        let existingContext = session.receivedApplicationContext
        if !existingContext.isEmpty {
            applyPayload(existingContext, persist: true)
        }
        #endif
    }

    private func restoreCachedPayload() {
        guard let data = UserDefaults.standard.data(forKey: StorageKeys.cachedPayload),
              let cached = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return
        }
        applyPayload(cached, persist: false)
    }

    private func cachePayload(_ payload: [String: Any]) {
        guard JSONSerialization.isValidJSONObject(payload),
              let data = try? JSONSerialization.data(withJSONObject: payload) else {
            return
        }
        UserDefaults.standard.set(data, forKey: StorageKeys.cachedPayload)
    }

    private func applyPayload(_ payload: [String: Any], persist: Bool) {
        let parsedPrayers = parsePrayers(from: payload)
        let parsedCity = (payload["cityLabel"] as? String)
            ?? (payload["location"] as? String)
            ?? (payload["city"] as? String)

        let explicitNext = (payload["nextPrayerName"] as? String)
            ?? (payload["nextPrayer"] as? String)

        let parsedBearing: Double? = {
            if let bearing = payload["qiblaBearing"] as? Double {
                return normalizeBearing(bearing)
            }
            if let lat = payload["latitude"] as? Double ?? payload["lat"] as? Double,
               let lon = payload["longitude"] as? Double ?? payload["lon"] as? Double {
                return Self.computeMakkahBearing(lat: lat, lon: lon)
            }
            return nil
        }()

        if persist && (!parsedPrayers.isEmpty || parsedCity != nil || parsedBearing != nil) {
            cachePayload(payload)
        }

        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            if !parsedPrayers.isEmpty {
                self.prayers = parsedPrayers
                self.nextPrayerName = explicitNext
                    ?? parsedPrayers.first(where: { $0.isNext })?.name
                    ?? parsedPrayers.first?.name
                    ?? self.nextPrayerName
            } else if let explicitNext, !explicitNext.isEmpty {
                self.nextPrayerName = explicitNext
            }

            if let parsedCity, !parsedCity.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                self.cityLabel = parsedCity
            }

            if let parsedBearing {
                self.qiblaBearing = parsedBearing
            }

            if !parsedPrayers.isEmpty || parsedCity != nil || parsedBearing != nil {
                self.isSyncedFromPhone = true
            }
        }
    }

    private func parsePrayers(from payload: [String: Any]) -> [WatchPrayerItem] {
        guard let rawItems = payload["prayers"] as? [[String: Any]] else {
            return []
        }

        let explicitNext = ((payload["nextPrayerName"] as? String)
            ?? (payload["nextPrayer"] as? String))?
            .lowercased()

        return rawItems.compactMap { item in
            guard let name = item["name"] as? String,
                  let time = item["time"] as? String else {
                return nil
            }
            let normalizedKey = name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            let id = (item["id"] as? String) ?? normalizedKey
            let arabicName = (item["arabicName"] as? String)
                ?? Self.arabicNamesByKey[normalizedKey]
                ?? ""
            let isNext = (item["isNext"] as? Bool) ?? (explicitNext == normalizedKey)

            return WatchPrayerItem(
                id: id,
                name: name,
                arabicName: arabicName,
                time: time,
                isNext: isNext
            )
        }
    }

    private func normalizeBearing(_ degrees: Double) -> Double {
        let mod = degrees.truncatingRemainder(dividingBy: 360.0)
        return mod < 0 ? mod + 360.0 : mod
    }
}

// MARK: - WCSessionDelegate

#if canImport(WatchConnectivity)
extension WatchSyncManager: WCSessionDelegate {
    func session(
        _ session: WCSession,
        activationDidCompleteWith activationState: WCSessionActivationState,
        error: Error?
    ) {
        guard error == nil, activationState == .activated else { return }
        let context = session.receivedApplicationContext
        if !context.isEmpty {
            applyPayload(context, persist: true)
        }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        applyPayload(applicationContext, persist: true)
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        applyPayload(message, persist: true)
    }

    func session(
        _ session: WCSession,
        didReceiveMessage message: [String: Any],
        replyHandler: @escaping ([String: Any]) -> Void
    ) {
        applyPayload(message, persist: true)
        replyHandler(["status": "ok"])
    }

    #if os(iOS)
    func sessionDidBecomeInactive(_ session: WCSession) {}

    func sessionDidDeactivate(_ session: WCSession) {
        session.activate()
    }
    #endif
}
#endif
