import Combine
import SwiftUI
#if canImport(WatchKit)
import WatchKit
#endif

// MARK: - Palette (Serene Emerald & Parchment)

private enum NimatWatchPalette {
    static let background = Color(red: 0.05, green: 0.14, blue: 0.11)
    static let surface = Color(red: 0.08, green: 0.21, blue: 0.17)
    static let emeraldAccent = Color(red: 0.20, green: 0.65, blue: 0.49)
    static let parchment = Color(red: 0.96, green: 0.93, blue: 0.86)
    static let parchmentMuted = Color(red: 0.80, green: 0.77, blue: 0.69)
}

// MARK: - Models

struct WatchPrayerItem: Identifiable, Equatable {
    let id: String
    let name: String
    let arabicName: String
    let time: String
    let isNext: Bool
}

enum DhikrPhrase: String, CaseIterable, Identifiable {
    case subhanAllah = "SubhanAllah"
    case alhamdulillah = "Alhamdulillah"
    case allahuAkbar = "Allahu Akbar"

    var id: String { rawValue }

    var arabic: String {
        switch self {
        case .subhanAllah:
            return "سُبْحَانَ اللَّهِ"
        case .alhamdulillah:
            return "الْحَمْدُ لِلَّهِ"
        case .allahuAkbar:
            return "اللَّهُ أَكْبَرُ"
        }
    }

    var meaning: String {
        switch self {
        case .subhanAllah:
            return "Glory be to Allah"
        case .alhamdulillah:
            return "All praise is due to Allah"
        case .allahuAkbar:
            return "Allah is the Greatest"
        }
    }
}

// MARK: - Root Watch View

struct WatchContentView: View {
    @StateObject private var syncManager = WatchSyncManager()

    var body: some View {
        TabView {
            PrayerSummaryView(syncManager: syncManager)
            TasbeehView(syncManager: syncManager)
        }
        .tabViewStyle(.page)
        .background(NimatWatchPalette.background)
    }
}

// MARK: - Prayer Summary View

struct PrayerSummaryView: View {
    @ObservedObject var syncManager: WatchSyncManager
    @State private var lastAlertSlotKey = ""
    private let alertTimer = Timer.publish(every: 30, on: .main, in: .common).autoconnect()

    private var nextPrayer: WatchPrayerItem? {
        syncManager.prayers.first(where: {
            $0.name.caseInsensitiveCompare(syncManager.nextPrayerName) == .orderedSame || $0.isNext
        }) ?? syncManager.prayers.first
    }

    private var cardinalDirection: String {
        let directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
        let index = Int((syncManager.qiblaBearing + 22.5).truncatingRemainder(dividingBy: 360.0) / 45.0)
        return directions[max(0, min(directions.count - 1, index))]
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                HStack(spacing: 6) {
                    Image(systemName: syncManager.isSyncedFromPhone ? "iphone.radiowaves.left.and.right" : "clock")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(NimatWatchPalette.emeraldAccent)
                    Text(syncManager.cityLabel)
                        .font(.system(size: 11, weight: .medium, design: .rounded))
                        .foregroundStyle(NimatWatchPalette.parchmentMuted)
                        .lineLimit(1)
                    Spacer()
                }
                .padding(.horizontal, 4)

                if let next = nextPrayer {
                    VStack(spacing: 2) {
                        Text("NEXT SALAH")
                            .font(.system(size: 10, weight: .semibold, design: .rounded))
                            .tracking(0.8)
                            .foregroundStyle(NimatWatchPalette.emeraldAccent)

                        HStack(alignment: .firstTextBaseline, spacing: 6) {
                            Text(next.name)
                                .font(.headline)
                                .foregroundStyle(NimatWatchPalette.parchment)
                            Text(next.time)
                                .font(.title3.monospacedDigit().weight(.semibold))
                                .foregroundStyle(NimatWatchPalette.parchment)
                        }

                        if !next.arabicName.isEmpty {
                            Text(next.arabicName)
                                .font(.footnote)
                                .foregroundStyle(NimatWatchPalette.parchmentMuted)
                                .environment(\.layoutDirection, .rightToLeft)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 8)
                    .padding(.horizontal, 10)
                    .background(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .fill(NimatWatchPalette.surface)
                            .overlay(
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .strokeBorder(NimatWatchPalette.emeraldAccent.opacity(0.6), lineWidth: 1)
                            )
                    )
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel("Next prayer \(next.name) at \(next.time)")
                }

                // Qibla Bearing Card
                HStack(spacing: 8) {
                    Image(systemName: "location.north.fill")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(NimatWatchPalette.emeraldAccent)
                        .rotationEffect(.degrees(syncManager.qiblaBearing))

                    VStack(alignment: .leading, spacing: 1) {
                        Text("QIBLA")
                            .font(.system(size: 9, weight: .semibold, design: .rounded))
                            .tracking(0.7)
                            .foregroundStyle(NimatWatchPalette.emeraldAccent)
                        Text("\(Int(syncManager.qiblaBearing.rounded()))° \(cardinalDirection)")
                            .font(.footnote.monospacedDigit().weight(.semibold))
                            .foregroundStyle(NimatWatchPalette.parchment)
                    }

                    Spacer()

                    Text("القبلة")
                        .font(.caption2)
                        .foregroundStyle(NimatWatchPalette.parchmentMuted)
                        .environment(\.layoutDirection, .rightToLeft)
                }
                .padding(.vertical, 7)
                .padding(.horizontal, 10)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(NimatWatchPalette.surface.opacity(0.85))
                )
                .accessibilityElement(children: .combine)
                .accessibilityLabel("Qibla bearing \(Int(syncManager.qiblaBearing.rounded())) degrees \(cardinalDirection)")

                VStack(spacing: 4) {
                    ForEach(syncManager.prayers) { prayer in
                        let highlighted = prayer.isNext ||
                            prayer.name.caseInsensitiveCompare(syncManager.nextPrayerName) == .orderedSame
                        HStack {
                            Text(prayer.name)
                                .font(.footnote.weight(highlighted ? .semibold : .regular))
                                .foregroundStyle(
                                    highlighted ? NimatWatchPalette.emeraldAccent : NimatWatchPalette.parchment
                                )
                            Spacer()
                            Text(prayer.time)
                                .font(.footnote.monospacedDigit())
                                .foregroundStyle(
                                    highlighted ? NimatWatchPalette.parchment : NimatWatchPalette.parchmentMuted
                                )
                        }
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(
                            RoundedRectangle(cornerRadius: 8, style: .continuous)
                                .fill(highlighted ? NimatWatchPalette.emeraldAccent.opacity(0.18) : Color.clear)
                        )
                        .accessibilityElement(children: .combine)
                        .accessibilityLabel("\(prayer.name), \(prayer.time)\(highlighted ? ", next prayer" : "")")
                    }
                }

                Text(syncManager.isSyncedFromPhone ? "Synced with iPhone" : "Offline schedule · Waiting for iPhone")
                    .font(.system(size: 10, design: .rounded))
                    .foregroundStyle(NimatWatchPalette.parchmentMuted.opacity(0.85))
                    .multilineTextAlignment(.center)
                    .padding(.top, 2)
            }
            .padding(.horizontal, 6)
            .padding(.bottom, 8)
        }
        .background(NimatWatchPalette.background)
        .onReceive(alertTimer) { now in
            let calendar = Calendar.current
            let nowComps = calendar.dateComponents([.year, .month, .day, .hour, .minute], from: now)
            guard let nowHour = nowComps.hour, let nowMinute = nowComps.minute else { return }
            let dayKey = "\(nowComps.year ?? 0)-\(nowComps.month ?? 0)-\(nowComps.day ?? 0)"

            let parsers: [DateFormatter] = ["HH:mm", "H:mm", "h:mm a", "hh:mm a"].map { fmt in
                let df = DateFormatter()
                df.locale = Locale(identifier: "en_US_POSIX")
                df.dateFormat = fmt
                return df
            }

            if let match = syncManager.prayers.first(where: { item in
                let clean = item.time.trimmingCharacters(in: .whitespacesAndNewlines)
                for parser in parsers {
                    if let parsed = parser.date(from: clean) {
                        let comps = calendar.dateComponents([.hour, .minute], from: parsed)
                        if comps.hour == nowHour && comps.minute == nowMinute {
                            return true
                        }
                    }
                }
                return false
            }) {
                let slotKey = "\(dayKey)_\(match.id)"
                if slotKey != lastAlertSlotKey {
                    lastAlertSlotKey = slotKey
                    #if canImport(WatchKit)
                    WKInterfaceDevice.current().play(.notification)
                    #endif
                }
            }
        }
    }
}

// MARK: - Interactive Tasbeeh View

struct TasbeehView: View {
    @ObservedObject var syncManager: WatchSyncManager

    private let targetCount = 33

    @State private var selectedPhrase: DhikrPhrase = .subhanAllah
    @State private var count: Int = 0

    private var progress: Double {
        min(Double(count) / Double(targetCount), 1.0)
    }

    var body: some View {
        VStack(spacing: 8) {
            Picker("Dhikr", selection: $selectedPhrase) {
                ForEach(DhikrPhrase.allCases) { phrase in
                    Text(phrase.rawValue).tag(phrase)
                }
            }
            .pickerStyle(.navigationLink)
            .tint(NimatWatchPalette.emeraldAccent)
            .onChange(of: selectedPhrase) { _, newPhrase in
                count = 0
                playHaptic(.click)
                syncManager.sendTasbeehUpdate(phrase: newPhrase.rawValue, count: 0)
            }

            Button(action: increment) {
                ZStack {
                    Circle()
                        .stroke(NimatWatchPalette.surface, lineWidth: 8)

                    Circle()
                        .trim(from: 0, to: progress)
                        .stroke(
                            NimatWatchPalette.emeraldAccent,
                            style: StrokeStyle(lineWidth: 8, lineCap: .round)
                        )
                        .rotationEffect(.degrees(-90))
                        .animation(.easeOut(duration: 0.15), value: progress)

                    VStack(spacing: 2) {
                        Text(selectedPhrase.arabic)
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(NimatWatchPalette.parchment)
                            .environment(\.layoutDirection, .rightToLeft)
                            .lineLimit(1)
                            .minimumScaleFactor(0.75)

                        Text("\(count)")
                            .font(.system(size: 32, weight: .bold, design: .rounded).monospacedDigit())
                            .foregroundStyle(NimatWatchPalette.parchment)

                        Text("of \(targetCount)")
                            .font(.system(size: 11, design: .rounded))
                            .foregroundStyle(NimatWatchPalette.parchmentMuted)
                    }
                    .padding(10)
                }
                .frame(width: 112, height: 112)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Count \(selectedPhrase.rawValue), \(count) of \(targetCount)")
            .accessibilityHint("Double tap to increment tasbeeh counter")

            HStack(spacing: 12) {
                Button(action: reset) {
                    Label("Reset", systemImage: "arrow.counterclockwise")
                        .font(.caption2.weight(.medium))
                }
                .buttonStyle(.bordered)
                .tint(NimatWatchPalette.parchmentMuted)
                .accessibilityLabel("Reset counter")
            }
        }
        .padding(.horizontal, 6)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(NimatWatchPalette.background)
    }

    private func increment() {
        count += 1
        if count == targetCount {
            playHaptic(.success)
        } else {
            playHaptic(.click)
        }
        syncManager.sendTasbeehUpdate(phrase: selectedPhrase.rawValue, count: count)
    }

    private func reset() {
        count = 0
        playHaptic(.click)
        syncManager.sendTasbeehUpdate(phrase: selectedPhrase.rawValue, count: 0)
    }

    private func playHaptic(_ type: HapticType) {
        #if canImport(WatchKit)
        switch type {
        case .click:
            WKInterfaceDevice.current().play(.click)
        case .success:
            WKInterfaceDevice.current().play(.success)
        }
        #endif
    }

    private enum HapticType {
        case click
        case success
    }
}

#Preview {
    WatchContentView()
}
