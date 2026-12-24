import SwiftUI

// MARK: - Palette (Serene Emerald & Parchment)

private enum NimatTVPalette {
    private static let tokens = NimatDesignTokens.dark
    static let backgroundTop = tokens.canvas
    static let backgroundBottom = tokens.canvas
    static let surface = tokens.surface
    static let surfaceElevated = tokens.subtle
    static let emeraldAccent = tokens.accent
    static let parchment = tokens.ink
    static let parchmentMuted = tokens.muted
}

private enum TVFormatterCache {
    private static let lock = NSLock()
    private static var clockFormatters: [String: DateFormatter] = [:]
    private static var dateFormatters: [String: DateFormatter] = [:]

    static func clock(for timeZone: TimeZone) -> DateFormatter {
        lock.lock()
        defer { lock.unlock() }
        if let existing = clockFormatters[timeZone.identifier] {
            return existing
        }
        let formatter = DateFormatter()
        formatter.timeZone = timeZone
        formatter.dateStyle = .none
        formatter.timeStyle = .medium
        clockFormatters[timeZone.identifier] = formatter
        return formatter
    }

    static func date(for timeZone: TimeZone) -> DateFormatter {
        lock.lock()
        defer { lock.unlock() }
        if let existing = dateFormatters[timeZone.identifier] {
            return existing
        }
        let formatter = DateFormatter()
        formatter.timeZone = timeZone
        formatter.dateStyle = .full
        formatter.timeStyle = .none
        dateFormatters[timeZone.identifier] = formatter
        return formatter
    }
}

// MARK: - Models

struct TVPrayerItem: Identifiable, Hashable {
    let id: String
    let name: String
    let arabicName: String
    let time: String
    let isNext: Bool
}

// MARK: - Dashboard View

struct TVDashboardView: View {
    private enum TVFocusTarget: Hashable {
        case city(String)
        case prayer(String)
    }

    @AppStorage("nimat_tv_selected_city_id") private var selectedCityID: String = TVCityPreset.makkah.id
    @FocusState private var focusedTarget: TVFocusTarget?

    private var selectedCity: TVCityPreset {
        TVCityPreset.byID(selectedCityID)
    }

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [NimatTVPalette.backgroundTop, NimatTVPalette.backgroundBottom],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea()

            TimelineView(.periodic(from: .now, by: 1.0)) { context in
                let schedule = TVPrayerCalculator.resolveNextPrayer(for: selectedCity, at: context.date)

                VStack(spacing: 32) {
                    headerBar(now: context.date, sunriseTime: schedule.sunriseTime)

                    cityPickerBar

                    Spacer(minLength: 4)

                    nextSalahHero(schedule: schedule)

                    prayerRow(prayers: schedule.prayers)

                    Spacer(minLength: 4)

                    reflectionFooter
                }
                .padding(.horizontal, 80)
                .padding(.vertical, 48)
            }
        }
        .onAppear {
            let initial = TVPrayerCalculator.resolveNextPrayer(for: selectedCity, at: Date())
            focusedTarget = .prayer(initial.nextPrayer.id)
        }
    }

    // MARK: - Header & Live Clock

    private func headerBar(now: Date, sunriseTime: String) -> some View {
        let cached = TVPairingManager.shared.loadCachedSchedule()
        let cal = Calendar(identifier: .islamicUmmAlQura)
        let hijriMonth = cal.component(.month, from: now)
        let isFriday = Calendar.current.component(.weekday, from: now) == 6
        let ambientBadge: String = {
            if hijriMonth == 9 && isFriday { return " · Ramadan & Jumu'ah · Al-Kahf" }
            if hijriMonth == 9 { return " · Ramadan Mubarak" }
            if isFriday { return " · Jumu'ah · Surah Al-Kahf" }
            return ""
        }()
        let titleText = cached?.displayTitle ?? "Nimat"
        let noticeSuffix = (cached?.masjidNotice.isEmpty == false) ? " · \(cached!.masjidNotice)" : ""

        return HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 6) {
                Text(titleText)
                    .font(.system(size: 40, weight: .semibold, design: .serif))
                    .foregroundStyle(NimatTVPalette.parchment)
                Text("Live with Islam · \(selectedCity.name), \(selectedCity.country) · Sunrise \(sunriseTime)\(ambientBadge)\(noticeSuffix)")
                    .font(.system(size: 20, weight: .regular, design: .rounded))
                    .foregroundStyle(NimatTVPalette.parchmentMuted)
            }

            Spacer()

            VStack(alignment: .trailing, spacing: 4) {
                Text(formatCityClock(now, timeZone: selectedCity.timeZone))
                    .font(.system(size: 56, weight: .light, design: .rounded).monospacedDigit())
                    .foregroundStyle(NimatTVPalette.parchment)
                Text(formatCityDate(now, timeZone: selectedCity.timeZone))
                    .font(.system(size: 22, weight: .regular, design: .rounded))
                    .foregroundStyle(NimatTVPalette.parchmentMuted)
            }
        }
    }

    // MARK: - Siri Remote Focusable City Picker

    private var cityPickerBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 14) {
                ForEach(TVCityPreset.allCases) { city in
                    let isSelected = city.id == selectedCity.id
                    let isFocused = focusedTarget == .city(city.id)

                    Button {
                        selectedCityID = city.id
                    } label: {
                        HStack(spacing: 8) {
                            Text(city.name)
                                .font(.system(size: 20, weight: isSelected ? .semibold : .regular, design: .rounded))
                            Text(city.arabicName)
                                .font(.system(size: 18, weight: .regular))
                                .foregroundStyle(isSelected ? NimatTVPalette.emeraldAccent : NimatTVPalette.parchmentMuted)
                                .environment(\.layoutDirection, .rightToLeft)
                        }
                        .foregroundStyle(NimatTVPalette.parchment)
                        .padding(.vertical, 10)
                        .padding(.horizontal, 20)
                        .background(
                            Capsule()
                                .fill(
                                    isSelected || isFocused
                                        ? NimatTVPalette.surfaceElevated
                                        : NimatTVPalette.surface.opacity(0.75)
                                )
                                .overlay(
                                    Capsule()
                                        .strokeBorder(
                                            isFocused
                                                ? NimatTVPalette.parchment
                                                : (isSelected ? NimatTVPalette.emeraldAccent : Color.clear),
                                            lineWidth: isFocused ? 3 : 2
                                        )
                                )
                        )
                        .scaleEffect(isFocused ? 1.05 : 1.0)
                        .animation(.easeOut(duration: 0.16), value: isFocused)
                    }
                    .buttonStyle(.plain)
                    .focused($focusedTarget, equals: .city(city.id))
                    .accessibilityLabel("\(city.name), \(city.country)\(isSelected ? ", selected" : "")")
                }
            }
            .padding(.vertical, 4)
            .padding(.horizontal, 4)
        }
        .focusSection()
    }

    // MARK: - Next Salah Hero

    private func nextSalahHero(schedule: TVResolvedPrayerSchedule) -> some View {
        VStack(spacing: 10) {
            Text("NEXT SALAH · \(selectedCity.name.uppercased())")
                .font(.system(size: 20, weight: .semibold, design: .rounded))
                .tracking(3)
                .foregroundStyle(NimatTVPalette.emeraldAccent)

            HStack(spacing: 28) {
                Text(schedule.nextPrayer.name)
                    .font(.system(size: 72, weight: .medium, design: .serif))
                    .foregroundStyle(NimatTVPalette.parchment)

                Text(schedule.nextPrayer.arabicName)
                    .font(.system(size: 60, weight: .regular))
                    .foregroundStyle(NimatTVPalette.parchmentMuted)
                    .environment(\.layoutDirection, .rightToLeft)
            }

            HStack(spacing: 36) {
                Text(schedule.nextPrayer.time)
                    .font(.system(size: 56, weight: .light, design: .rounded).monospacedDigit())
                    .foregroundStyle(NimatTVPalette.emeraldAccent)

                Text("in \(schedule.countdown)")
                    .font(.system(size: 48, weight: .regular, design: .rounded).monospacedDigit())
                    .foregroundStyle(NimatTVPalette.parchment)
            }
        }
        .padding(.vertical, 30)
        .padding(.horizontal, 68)
        .background(
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(NimatTVPalette.surface.opacity(0.88))
                .overlay(
                    RoundedRectangle(cornerRadius: 28, style: .continuous)
                        .strokeBorder(NimatTVPalette.emeraldAccent.opacity(0.45), lineWidth: 2)
                )
        )
        .accessibilityElement(children: .combine)
        .accessibilityLabel(
            "Next prayer for \(selectedCity.name) is \(schedule.nextPrayer.name) at \(schedule.nextPrayer.time), in \(schedule.countdown)"
        )
    }

    // MARK: - Focusable 5-Prayer Row

    private func prayerRow(prayers: [TVPrayerItem]) -> some View {
        HStack(spacing: 24) {
            ForEach(prayers) { prayer in
                TVPrayerCard(
                    prayer: prayer,
                    isFocused: focusedTarget == .prayer(prayer.id)
                )
                .focused($focusedTarget, equals: .prayer(prayer.id))
            }
        }
        .focusSection()
    }

    // MARK: - Quranic Reflection Footer

    private var reflectionFooter: some View {
        VStack(spacing: 10) {
            Divider()
                .background(NimatTVPalette.emeraldAccent.opacity(0.3))
                .padding(.bottom, 6)

            Text("أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ")
                .font(.system(size: 34, weight: .regular))
                .foregroundStyle(NimatTVPalette.parchment)
                .environment(\.layoutDirection, .rightToLeft)
                .multilineTextAlignment(.center)

            Text("“Unquestionably, by the remembrance of Allah hearts are assured.”")
                .font(.system(size: 22, weight: .regular, design: .serif))
                .italic()
                .foregroundStyle(NimatTVPalette.parchmentMuted)
                .multilineTextAlignment(.center)

            Text("Surah Ar-Ra'd 13:28")
                .font(.system(size: 18, weight: .medium, design: .rounded))
                .tracking(1.2)
                .foregroundStyle(NimatTVPalette.emeraldAccent)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Quranic reflection from Surah Ar-Ra'd chapter 13 verse 28: Unquestionably, by the remembrance of Allah hearts are assured.")
    }

    // MARK: - City Clock Formatters

    private func formatCityClock(_ date: Date, timeZone: TimeZone) -> String {
        TVFormatterCache.clock(for: timeZone).string(from: date)
    }

    private func formatCityDate(_ date: Date, timeZone: TimeZone) -> String {
        TVFormatterCache.date(for: timeZone).string(from: date)
    }
}

// MARK: - Focusable Prayer Card

private struct TVPrayerCard: View {
    let prayer: TVPrayerItem
    let isFocused: Bool

    var body: some View {
        Button {
            // Focusable card for Siri Remote navigation.
        } label: {
            VStack(spacing: 10) {
                Text(prayer.arabicName)
                    .font(.system(size: 28, weight: .regular))
                    .foregroundStyle(prayer.isNext ? NimatTVPalette.emeraldAccent : NimatTVPalette.parchmentMuted)
                    .environment(\.layoutDirection, .rightToLeft)

                Text(prayer.name)
                    .font(.system(size: 28, weight: prayer.isNext ? .semibold : .regular, design: .serif))
                    .foregroundStyle(NimatTVPalette.parchment)

                Text(prayer.time)
                    .font(.system(size: 34, weight: .medium, design: .rounded).monospacedDigit())
                    .foregroundStyle(prayer.isNext ? NimatTVPalette.emeraldAccent : NimatTVPalette.parchment)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 26)
            .padding(.horizontal, 16)
            .background(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(isFocused || prayer.isNext ? NimatTVPalette.surfaceElevated : NimatTVPalette.surface)
                    .overlay(
                        RoundedRectangle(cornerRadius: 20, style: .continuous)
                            .strokeBorder(
                                isFocused
                                    ? NimatTVPalette.parchment
                                    : (prayer.isNext ? NimatTVPalette.emeraldAccent.opacity(0.7) : Color.clear),
                                lineWidth: isFocused ? 3 : 2
                            )
                    )
            )
            .scaleEffect(isFocused ? 1.05 : 1.0)
            .animation(.easeOut(duration: 0.18), value: isFocused)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(prayer.name) at \(prayer.time)\(prayer.isNext ? ", next prayer" : "")")
    }
}

#Preview {
    TVDashboardView()
}
