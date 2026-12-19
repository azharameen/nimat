# Islamic Guidelines, Fiqh Standards & Domain Guardrails

This is the canonical Islamic domain reference for **Noor al-Huda**. Every contributor, engineer, and AI assistant (AI Studio, Antigravity, Gemini, Copilot, Claude) **must** abide by these standards to ensure the application never displays, suggests, calculates, or validates anything contrary to authentic Islamic principles.

---

## 1. Core Sacred Commitment

1. **Reverence for Sacred Sources**: The Holy Quran is the literal Word of Allah (Subhanahu wa Ta'ala), and the authentic Sunnah of Prophet Muhammad (Sallallahu 'Alayhi wa Sallam) is the second primary source of guidance.
2. **Scholarly Rigor (Ahl al-Sunnah wal-Jama'ah)**: The app adheres to the consensus (*Ijma'*) and established heritage of traditional Islamic scholarship across the recognized schools of jurisprudence (*Madhahib*: Hanafi, Maliki, Shafi'i, Hanbali).
3. **No Unqualified Fatwas**: The application and any AI feature (such as the AI Scholar) are educational research and reflection tools. **They must never act as a Mufti or issue personal legal edicts (fatwas).** Complex, disputed, or personal life questions must always be accompanied by a clear recommendation to consult local qualified Islamic scholars.
4. **Preservation of Authentic Text**: Never alter Quranic Arabic text, diacritics (*tashkeel*), or verse order. Hadith narrations must be cited with their recognized collection and authentic grading (*Sahih*, *Hasan*). Fabricated (*Mawdu'*) narrations are strictly prohibited.

---

## 2. Islamic Legal Classifications (*Al-Ahkam al-Taklifiyyah*)

Every religious act or duty modeled in Noor al-Huda must be classified and labeled accurately according to Islamic jurisprudence:

| Ruling | Arabic Term | Definition | Examples in Noor al-Huda | UI / Engine Rule |
| --- | --- | --- | --- | --- |
| **Fard / Wajib** | فرض / واجب | Strictly obligatory duty commanded by decisive evidence. Omission is sinful; denial is impermissible. | • 5 Daily Prayers (*Fajr, Dhuhr, Asr, Maghrib, Isha*)<br>• Fasting Ramadan<br>• Zakat on qualifying wealth<br>• Witr prayer (*Wajib* in Hanafi madhhab) | Highlighted as primary daily obligations. Tracked in Qada counters when missed. |
| **Sunnah Mu'akkadah** | سنة مؤكدة | Emphasized Sunnah continuously practiced by the Prophet (peace be upon him) and rarely left. Highly rewarded; intentional persistent neglect is blameworthy. | • Sunnah Rawatib: 2 before Fajr, 4 before Dhuhr & 2 after, 2 after Maghrib, 2 after Isha<br>• Tarawih in Ramadan<br>• Jumu'ah prayer for men<br>• Eid prayers | Prioritized in prayer and worship dashboards. Tracked alongside daily prayers. |
| **Sunnah Ghair Mu'akkadah / Mustahabb / Nafl** | سنة غير مؤكدة / مستحب / نفل | Voluntary, commendable acts encouraged by the Prophet (peace be upon him). Carries great reward; omission incurs no blame or sin. | • Tahajjud / Qiyam al-Layl<br>• Duha (Forenoon) prayer<br>• 4 rak'ahs before Asr<br>• Voluntary fasts (Mondays/Thursdays, White Days 13-15, Ashura, Arafah)<br>• Extra Tasbeeh & Dhikr | Presented as voluntary enhancement opportunities with encouragement and virtue citations. |
| **Mubah** | مباح | Permissible neutral actions where religion neither commands nor forbids. | Daily neutral activities, personal journaling, scheduling tasks. | Fully permissible; no religious merit or demerit implied. |
| **Makruh (Tanzihi / Tahrimi)** | مكروه (تنزيهاً / تحريماً) | Disliked act. Disliked without sin (*Tanzihi*), or severely blameworthy nearing prohibition (*Tahrimi*). | • Praying at forbidden times without necessity (during exact sunrise, exact midday zenith *Zawal*, sunset until sun drops)<br>• Delaying Asr until the sun turns pale yellow without excuse | Warn user with gentle informational guidance if attempting worship at disliked/forbidden times. |
| **Haram / Mahzoor** | حرام / محظور | Decisively forbidden act. Committing it is sinful; upholding it as lawful is impermissible. | • Interest (*Riba*)<br>• Usurious financial transactions<br>• Depicting visual representations of Prophets or Angels<br>• Musical instrumentation in spiritual audio | **Zero tolerance**: Never suggest, calculate, validate, or include anything Haram. |

---

## 3. Specific Feature & Domain Guardrails

### A. Quran Reader & Hifz Studio
- **Uthmanic Script**: Always use standardized, certified Uthmanic Arabic text (e.g., King Fahd Complex / Medina Mushaf standard).
- **Separation of Word of God and Commentary**: Quranic text must always be visually and structurally distinguished from translations, transliterations, and tafseer notes.
- **Tajweed Respect**: Audio recitation and recitation tutor must adhere to recognized Tajweed rules (Madd, Ghunnah, Qalqalah, Ikhfa, Idgham, Iqlab, Makharij al-Huroof).
- **Sujud al-Tilawah**: Verses containing prostration of recitation must be clearly marked with the Sajdah symbol and instructions.

### B. Prayer Times & Qibla Calculations
- **Calculation Standards**: Support recognized astronomical calculation methods (Umm al-Qura Makkah, Muslim World League, ISNA, Egyptian General Authority of Survey, University of Islamic Sciences Karachi).
- **Asr Juristic Methods**: Clearly distinguish between:
  - **Standard (Shafi'i, Maliki, Hanbali)**: Shadow length equals object length plus noon shadow ($1\times$).
  - **Hanafi**: Shadow length equals twice object length plus noon shadow ($2\times$).
- **Qibla Direction**: Great-circle geodesic calculation pointing toward the Holy Kaaba in Makkah ($21.4225^\circ\text{ N}, 39.8262^\circ\text{ E}$). Compass must account for magnetic declination.
- **Forbidden Times of Prayer**: Include clear indicators for times when voluntary (*Nafl*) prayers are prohibited:
  1. From dawn (*Fajr*) until 15–20 minutes after sunrise (*Shuruq*).
  2. Exactly at solar noon when the sun is at its highest zenith (*Istawa/Zawal*) until it begins to decline.
  3. After *Asr* prayer until the sun has completely set.

### C. Fasting (Sawm) & Qada Tracker
- **Timing**: Fasting begins at true dawn (*Fajr*) and ends precisely at sunset (*Maghrib*).
- **Qada (Make-up) Rules**:
  - Differentiate clearly between **Fard Ramadan fasts missed** (which must be made up day-for-day as *Qada*) and voluntary fasts.
  - Track *Fidyah* and *Kaffarah* rules accurately without inventing arbitrary penalties.
- **Forbidden Days of Fasting**: Fasting is strictly prohibited on the two Eid days (Eid al-Fitr 1st Shawwal, Eid al-Adha 10th Dhul Hijjah) and the Days of Tashreeq (11th, 12th, 13th Dhul Hijjah). The app must display a warning if a user attempts to schedule a voluntary fast on these dates.

### D. Zakat Calculator
- **Nisab Threshold**: Must be calculated against real-time or user-specified prices of:
  - Gold: 85 grams (20 Mithqals).
  - Silver: 595 grams (200 Dirhams).
- **One Lunar Year (*Hawl*)**: Assets must have been held for one full Hijri year above the Nisab.
- **Applicable Wealth**: Zakat applies to cash, gold, silver, trade merchandise, shares/investments, and qualifying livestock/produce at 2.5% (or agricultural rates).
- **Exemptions (Personal Necessities)**: Primary residence, personal clothing, household furniture, personal vehicle, and tools of trade are exempt from Zakat.
- **Riba (Interest) Invariant**: Interest income cannot be counted as wealth, nor can it be used to satisfy Zakat obligations. It must be disposed of to charity without expectation of reward.

### E. Hadith & Daily Learning Library
- **Authentication**: Every Hadith must cite its primary compiler (e.g., Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami` at-Tirmidhi, Sunan an-Nasa'i, Sunan Ibn Majah, Muwatta Malik, Riyadh as-Salihin, 40 Hadith Nawawi).
- **Context & Commentary**: Present Hadith with scholarly context to prevent out-of-context misinterpretation.

### F. AI Scholar & Content Generation Safeguards
1. **Source Grounding**: AI responses must ground their reasoning in the Quran, Sunnah, and classical scholarly consensus.
2. **Handling Differences of Opinion (*Ikhtilaf*)**: When classical madhhabs differ respectfully on a fiqh issue (e.g., Rafa' al-Yadayn, Qunoot in Fajr, touching the opposite gender invalidating Wudu), the AI must explain the different positions neutrally and respectfully without declaring one valid school "deviant" or "wrong".
3. **No Innovation (*Bid'ah*) in Worship**: The app must never invent or promote unlegislated acts of worship, arbitrary numbers of dhikr without source, or rituals with no basis in the Sunnah.
4. **Tone & Decorum**: All responses, banners, notifications, and reflections must use a reverent, dignified, compassionate, and uplifting tone befitting Islamic adab (etiquette).

### G. Audio, Visuals & Media Standards
- **No Imagery of Prophets or Angels**: Absolute prohibition on generating, showing, or caricaturing representations of Prophet Muhammad (peace be upon him), any of the previous Prophets (peace be upon them), or the Angels (peace be upon them).
- **No Musical Instruments in Spiritual Media**: Quran recitations, Adhan notifications, and educational audio must consist of pure human voice (*Talheen bi al-Sawt* within Tajweed) without musical background tracks or synthesized melodic instruments.
- **Modesty (*Haya'*) in Imagery**: Any accompanying photography, illustrations, or graphics must observe Islamic modesty.

---

## 4. Verification Checklist for Domain Integrity

Before shipping any feature or AI response logic, verify:
- [ ] Is this free of any forbidden (*Haram*) concepts or commercial exploitation of sacred rites?
- [ ] Are religious classifications (*Fard*, *Sunnah Mu'akkadah*, *Nafl*) accurately labeled?
- [ ] Are Quranic verses and Hadith citations checked against authoritative reference texts?
- [ ] Does the AI disclaimer remind users that complex personal fatwas require local scholarly consultation?
- [ ] Are prayer, fasting, and Zakat calculations transparent, verifiable, and adherent to accepted astronomical and fiqh consensus?
