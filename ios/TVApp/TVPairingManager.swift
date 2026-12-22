import Foundation

struct TVPairedScheduleCache: Codable {
    let displayTitle: String
    let displayMode: String
    let cityName: String
    let latitude: Double
    let longitude: Double
    let timeZone: String?
    let masjidNotice: String
    let jumuahTime: String
    let cachedAtMs: Double
}

struct TVPairingInitResult {
    let sessionId: String
    let code: String
    let pollSecret: String
    let qrUri: String
    let expiresAt: Double
}

final class TVPairingManager {
    static let shared = TVPairingManager()

    private let defaults = UserDefaults.standard
    private let keyDeviceId = "nimat_tvos_device_id_v1"
    private let keyChannelToken = "nimat_tvos_channel_token_v1"
    private let keyCachedSchedule = "nimat_tvos_cached_schedule_v1"
    private let cacheTtlMs: Double = 30.0 * 24.0 * 60.0 * 60.0 * 1000.0

    func getOrCreateDeviceId() -> String {
        if let existing = defaults.string(forKey: keyDeviceId), !existing.isEmpty {
            return existing
        }
        let created = "tv_apple_\(UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(16))"
        defaults.set(created, forKey: keyDeviceId)
        return created
    }

    func getChannelToken() -> String? {
        defaults.string(forKey: keyChannelToken)
    }

    func loadCachedSchedule() -> TVPairedScheduleCache? {
        guard let data = defaults.data(forKey: keyCachedSchedule),
              let item = try? JSONDecoder().decode(TVPairedScheduleCache.self, from: data) else {
            return nil
        }
        let nowMs = Date().timeIntervalSince1970 * 1000.0
        if nowMs - item.cachedAtMs > cacheTtlMs {
            return nil
        }
        return item
    }

    func unpair() {
        defaults.removeObject(forKey: keyChannelToken)
        defaults.removeObject(forKey: keyCachedSchedule)
    }

    func initPairing(apiBaseUrl: String) async -> TVPairingInitResult? {
        guard let url = URL(string: "\(apiBaseUrl)/api/tv/pair/init") else { return nil }
        var req = URLRequest(url: url, timeoutInterval: 8)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let body: [String: Any] = [
            "tvDeviceId": getOrCreateDeviceId(),
            "tvPlatform": "apple_tv",
            "appVersion": "1.0.0",
        ]
        req.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              let http = resp as? HTTPURLResponse,
              (200...299).contains(http.statusCode),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let sessionId = json["sessionId"] as? String,
              let code = json["code"] as? String,
              let pollSecret = json["pollSecret"] as? String else {
            return nil
        }
        return TVPairingInitResult(
            sessionId: sessionId,
            code: code,
            pollSecret: pollSecret,
            qrUri: json["qrUri"] as? String ?? "",
            expiresAt: json["expiresAt"] as? Double ?? (Date().timeIntervalSince1970 * 1000.0 + 300_000.0)
        )
    }

    func pollPairing(apiBaseUrl: String, sessionId: String, pollSecret: String) async -> TVPairedScheduleCache? {
        guard let url = URL(string: "\(apiBaseUrl)/api/tv/pair/poll") else { return nil }
        var req = URLRequest(url: url, timeoutInterval: 8)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "sessionId": sessionId,
            "pollSecret": pollSecret,
        ])
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              let http = resp as? HTTPURLResponse,
              (200...299).contains(http.statusCode),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              (json["status"] as? String) == "paired",
              let token = json["tvChannelToken"] as? String,
              let schedDict = json["schedule"] as? [String: Any] else {
            return nil
        }

        let parsed = parseSchedule(schedDict)
        defaults.set(token, forKey: keyChannelToken)
        if let encoded = try? JSONEncoder().encode(parsed) {
            defaults.set(encoded, forKey: keyCachedSchedule)
        }
        if let channelId = json["channelId"] as? String, !channelId.isEmpty {
            var ackReq = URLRequest(url: url, timeoutInterval: 8)
            ackReq.httpMethod = "POST"
            ackReq.setValue("application/json", forHTTPHeaderField: "Content-Type")
            ackReq.httpBody = try? JSONSerialization.data(withJSONObject: [
                "sessionId": sessionId,
                "pollSecret": pollSecret,
                "ackChannelId": channelId,
            ])
            _ = try? await URLSession.shared.data(for: ackReq)
        }
        return parsed
    }

    func refreshSchedule(apiBaseUrl: String) async -> TVPairedScheduleCache? {
        guard let token = getChannelToken() else {
            return loadCachedSchedule()
        }
        guard let url = URL(string: "\(apiBaseUrl)/api/tv/schedule") else {
            return loadCachedSchedule()
        }
        var req = URLRequest(url: url, timeoutInterval: 8)
        req.httpMethod = "GET"
        req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              let http = resp as? HTTPURLResponse else {
            return loadCachedSchedule()
        }
        if http.statusCode == 401 {
            unpair()
            return nil
        }
        guard (200...299).contains(http.statusCode),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let schedDict = json["schedule"] as? [String: Any] else {
            return loadCachedSchedule()
        }
        let parsed = parseSchedule(schedDict)
        if let encoded = try? JSONEncoder().encode(parsed) {
            defaults.set(encoded, forKey: keyCachedSchedule)
        }
        return parsed
    }

    private func parseSchedule(_ dict: [String: Any]) -> TVPairedScheduleCache {
        let loc = dict["location"] as? [String: Any]
        return TVPairedScheduleCache(
            displayTitle: dict["displayTitle"] as? String ?? "Nimat TV",
            displayMode: dict["displayMode"] as? String ?? "household",
            cityName: loc?["name"] as? String ?? "Makkah",
            latitude: loc?["latitude"] as? Double ?? 21.4225,
            longitude: loc?["longitude"] as? Double ?? 39.8262,
            timeZone: loc?["timeZone"] as? String,
            masjidNotice: dict["masjidNotice"] as? String ?? "",
            jumuahTime: dict["jumuahTime"] as? String ?? "",
            cachedAtMs: Date().timeIntervalSince1970 * 1000.0
        )
    }
}
