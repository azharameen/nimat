import type { AyahData, SurahMeta } from '../types/app';

export const SURAHS: SurahMeta[] = [
  { number: 1, arabicName: 'الفاتحة', englishName: 'Al-Fatihah', translation: 'The Opening', ayahCount: 7, revelationType: 'Meccan', juzStart: 1 },
  { number: 2, arabicName: 'البقرة', englishName: 'Al-Baqarah', translation: 'The Cow', ayahCount: 286, revelationType: 'Medinan', juzStart: 1 },
  { number: 3, arabicName: 'آل عمران', englishName: 'Ali Imran', translation: 'Family of Imran', ayahCount: 200, revelationType: 'Medinan', juzStart: 3 },
  { number: 4, arabicName: 'النساء', englishName: 'An-Nisa', translation: 'The Women', ayahCount: 176, revelationType: 'Medinan', juzStart: 4 },
  { number: 5, arabicName: 'المائدة', englishName: 'Al-Maidah', translation: 'The Table Spread', ayahCount: 120, revelationType: 'Medinan', juzStart: 6 },
  { number: 6, arabicName: 'الأنعام', englishName: 'Al-Anam', translation: 'The Cattle', ayahCount: 165, revelationType: 'Meccan', juzStart: 7 },
  { number: 7, arabicName: 'الأعراف', englishName: 'Al-Araf', translation: 'The Heights', ayahCount: 206, revelationType: 'Meccan', juzStart: 8 },
  { number: 8, arabicName: 'الأنفال', englishName: 'Al-Anfal', translation: 'The Spoils of War', ayahCount: 75, revelationType: 'Medinan', juzStart: 9 },
  { number: 9, arabicName: 'التوبة', englishName: 'At-Tawbah', translation: 'The Repentance', ayahCount: 129, revelationType: 'Medinan', juzStart: 10 },
  { number: 10, arabicName: 'يونس', englishName: 'Yunus', translation: 'Jonah', ayahCount: 109, revelationType: 'Meccan', juzStart: 11 },
  { number: 11, arabicName: 'هود', englishName: 'Hud', translation: 'Hud', ayahCount: 123, revelationType: 'Meccan', juzStart: 11 },
  { number: 12, arabicName: 'يوسف', englishName: 'Yusuf', translation: 'Joseph', ayahCount: 111, revelationType: 'Meccan', juzStart: 12 },
  { number: 13, arabicName: 'الرعد', englishName: 'Ar-Rad', translation: 'The Thunder', ayahCount: 43, revelationType: 'Medinan', juzStart: 13 },
  { number: 14, arabicName: 'إبراهيم', englishName: 'Ibrahim', translation: 'Abraham', ayahCount: 52, revelationType: 'Meccan', juzStart: 13 },
  { number: 15, arabicName: 'الحجر', englishName: 'Al-Hijr', translation: 'The Rocky Tract', ayahCount: 99, revelationType: 'Meccan', juzStart: 14 },
  { number: 16, arabicName: 'النحل', englishName: 'An-Nahl', translation: 'The Bee', ayahCount: 128, revelationType: 'Meccan', juzStart: 14 },
  { number: 17, arabicName: 'الإسراء', englishName: 'Al-Isra', translation: 'The Night Journey', ayahCount: 111, revelationType: 'Meccan', juzStart: 15 },
  { number: 18, arabicName: 'الكهف', englishName: 'Al-Kahf', translation: 'The Cave', ayahCount: 110, revelationType: 'Meccan', juzStart: 15 },
  { number: 19, arabicName: 'مريم', englishName: 'Maryam', translation: 'Mary', ayahCount: 98, revelationType: 'Meccan', juzStart: 16 },
  { number: 20, arabicName: 'طه', englishName: 'Ta-Ha', translation: 'Ta-Ha', ayahCount: 135, revelationType: 'Meccan', juzStart: 16 },
  { number: 21, arabicName: 'الأنبياء', englishName: 'Al-Anbiya', translation: 'The Prophets', ayahCount: 112, revelationType: 'Meccan', juzStart: 17 },
  { number: 22, arabicName: 'الحج', englishName: 'Al-Hajj', translation: 'The Pilgrimage', ayahCount: 78, revelationType: 'Medinan', juzStart: 17 },
  { number: 23, arabicName: 'المؤمنون', englishName: 'Al-Muminun', translation: 'The Believers', ayahCount: 118, revelationType: 'Meccan', juzStart: 18 },
  { number: 24, arabicName: 'النور', englishName: 'An-Nur', translation: 'The Light', ayahCount: 64, revelationType: 'Medinan', juzStart: 18 },
  { number: 25, arabicName: 'الفرقان', englishName: 'Al-Furqan', translation: 'The Criterion', ayahCount: 77, revelationType: 'Meccan', juzStart: 18 },
  { number: 26, arabicName: 'الشعراء', englishName: 'Ash-Shuara', translation: 'The Poets', ayahCount: 227, revelationType: 'Meccan', juzStart: 19 },
  { number: 27, arabicName: 'النمل', englishName: 'An-Naml', translation: 'The Ant', ayahCount: 93, revelationType: 'Meccan', juzStart: 19 },
  { number: 28, arabicName: 'القصص', englishName: 'Al-Qasas', translation: 'The Stories', ayahCount: 88, revelationType: 'Meccan', juzStart: 20 },
  { number: 29, arabicName: 'العنكبوت', englishName: 'Al-Ankabut', translation: 'The Spider', ayahCount: 69, revelationType: 'Meccan', juzStart: 20 },
  { number: 30, arabicName: 'الروم', englishName: 'Ar-Rum', translation: 'The Romans', ayahCount: 60, revelationType: 'Meccan', juzStart: 21 },
  { number: 31, arabicName: 'لقمان', englishName: 'Luqman', translation: 'Luqman', ayahCount: 34, revelationType: 'Meccan', juzStart: 21 },
  { number: 32, arabicName: 'السجدة', englishName: 'As-Sajdah', translation: 'The Prostration', ayahCount: 30, revelationType: 'Meccan', juzStart: 21 },
  { number: 33, arabicName: 'الأحزاب', englishName: 'Al-Ahzab', translation: 'The Combined Forces', ayahCount: 73, revelationType: 'Medinan', juzStart: 21 },
  { number: 34, arabicName: 'سبأ', englishName: 'Saba', translation: 'Sheba', ayahCount: 54, revelationType: 'Meccan', juzStart: 22 },
  { number: 35, arabicName: 'فاطر', englishName: 'Fatir', translation: 'Originator', ayahCount: 45, revelationType: 'Meccan', juzStart: 22 },
  { number: 36, arabicName: 'يس', englishName: 'Ya-Sin', translation: 'Ya Sin', ayahCount: 83, revelationType: 'Meccan', juzStart: 22 },
  { number: 37, arabicName: 'الصافات', englishName: 'As-Saffat', translation: 'Those Who Set the Ranks', ayahCount: 182, revelationType: 'Meccan', juzStart: 23 },
  { number: 38, arabicName: 'ص', englishName: 'Sad', translation: 'The Letter Sad', ayahCount: 88, revelationType: 'Meccan', juzStart: 23 },
  { number: 39, arabicName: 'الزمر', englishName: 'Az-Zumar', translation: 'The Troops', ayahCount: 75, revelationType: 'Meccan', juzStart: 23 },
  { number: 40, arabicName: 'غافر', englishName: 'Ghafir', translation: 'The Forgiver', ayahCount: 85, revelationType: 'Meccan', juzStart: 24 },
  { number: 41, arabicName: 'فصلت', englishName: 'Fussilat', translation: 'Explained in Detail', ayahCount: 54, revelationType: 'Meccan', juzStart: 24 },
  { number: 42, arabicName: 'الشورى', englishName: 'Ash-Shuraa', translation: 'The Consultation', ayahCount: 53, revelationType: 'Meccan', juzStart: 25 },
  { number: 43, arabicName: 'الزخرف', englishName: 'Az-Zukhruf', translation: 'The Ornaments of Gold', ayahCount: 89, revelationType: 'Meccan', juzStart: 25 },
  { number: 44, arabicName: 'الدخان', englishName: 'Ad-Dukhan', translation: 'The Smoke', ayahCount: 59, revelationType: 'Meccan', juzStart: 25 },
  { number: 45, arabicName: 'الجاثية', englishName: 'Al-Jathiyah', translation: 'The Crouching', ayahCount: 37, revelationType: 'Meccan', juzStart: 25 },
  { number: 46, arabicName: 'الأحقاف', englishName: 'Al-Ahqaf', translation: 'The Wind-Curved Sandhills', ayahCount: 35, revelationType: 'Meccan', juzStart: 26 },
  { number: 47, arabicName: 'محمد', englishName: 'Muhammad', translation: 'Muhammad', ayahCount: 38, revelationType: 'Medinan', juzStart: 26 },
  { number: 48, arabicName: 'الفتح', englishName: 'Al-Fath', translation: 'The Victory', ayahCount: 29, revelationType: 'Medinan', juzStart: 26 },
  { number: 49, arabicName: 'الحجرات', englishName: 'Al-Hujurat', translation: 'The Rooms', ayahCount: 18, revelationType: 'Medinan', juzStart: 26 },
  { number: 50, arabicName: 'ق', englishName: 'Qaf', translation: 'The Letter Qaf', ayahCount: 45, revelationType: 'Meccan', juzStart: 26 },
  { number: 51, arabicName: 'الذاريات', englishName: 'Adh-Dhariyat', translation: 'The Winnowing Winds', ayahCount: 60, revelationType: 'Meccan', juzStart: 26 },
  { number: 52, arabicName: 'الطور', englishName: 'At-Tur', translation: 'The Mount', ayahCount: 49, revelationType: 'Meccan', juzStart: 27 },
  { number: 53, arabicName: 'النجم', englishName: 'An-Najm', translation: 'The Star', ayahCount: 62, revelationType: 'Meccan', juzStart: 27 },
  { number: 54, arabicName: 'القمر', englishName: 'Al-Qamar', translation: 'The Moon', ayahCount: 55, revelationType: 'Meccan', juzStart: 27 },
  { number: 55, arabicName: 'الرحمن', englishName: 'Ar-Rahman', translation: 'The Beneficent', ayahCount: 78, revelationType: 'Medinan', juzStart: 27 },
  { number: 56, arabicName: 'الواقعة', englishName: 'Al-Waqiah', translation: 'The Inevitable', ayahCount: 96, revelationType: 'Meccan', juzStart: 27 },
  { number: 57, arabicName: 'الحديد', englishName: 'Al-Hadid', translation: 'The Iron', ayahCount: 29, revelationType: 'Medinan', juzStart: 27 },
  { number: 58, arabicName: 'المجادلة', englishName: 'Al-Mujadila', translation: 'The Pleading Woman', ayahCount: 22, revelationType: 'Medinan', juzStart: 28 },
  { number: 59, arabicName: 'الحشر', englishName: 'Al-Hashr', translation: 'The Exile', ayahCount: 24, revelationType: 'Medinan', juzStart: 28 },
  { number: 60, arabicName: 'الممتحنة', englishName: 'Al-Mumtahanah', translation: 'She That Is to Be Examined', ayahCount: 13, revelationType: 'Medinan', juzStart: 28 },
  { number: 61, arabicName: 'الصف', englishName: 'As-Saf', translation: 'The Ranks', ayahCount: 14, revelationType: 'Medinan', juzStart: 28 },
  { number: 62, arabicName: 'الجمعة', englishName: 'Al-Jumuah', translation: 'The Congregation', ayahCount: 11, revelationType: 'Medinan', juzStart: 28 },
  { number: 63, arabicName: 'المنافقون', englishName: 'Al-Munafiqun', translation: 'The Hypocrites', ayahCount: 11, revelationType: 'Medinan', juzStart: 28 },
  { number: 64, arabicName: 'التغابن', englishName: 'At-Taghabun', translation: 'The Mutual Disillusion', ayahCount: 18, revelationType: 'Medinan', juzStart: 28 },
  { number: 65, arabicName: 'الطلاق', englishName: 'At-Talaq', translation: 'The Divorce', ayahCount: 12, revelationType: 'Medinan', juzStart: 28 },
  { number: 66, arabicName: 'التحريم', englishName: 'At-Tahrim', translation: 'The Prohibition', ayahCount: 12, revelationType: 'Medinan', juzStart: 28 },
  { number: 67, arabicName: 'الملك', englishName: 'Al-Mulk', translation: 'The Sovereignty', ayahCount: 30, revelationType: 'Meccan', juzStart: 29 },
  { number: 68, arabicName: 'القلم', englishName: 'Al-Qalam', translation: 'The Pen', ayahCount: 52, revelationType: 'Meccan', juzStart: 29 },
  { number: 69, arabicName: 'الحاقة', englishName: 'Al-Haqqah', translation: 'The Reality', ayahCount: 52, revelationType: 'Meccan', juzStart: 29 },
  { number: 70, arabicName: 'المعارج', englishName: 'Al-Maarij', translation: 'The Ascending Stairways', ayahCount: 44, revelationType: 'Meccan', juzStart: 29 },
  { number: 71, arabicName: 'نوح', englishName: 'Nuh', translation: 'Noah', ayahCount: 28, revelationType: 'Meccan', juzStart: 29 },
  { number: 72, arabicName: 'الجن', englishName: 'Al-Jinn', translation: 'The Jinn', ayahCount: 28, revelationType: 'Meccan', juzStart: 29 },
  { number: 73, arabicName: 'المزمل', englishName: 'Al-Muzzammil', translation: 'The Enshrouded One', ayahCount: 20, revelationType: 'Meccan', juzStart: 29 },
  { number: 74, arabicName: 'المدثر', englishName: 'Al-Muddaththir', translation: 'The Cloaked One', ayahCount: 56, revelationType: 'Meccan', juzStart: 29 },
  { number: 75, arabicName: 'القيامة', englishName: 'Al-Qiyamah', translation: 'The Resurrection', ayahCount: 40, revelationType: 'Meccan', juzStart: 29 },
  { number: 76, arabicName: 'الإنسان', englishName: 'Al-Insan', translation: 'The Man', ayahCount: 31, revelationType: 'Medinan', juzStart: 29 },
  { number: 77, arabicName: 'المرسلات', englishName: 'Al-Mursalat', translation: 'The Emissaries', ayahCount: 50, revelationType: 'Meccan', juzStart: 29 },
  { number: 78, arabicName: 'النبأ', englishName: 'An-Naba', translation: 'The Tidings', ayahCount: 40, revelationType: 'Meccan', juzStart: 30 },
  { number: 79, arabicName: 'النازعات', englishName: 'An-Naziat', translation: 'Those Who Drag Forth', ayahCount: 46, revelationType: 'Meccan', juzStart: 30 },
  { number: 80, arabicName: 'عبس', englishName: 'Abasa', translation: 'He Frowned', ayahCount: 42, revelationType: 'Meccan', juzStart: 30 },
  { number: 81, arabicName: 'التكوير', englishName: 'At-Takwir', translation: 'The Overthrowing', ayahCount: 29, revelationType: 'Meccan', juzStart: 30 },
  { number: 82, arabicName: 'الإنفطار', englishName: 'Al-Infitar', translation: 'The Cleaving', ayahCount: 19, revelationType: 'Meccan', juzStart: 30 },
  { number: 83, arabicName: 'المطففين', englishName: 'Al-Mutaffifin', translation: 'The Defrauding', ayahCount: 36, revelationType: 'Meccan', juzStart: 30 },
  { number: 84, arabicName: 'الإنشقاق', englishName: 'Al-Inshiqaq', translation: 'The Sundering', ayahCount: 25, revelationType: 'Meccan', juzStart: 30 },
  { number: 85, arabicName: 'البروج', englishName: 'Al-Buruj', translation: 'The Mansions of the Stars', ayahCount: 22, revelationType: 'Meccan', juzStart: 30 },
  { number: 86, arabicName: 'الطارق', englishName: 'At-Tariq', translation: 'The Nightcommer', ayahCount: 17, revelationType: 'Meccan', juzStart: 30 },
  { number: 87, arabicName: 'الأعلى', englishName: 'Al-Ala', translation: 'The Most High', ayahCount: 19, revelationType: 'Meccan', juzStart: 30 },
  { number: 88, arabicName: 'الغاشية', englishName: 'Al-Ghashiyah', translation: 'The Overwhelming', ayahCount: 26, revelationType: 'Meccan', juzStart: 30 },
  { number: 89, arabicName: 'الفجر', englishName: 'Al-Fajr', translation: 'The Dawn', ayahCount: 30, revelationType: 'Meccan', juzStart: 30 },
  { number: 90, arabicName: 'البلد', englishName: 'Al-Balad', translation: 'The City', ayahCount: 20, revelationType: 'Meccan', juzStart: 30 },
  { number: 91, arabicName: 'الشمس', englishName: 'Ash-Shams', translation: 'The Sun', ayahCount: 15, revelationType: 'Meccan', juzStart: 30 },
  { number: 92, arabicName: 'الليل', englishName: 'Al-Layl', translation: 'The Night', ayahCount: 21, revelationType: 'Meccan', juzStart: 30 },
  { number: 93, arabicName: 'الضحى', englishName: 'Ad-Duhaa', translation: 'The Morning Hours', ayahCount: 11, revelationType: 'Meccan', juzStart: 30 },
  { number: 94, arabicName: 'الشرح', englishName: 'Ash-Sharh', translation: 'The Relief', ayahCount: 8, revelationType: 'Meccan', juzStart: 30 },
  { number: 95, arabicName: 'التين', englishName: 'At-Tin', translation: 'The Fig', ayahCount: 8, revelationType: 'Meccan', juzStart: 30 },
  { number: 96, arabicName: 'العلق', englishName: 'Al-Alaq', translation: 'The Clot', ayahCount: 19, revelationType: 'Meccan', juzStart: 30 },
  { number: 97, arabicName: 'القدر', englishName: 'Al-Qadr', translation: 'The Power', ayahCount: 5, revelationType: 'Meccan', juzStart: 30 },
  { number: 98, arabicName: 'البينة', englishName: 'Al-Bayyinah', translation: 'The Clear Proof', ayahCount: 8, revelationType: 'Medinan', juzStart: 30 },
  { number: 99, arabicName: 'الزلزلة', englishName: 'Az-Zalzalah', translation: 'The Earthquake', ayahCount: 8, revelationType: 'Medinan', juzStart: 30 },
  { number: 100, arabicName: 'العاديات', englishName: 'Al-Adiyat', translation: 'The Courser', ayahCount: 11, revelationType: 'Meccan', juzStart: 30 },
  { number: 101, arabicName: 'القارعة', englishName: 'Al-Qariah', translation: 'The Calamity', ayahCount: 11, revelationType: 'Meccan', juzStart: 30 },
  { number: 102, arabicName: 'التكاثر', englishName: 'At-Takathur', translation: 'The Rivalry in World Increase', ayahCount: 8, revelationType: 'Meccan', juzStart: 30 },
  { number: 103, arabicName: 'العصر', englishName: 'Al-Asr', translation: 'The Declining Day', ayahCount: 3, revelationType: 'Meccan', juzStart: 30 },
  { number: 104, arabicName: 'الهمزة', englishName: 'Al-Humazah', translation: 'The Traducer', ayahCount: 9, revelationType: 'Meccan', juzStart: 30 },
  { number: 105, arabicName: 'الفيل', englishName: 'Al-Fil', translation: 'The Elephant', ayahCount: 5, revelationType: 'Meccan', juzStart: 30 },
  { number: 106, arabicName: 'قريش', englishName: 'Quraysh', translation: 'Quraysh', ayahCount: 4, revelationType: 'Meccan', juzStart: 30 },
  { number: 107, arabicName: 'الماعون', englishName: 'Al-Maun', translation: 'The Small Kindnesses', ayahCount: 7, revelationType: 'Meccan', juzStart: 30 },
  { number: 108, arabicName: 'الكوثر', englishName: 'Al-Kawthar', translation: 'The Abundance', ayahCount: 3, revelationType: 'Meccan', juzStart: 30 },
  { number: 109, arabicName: 'الكافرون', englishName: 'Al-Kafirun', translation: 'The Disbelievers', ayahCount: 6, revelationType: 'Meccan', juzStart: 30 },
  { number: 110, arabicName: 'النصر', englishName: 'An-Nasr', translation: 'The Divine Support', ayahCount: 3, revelationType: 'Medinan', juzStart: 30 },
  { number: 111, arabicName: 'المسد', englishName: 'Al-Masad', translation: 'The Palm Fiber', ayahCount: 5, revelationType: 'Meccan', juzStart: 30 },
  { number: 112, arabicName: 'الإخلاص', englishName: 'Al-Ikhlas', translation: 'The Sincerity', ayahCount: 4, revelationType: 'Meccan', juzStart: 30 },
  { number: 113, arabicName: 'الفلق', englishName: 'Al-Falaq', translation: 'The Daybreak', ayahCount: 5, revelationType: 'Meccan', juzStart: 30 },
  { number: 114, arabicName: 'الناس', englishName: 'An-Nas', translation: 'Mankind', ayahCount: 6, revelationType: 'Meccan', juzStart: 30 },
];

export const DAILY_VERSES: Array<{
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  arabic: string;
  translation: string;
  reflection: string;
}> = [
  {
    surahNumber: 94,
    ayahNumber: 5,
    surahName: 'Ash-Sharh',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    translation: 'For indeed, with hardship will be ease. Indeed, with hardship will be ease.',
    reflection: 'In Arabic grammar, "al-usr" (the hardship) is definite and singular, while "yusran" (ease) is indefinite and repeated—scholars note that one hardship can never overcome two eases.',
  },
  {
    surahNumber: 2,
    ayahNumber: 286,
    surahName: 'Al-Baqarah',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    translation: 'Allah does not burden a soul beyond that it can bear.',
    reflection: 'Every test that arrives in your life has already been measured against the capacity Allah placed within your heart.',
  },
  {
    surahNumber: 13,
    ayahNumber: 28,
    surahName: 'Ar-Rad',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    translation: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    reflection: 'True serenity is not the absence of noise around us, but the steady presence of remembrance within us.',
  },
  {
    surahNumber: 2,
    ayahNumber: 152,
    surahName: 'Al-Baqarah',
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    translation: 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
    reflection: 'When you turn to Allah in quiet dhikr or gratitude, the Creator of the heavens mentions you in return.',
  },
  {
    surahNumber: 39,
    ayahNumber: 53,
    surahName: 'Az-Zumar',
    arabic: 'قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ',
    translation: 'Say, "O My servants who have transgressed against themselves, do not despair of the mercy of Allah."',
    reflection: 'Hope is an act of worship. No matter how far one feels, the door of sincere tawbah remains open.',
  },
  {
    surahNumber: 65,
    ayahNumber: 3,
    surahName: 'At-Talaq',
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    translation: 'And whoever relies upon Allah—then He is sufficient for him.',
    reflection: 'Tawakkul is tying your camel with excellence and then entrusting the outcome completely to the One who holds all affairs.',
  },
  {
    surahNumber: 16,
    ayahNumber: 97,
    surahName: 'An-Nahl',
    arabic: 'مَنْ عَمِلَ صَالِحًا مِّن ذَكَرٍ أَوْ أُنثَىٰ وَهُوَ مُؤْمِنٌ فَلَنُحْيِيَنَّهُ حَيَاةً طَيِّبَةً',
    translation: 'Whoever does righteousness, whether male or female, while a believer—We will surely cause them to live a good life.',
    reflection: 'A "hayatan tayyibah" (good life) begins in this world through contentment, purpose, and peace of conscience.',
  },
];

// Bundled offline fallback verses so core Surahs work immediately even before network fetch
export const BUNDLED_SURAHS: Record<number, AyahData[]> = {
  1: [
    {
      numberInSurah: 1,
      globalNumber: 1,
      verseKey: '1:1',
      textUthmani: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
      textIndopak: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ',
      translation: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
      tafsir: 'Every Surah except At-Tawbah opens with the Basmalah, anchoring all action in the comprehensive mercy (Ar-Rahman) and enduring, specific compassion (Ar-Rahim) of Allah.',
      words: [
        { position: 1, arabicUthmani: 'بِسْمِ', transliteration: 'Bismi', translation: 'In the name' },
        { position: 2, arabicUthmani: 'ٱللَّهِ', transliteration: 'Allahi', translation: 'of Allah' },
        { position: 3, arabicUthmani: 'ٱلرَّحْمَـٰنِ', transliteration: 'Ar-Rahmani', translation: 'the Most Gracious' },
        { position: 4, arabicUthmani: 'ٱلرَّحِيمِ', transliteration: 'Ar-Rahimi', translation: 'the Most Merciful' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3',
    },
    {
      numberInSurah: 2,
      globalNumber: 2,
      verseKey: '1:2',
      textUthmani: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ',
      textIndopak: 'اَلْحَمْدُ لِلّٰهِ رَبِّ الْعٰلَمِیْنَ',
      translation: '[All] praise is [due] to Allah, Lord of the worlds—',
      tafsir: 'Al-Hamd combines love, reverence, and gratitude exclusively for Allah, the Nurturer and Sustainer (Rabb) of all realms of existence.',
      words: [
        { position: 1, arabicUthmani: 'ٱلْحَمْدُ', transliteration: 'Al-hamdu', translation: 'All praise' },
        { position: 2, arabicUthmani: 'لِلَّهِ', transliteration: 'lillahi', translation: 'is for Allah' },
        { position: 3, arabicUthmani: 'رَبِّ', transliteration: 'Rabbi', translation: 'Lord' },
        { position: 4, arabicUthmani: 'ٱلْعَـٰلَمِينَ', transliteration: 'al-alamina', translation: 'of the worlds' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/2.mp3',
    },
    {
      numberInSurah: 3,
      globalNumber: 3,
      verseKey: '1:3',
      textUthmani: 'ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
      textIndopak: 'الرَّحْمٰنِ الرَّحِیْمِ',
      translation: 'The Entirely Merciful, the Especially Merciful,',
      tafsir: 'Allah introduces His Lordship primarily through mercy before mentioning sovereignty over the Day of Recompense.',
      words: [
        { position: 1, arabicUthmani: 'ٱلرَّحْمَـٰنِ', transliteration: 'Ar-Rahmani', translation: 'The Most Gracious' },
        { position: 2, arabicUthmani: 'ٱلرَّحِيمِ', transliteration: 'Ar-Rahimi', translation: 'The Most Merciful' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/3.mp3',
    },
    {
      numberInSurah: 4,
      globalNumber: 4,
      verseKey: '1:4',
      textUthmani: 'مَـٰلِكِ يَوْمِ ٱلدِّينِ',
      textIndopak: 'مٰلِكِ یَوْمِ الدِّیْنِ',
      translation: 'Sovereign of the Day of Recompense.',
      tafsir: 'Balance of hope and accountability: He is the sole Owner and Judge on the Day every deed is weighed with justice and mercy.',
      words: [
        { position: 1, arabicUthmani: 'مَـٰلِكِ', transliteration: 'Maliki', translation: 'Master / Sovereign' },
        { position: 2, arabicUthmani: 'يَوْمِ', transliteration: 'yawmi', translation: 'of the Day' },
        { position: 3, arabicUthmani: 'ٱلدِّينِ', transliteration: 'ad-dini', translation: 'of Judgment' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/4.mp3',
    },
    {
      numberInSurah: 5,
      globalNumber: 5,
      verseKey: '1:5',
      textUthmani: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
      textIndopak: 'اِیَّاكَ نَعْبُدُ وَ اِیَّاكَ نَسْتَعِیْنُ',
      translation: 'It is You we worship and You we ask for help.',
      tafsir: 'The pivot of the Surah and the essence of Tawhid: placing "You alone" first signifies exclusivity in devotion and reliance.',
      words: [
        { position: 1, arabicUthmani: 'إِيَّاكَ', transliteration: 'Iyyaka', translation: 'You alone' },
        { position: 2, arabicUthmani: 'نَعْبُدُ', transliteration: 'nabudu', translation: 'we worship' },
        { position: 3, arabicUthmani: 'وَإِيَّاكَ', transliteration: 'wa iyyaka', translation: 'and You alone' },
        { position: 4, arabicUthmani: 'نَسْتَعِينُ', transliteration: 'nastainu', translation: 'we ask for help' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/5.mp3',
    },
    {
      numberInSurah: 6,
      globalNumber: 6,
      verseKey: '1:6',
      textUthmani: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ',
      textIndopak: 'اِهْدِنَا الصِّرَاطَ الْمُسْتَقِیْمَ',
      translation: 'Guide us to the straight path—',
      tafsir: 'The believer asks for guidance in every unit of prayer: clarity to know the truth, strength to walk it, and steadfastness upon it.',
      words: [
        { position: 1, arabicUthmani: 'ٱهْدِنَا', transliteration: 'Ihdina', translation: 'Guide us' },
        { position: 2, arabicUthmani: 'ٱلصِّرَٰطَ', transliteration: 'as-sirata', translation: 'to the path' },
        { position: 3, arabicUthmani: 'ٱلْمُسْتَقِيمَ', transliteration: 'al-mustaqima', translation: 'the straight' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6.mp3',
    },
    {
      numberInSurah: 7,
      globalNumber: 7,
      verseKey: '1:7',
      textUthmani: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ',
      textIndopak: 'صِرَاطَ الَّذِیْنَ اَنْعَمْتَ عَلَیْهِمْ ۙ غَیْرِ الْمَغْضُوْبِ عَلَیْهِمْ وَ لَا الضَّآلِّیْنَ',
      translation: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.',
      tafsir: 'The path of the prophets, the truthful, the martyrs, and the righteous—joining sound knowledge with sincere action.',
      words: [
        { position: 1, arabicUthmani: 'صِرَٰطَ', transliteration: 'Sirata', translation: 'The path' },
        { position: 2, arabicUthmani: 'ٱلَّذِينَ', transliteration: 'alladhina', translation: 'of those' },
        { position: 3, arabicUthmani: 'أَنْعَمْتَ', transliteration: 'anamta', translation: 'You bestowed favor' },
        { position: 4, arabicUthmani: 'عَلَيْهِمْ', transliteration: 'alayhim', translation: 'upon them' },
        { position: 5, arabicUthmani: 'غَيْرِ', transliteration: 'ghayri', translation: 'not of' },
        { position: 6, arabicUthmani: 'ٱلْمَغْضُوبِ', transliteration: 'al-maghdubi', translation: 'those who earned anger' },
        { position: 7, arabicUthmani: 'عَلَيْهِمْ', transliteration: 'alayhim', translation: 'upon them' },
        { position: 8, arabicUthmani: 'وَلَا', transliteration: 'wa la', translation: 'and not' },
        { position: 9, arabicUthmani: 'ٱلضَّآلِّينَ', transliteration: 'ad-dallina', translation: 'those who went astray' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/7.mp3',
    },
  ],
  103: [
    {
      numberInSurah: 1,
      globalNumber: 6177,
      verseKey: '103:1',
      textUthmani: 'وَٱلْعَصْرِ',
      textIndopak: 'وَالْعَصْرِ',
      translation: 'By time,',
      tafsir: 'Allah swears by time—the most precious vessel of human life—drawing attention to its swift passage.',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6177.mp3',
    },
    {
      numberInSurah: 2,
      globalNumber: 6178,
      verseKey: '103:2',
      textUthmani: 'إِنَّ ٱلْإِنسَـٰنَ لَفِى خُسْرٍ',
      textIndopak: 'اِنَّ الْاِنْسَانَ لَفِیْ خُسْرٍ',
      translation: 'Indeed, mankind is in loss,',
      tafsir: 'Without anchor and purpose, every passing day diminishes our remaining hours.',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6178.mp3',
    },
    {
      numberInSurah: 3,
      globalNumber: 6179,
      verseKey: '103:3',
      textUthmani: 'إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّـٰلِحَـٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ',
      textIndopak: 'اِلَّا الَّذِیْنَ اٰمَنُوْا وَ عَمِلُوا الصّٰلِحٰتِ وَ تَوَاصَوْا بِالْحَقِّ ۙ وَ تَوَاصَوْا بِالصَّبْرِ',
      translation: 'Except for those who have believed and done righteous deeds and advised each other to truth and advised each other to patience.',
      tafsir: 'Imam al-Shafi‘i remarked that if people reflected solely on this Surah, it would suffice them: faith, righteous action, mutual counsel to truth, and patience.',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6179.mp3',
    },
  ],
  108: [
    {
      numberInSurah: 1,
      globalNumber: 6205,
      verseKey: '108:1',
      textUthmani: 'إِنَّآ أَعْطَيْنَـٰكَ ٱلْكَوْثَرَ',
      textIndopak: 'اِنَّاۤ اَعْطَیْنٰكَ الْكَوْثَرَ',
      translation: 'Indeed, We have granted you, [O Muhammad], al-Kawthar.',
      tafsir: 'Al-Kawthar signifies abundant goodness in this life and the next, including the River of Al-Kawthar in Paradise.',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6205.mp3',
    },
    {
      numberInSurah: 2,
      globalNumber: 6206,
      verseKey: '108:2',
      textUthmani: 'فَصَلِّ لِرَبِّكَ وَٱنْحَرْ',
      textIndopak: 'فَصَلِّ لِرَبِّكَ وَ انْحَرْ',
      translation: 'So pray to your Lord and sacrifice [to Him alone].',
      tafsir: 'Gratitude for divine abundance manifests in devoted prayer and selfless giving for Allah alone.',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6206.mp3',
    },
    {
      numberInSurah: 3,
      globalNumber: 6207,
      verseKey: '108:3',
      textUthmani: 'إِنَّ شَانِئَكَ هُوَ ٱلْأَبْتَرُ',
      textIndopak: 'اِنَّ شَانِئَكَ هُوَ الْاَبْتَرُ',
      translation: 'Indeed, your enemy is the one cut off.',
      tafsir: 'Legacy belongs to truth and revelation, never to those who mock it.',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6207.mp3',
    },
  ],
  112: [
    {
      numberInSurah: 1,
      globalNumber: 6222,
      verseKey: '112:1',
      textUthmani: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
      textIndopak: 'قُلْ هُوَ اللّٰهُ اَحَدٌ',
      translation: 'Say, "He is Allah, [who is] One,',
      tafsir: 'Pure, indivisible Oneness (Ahad)—unique in His Essence, Names, Attributes, and right to worship.',
      words: [
        { position: 1, arabicUthmani: 'قُلْ', transliteration: 'Qul', translation: 'Say' },
        { position: 2, arabicUthmani: 'هُوَ', transliteration: 'Huwa', translation: 'He is' },
        { position: 3, arabicUthmani: 'ٱللَّهُ', transliteration: 'Allahu', translation: 'Allah' },
        { position: 4, arabicUthmani: 'أَحَدٌ', transliteration: 'Ahad', translation: 'the One' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6222.mp3',
    },
    {
      numberInSurah: 2,
      globalNumber: 6223,
      verseKey: '112:2',
      textUthmani: 'ٱللَّهُ ٱلصَّمَدُ',
      textIndopak: 'اَللّٰهُ الصَّمَدُ',
      translation: 'Allah, the Eternal Refuge.',
      tafsir: 'As-Samad: the Self-Sufficient Master upon whom all creation depends while He needs nothing.',
      words: [
        { position: 1, arabicUthmani: 'ٱللَّهُ', transliteration: 'Allahu', translation: 'Allah' },
        { position: 2, arabicUthmani: 'ٱلصَّمَدُ', transliteration: 'As-Samad', translation: 'the Eternal Refuge' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6223.mp3',
    },
    {
      numberInSurah: 3,
      globalNumber: 6224,
      verseKey: '112:3',
      textUthmani: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
      textIndopak: 'لَمْ یَلِدْ ۙ وَ لَمْ یُوْلَدْ',
      translation: 'He neither begets nor is born,',
      tafsir: 'Transcendent above biological origin, offspring, or beginning.',
      words: [
        { position: 1, arabicUthmani: 'لَمْ', transliteration: 'Lam', translation: 'Not' },
        { position: 2, arabicUthmani: 'يَلِدْ', transliteration: 'yalid', translation: 'He begets' },
        { position: 3, arabicUthmani: 'وَلَمْ', transliteration: 'wa lam', translation: 'and not' },
        { position: 4, arabicUthmani: 'يُولَدْ', transliteration: 'yulad', translation: 'was He born' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6224.mp3',
    },
    {
      numberInSurah: 4,
      globalNumber: 6225,
      verseKey: '112:4',
      textUthmani: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ',
      textIndopak: 'وَ لَمْ یَكُنْ لَّهٗ كُفُوًا اَحَدٌ',
      translation: 'Nor is there to Him any equivalent."',
      tafsir: 'Equal in reward to one-third of the Quran (Sahih al-Bukhari), summarizing the entire foundation of Tawhid.',
      words: [
        { position: 1, arabicUthmani: 'وَلَمْ', transliteration: 'Wa lam', translation: 'And not' },
        { position: 2, arabicUthmani: 'يَكُن', transliteration: 'yakun', translation: 'is' },
        { position: 3, arabicUthmani: 'لَّهُۥ', transliteration: 'lahu', translation: 'for Him' },
        { position: 4, arabicUthmani: 'كُفُوًا', transliteration: 'kufuwan', translation: 'equivalent' },
        { position: 5, arabicUthmani: 'أَحَدٌۢ', transliteration: 'ahad', translation: 'anyone' },
      ],
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6225.mp3',
    },
  ],
  113: [
    {
      numberInSurah: 1,
      globalNumber: 6226,
      verseKey: '113:1',
      textUthmani: 'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ',
      textIndopak: 'قُلْ اَعُوْذُ بِرَبِّ الْفَلَقِ',
      translation: 'Say, "I seek refuge in the Lord of daybreak',
      tafsir: 'The One who splits the darkness of night with dawn is able to dispel every hidden harm.',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6226.mp3',
    },
    {
      numberInSurah: 2,
      globalNumber: 6227,
      verseKey: '113:2',
      textUthmani: 'مِن شَرِّ مَا خَلَقَ',
      textIndopak: 'مِنْ شَرِّ مَا خَلَقَ',
      translation: 'From the evil of that which He created',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6227.mp3',
    },
    {
      numberInSurah: 3,
      globalNumber: 6228,
      verseKey: '113:3',
      textUthmani: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ',
      textIndopak: 'وَ مِنْ شَرِّ غَاسِقٍ اِذَا وَقَبَ',
      translation: 'And from the evil of darkness when it settles',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6228.mp3',
    },
    {
      numberInSurah: 4,
      globalNumber: 6229,
      verseKey: '113:4',
      textUthmani: 'وَمِن شَرِّ ٱلنَّفَّـٰثَـٰتِ فِى ٱلْعُقَدِ',
      textIndopak: 'وَ مِنْ شَرِّ النَّفّٰثٰتِ فِی الْعُقَدِ',
      translation: 'And from the evil of the blowers in knots',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6229.mp3',
    },
    {
      numberInSurah: 5,
      globalNumber: 6230,
      verseKey: '113:5',
      textUthmani: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
      textIndopak: 'وَ مِنْ شَرِّ حَاسِدٍ اِذَا حَسَدَ',
      translation: 'And from the evil of an envier when he envies."',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6230.mp3',
    },
  ],
  114: [
    {
      numberInSurah: 1,
      globalNumber: 6231,
      verseKey: '114:1',
      textUthmani: 'قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ',
      textIndopak: 'قُلْ اَعُوْذُ بِرَبِّ النَّاسِ',
      translation: 'Say, "I seek refuge in the Lord of mankind,',
      tafsir: 'The closing Surah of the Quran turns inward, seeking Allah’s protection over the human heart through His Lordship, Sovereignty, and Divinity.',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6231.mp3',
    },
    {
      numberInSurah: 2,
      globalNumber: 6232,
      verseKey: '114:2',
      textUthmani: 'مَلِكِ ٱلنَّاسِ',
      textIndopak: 'مَلِكِ النَّاسِ',
      translation: 'The Sovereign of mankind,',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6232.mp3',
    },
    {
      numberInSurah: 3,
      globalNumber: 6233,
      verseKey: '114:3',
      textUthmani: 'إِلَـٰهِ ٱلنَّاسِ',
      textIndopak: 'اِلٰهِ النَّاسِ',
      translation: 'The God of mankind,',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6233.mp3',
    },
    {
      numberInSurah: 4,
      globalNumber: 6234,
      verseKey: '114:4',
      textUthmani: 'مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ',
      textIndopak: 'مِنْ شَرِّ الْوَسْوَاسِ ۙ الْخَنَّاسِ',
      translation: 'From the evil of the retreating whisperer—',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6234.mp3',
    },
    {
      numberInSurah: 5,
      globalNumber: 6235,
      verseKey: '114:5',
      textUthmani: 'ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ',
      textIndopak: 'الَّذِیْ یُوَسْوِسُ فِیْ صُدُوْرِ النَّاسِ',
      translation: 'Who whispers [evil] into the breasts of mankind—',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6235.mp3',
    },
    {
      numberInSurah: 6,
      globalNumber: 6236,
      verseKey: '114:6',
      textUthmani: 'مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ',
      textIndopak: 'مِنَ الْجِنَّةِ وَ النَّاسِ',
      translation: 'From among the jinn and mankind."',
      audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/6236.mp3',
    },
  ],
};

export const RECITERS: Array<{ id: 'ar.alafasy' | 'ar.abdulbasitmurattal' | 'ar.husary' | 'ar.abdurrahmaansudais'; name: string; style: string }> = [
  { id: 'ar.alafasy', name: 'Mishary Rashid Alafasy', style: 'Murattal · Clear Tajweed' },
  { id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary', style: 'Measured · Ideal for Hifz' },
  { id: 'ar.abdulbasitmurattal', name: 'Abdul Basit Abdus Samad', style: 'Classic Murattal' },
  { id: 'ar.abdurrahmaansudais', name: 'Abdur-Rahman as-Sudais', style: 'Haramayn Recitation' },
];

export const TRANSLATION_EDITIONS: ReadonlyArray<{
  id: number;
  name: string;
  author: string;
  language: string;
  direction: 'ltr' | 'rtl';
}> = [
  { id: 20, name: 'Saheeh International', author: 'Saheeh International', language: 'English', direction: 'ltr' },
  { id: 85, name: 'M.A.S. Abdel Haleem', author: 'Oxford World’s Classics', language: 'English', direction: 'ltr' },
  { id: 84, name: 'Mufti Taqi Usmani', author: 'Mufti Muhammad Taqi Usmani', language: 'English', direction: 'ltr' },
  { id: 149, name: 'Bridges’ Translation', author: 'Fadel Soliman', language: 'English', direction: 'ltr' },
  { id: 234, name: 'Fatah Muhammad Jalandhry', author: 'Fatah Muhammad Jalandhry', language: 'Urdu', direction: 'rtl' },
  { id: 97, name: 'Tafheem ul Quran', author: 'Syed Abul Ala Maududi', language: 'Urdu', direction: 'rtl' },
  { id: 31, name: 'Muhammad Hamidullah', author: 'Muhammad Hamidullah', language: 'French', direction: 'ltr' },
  { id: 33, name: 'Kemenag Indonesia', author: 'Indonesian Islamic Affairs Ministry', language: 'Indonesian', direction: 'ltr' },
  { id: 77, name: 'Diyanet İşleri', author: 'Turkish Presidency of Religious Affairs', language: 'Turkish', direction: 'ltr' },
];

export const TAFSIR_EDITIONS: ReadonlyArray<{
  id: number;
  name: string;
  author: string;
  language: string;
  direction: 'ltr' | 'rtl';
}> = [
  { id: 169, name: 'Tafsir Ibn Kathir', author: 'Hafiz Ibn Kathir (Abridged)', language: 'English', direction: 'ltr' },
  { id: 168, name: 'Ma‘arif al-Qur’an', author: 'Mufti Muhammad Shafi', language: 'English', direction: 'ltr' },
  { id: 817, name: 'Tazkirul Quran', author: 'Maulana Wahiduddin Khan', language: 'English', direction: 'ltr' },
  { id: 16, name: 'التفسير الميسر', author: 'King Fahd Complex (Al-Muyassar)', language: 'Arabic', direction: 'rtl' },
];

/**
 * Standard chronological revelation order (1..114) mapped by Surah number (1..114).
 */
export const REVELATION_ORDER: Readonly<Record<number, number>> = {
  96: 1, 68: 2, 73: 3, 74: 4, 1: 5, 111: 6, 81: 7, 87: 8, 92: 9, 89: 10,
  93: 11, 94: 12, 103: 13, 100: 14, 108: 15, 102: 16, 107: 17, 109: 18, 105: 19, 113: 20,
  114: 21, 112: 22, 53: 23, 80: 24, 97: 25, 91: 26, 85: 27, 95: 28, 106: 29, 101: 30,
  75: 31, 104: 32, 77: 33, 50: 34, 90: 35, 86: 36, 54: 37, 38: 38, 7: 39, 72: 40,
  36: 41, 25: 42, 35: 43, 19: 44, 20: 45, 56: 46, 26: 47, 27: 48, 28: 49, 17: 50,
  10: 51, 11: 52, 12: 53, 15: 54, 6: 55, 37: 56, 31: 57, 34: 58, 39: 59, 40: 60,
  41: 61, 42: 62, 43: 63, 44: 64, 45: 65, 46: 66, 51: 67, 88: 68, 18: 69, 16: 70,
  71: 71, 14: 72, 21: 73, 23: 74, 32: 75, 52: 76, 67: 77, 69: 78, 70: 79, 78: 80,
  79: 81, 82: 82, 84: 83, 30: 84, 29: 85, 83: 86, 2: 87, 8: 88, 3: 89, 33: 90,
  60: 91, 4: 92, 99: 93, 57: 94, 47: 95, 13: 96, 55: 97, 76: 98, 65: 99, 98: 100,
  59: 101, 24: 102, 22: 103, 63: 104, 58: 105, 49: 106, 66: 107, 64: 108, 61: 109, 62: 110,
  48: 111, 5: 112, 9: 113, 110: 114,
};

export interface JuzMeta {
  number: number;
  arabicName: string;
  startRef: string;
  startSurah: number;
  startAyah: number;
  startPage: number;
}

export const JUZ_METADATA: ReadonlyArray<JuzMeta> = [
  { number: 1, arabicName: 'آلم', startRef: 'Al-Fatihah 1:1', startSurah: 1, startAyah: 1, startPage: 1 },
  { number: 2, arabicName: 'سَيَقُولُ', startRef: 'Al-Baqarah 2:142', startSurah: 2, startAyah: 142, startPage: 22 },
  { number: 3, arabicName: 'تِلْكَ الرُّسُلُ', startRef: 'Al-Baqarah 2:253', startSurah: 2, startAyah: 253, startPage: 42 },
  { number: 4, arabicName: 'لَنْ تَنَالُوا', startRef: 'Ali Imran 3:93', startSurah: 3, startAyah: 93, startPage: 62 },
  { number: 5, arabicName: 'وَالْمُحْصَنَاتُ', startRef: 'An-Nisa 4:24', startSurah: 4, startAyah: 24, startPage: 82 },
  { number: 6, arabicName: 'لَا يُحِبُّ اللَّهُ', startRef: 'An-Nisa 4:148', startSurah: 4, startAyah: 148, startPage: 102 },
  { number: 7, arabicName: 'وَإِذَا سَمِعُوا', startRef: 'Al-Maidah 5:82', startSurah: 5, startAyah: 82, startPage: 121 },
  { number: 8, arabicName: 'وَلَوْ أَنَّنَا', startRef: 'Al-Anam 6:111', startSurah: 6, startAyah: 111, startPage: 142 },
  { number: 9, arabicName: 'قَالَ الْمَلَأُ', startRef: 'Al-Araf 7:88', startSurah: 7, startAyah: 88, startPage: 162 },
  { number: 10, arabicName: 'وَاعْلَمُوا', startRef: 'Al-Anfal 8:41', startSurah: 8, startAyah: 41, startPage: 182 },
  { number: 11, arabicName: 'يَعْتَذِرُونَ', startRef: 'At-Tawbah 9:93', startSurah: 9, startAyah: 93, startPage: 201 },
  { number: 12, arabicName: 'وَمَا مِنْ دَابَّةٍ', startRef: 'Hud 11:6', startSurah: 11, startAyah: 6, startPage: 222 },
  { number: 13, arabicName: 'وَمَا أُبَرِّئُ', startRef: 'Yusuf 12:53', startSurah: 12, startAyah: 53, startPage: 242 },
  { number: 14, arabicName: 'رُبَمَا', startRef: 'Al-Hijr 15:1', startSurah: 15, startAyah: 1, startPage: 262 },
  { number: 15, arabicName: 'سُبْحَانَ الَّذِي', startRef: 'Al-Isra 17:1', startSurah: 17, startAyah: 1, startPage: 282 },
  { number: 16, arabicName: 'قَالَ أَلَمْ', startRef: 'Al-Kahf 18:75', startSurah: 18, startAyah: 75, startPage: 302 },
  { number: 17, arabicName: 'اقْتَرَبَ', startRef: 'Al-Anbiya 21:1', startSurah: 21, startAyah: 1, startPage: 322 },
  { number: 18, arabicName: 'قَدْ أَفْلَحَ', startRef: 'Al-Muminun 23:1', startSurah: 23, startAyah: 1, startPage: 342 },
  { number: 19, arabicName: 'وَقَالَ الَّذِينَ', startRef: 'Al-Furqan 25:21', startSurah: 25, startAyah: 21, startPage: 362 },
  { number: 20, arabicName: 'أَمَّنْ خَلَقَ', startRef: 'An-Naml 27:56', startSurah: 27, startAyah: 56, startPage: 382 },
  { number: 21, arabicName: 'اتْلُ مَا أُوحِيَ', startRef: 'Al-Ankabut 29:46', startSurah: 29, startAyah: 46, startPage: 402 },
  { number: 22, arabicName: 'وَمَنْ يَقْنُتْ', startRef: 'Al-Ahzab 33:31', startSurah: 33, startAyah: 31, startPage: 422 },
  { number: 23, arabicName: 'وَمَا لِيَ', startRef: 'Ya-Sin 36:28', startSurah: 36, startAyah: 28, startPage: 442 },
  { number: 24, arabicName: 'فَمَنْ أَظْلَمُ', startRef: 'Az-Zumar 39:32', startSurah: 39, startAyah: 32, startPage: 462 },
  { number: 25, arabicName: 'إِلَيْهِ يُرَدُّ', startRef: 'Fussilat 41:47', startSurah: 41, startAyah: 47, startPage: 482 },
  { number: 26, arabicName: 'حم', startRef: 'Al-Ahqaf 46:1', startSurah: 46, startAyah: 1, startPage: 502 },
  { number: 27, arabicName: 'قَالَ فَمَا خَطْبُكُمْ', startRef: 'Adh-Dhariyat 51:31', startSurah: 51, startAyah: 31, startPage: 522 },
  { number: 28, arabicName: 'قَدْ سَمِعَ اللَّهُ', startRef: 'Al-Mujadila 58:1', startSurah: 58, startAyah: 1, startPage: 542 },
  { number: 29, arabicName: 'تَبَارَكَ الَّذِي', startRef: 'Al-Mulk 67:1', startSurah: 67, startAyah: 1, startPage: 562 },
  { number: 30, arabicName: 'عَمَّ', startRef: 'An-Naba 78:1', startSurah: 78, startAyah: 1, startPage: 582 },
];

export const FAVORITE_PASSAGES: ReadonlyArray<{
  label: string;
  surahNumber: number;
  ayahNumber: number;
  meta: string;
}> = [
  { label: 'Ayatul Kursi', surahNumber: 2, ayahNumber: 255, meta: '2:255' },
  { label: 'Al-Kahf', surahNumber: 18, ayahNumber: 1, meta: 'Friday' },
  { label: 'Ya-Sin', surahNumber: 36, ayahNumber: 1, meta: 'Heart of Quran' },
  { label: 'Al-Waqiah', surahNumber: 56, ayahNumber: 1, meta: 'Evening' },
  { label: 'Al-Mulk', surahNumber: 67, ayahNumber: 1, meta: 'Nightly' },
];

/**
 * Authentic 604-page Madani Mushaf starting page (1–604) for all 114 Surahs.
 */
export const SURAH_START_PAGES: Readonly<Record<number, number>> = {
  1: 1, 2: 2, 3: 50, 4: 77, 5: 106, 6: 128, 7: 151, 8: 177, 9: 187, 10: 208,
  11: 221, 12: 235, 13: 249, 14: 255, 15: 262, 16: 267, 17: 282, 18: 293, 19: 305, 20: 312,
  21: 322, 22: 332, 23: 342, 24: 350, 25: 359, 26: 367, 27: 377, 28: 385, 29: 396, 30: 404,
  31: 411, 32: 415, 33: 418, 34: 428, 35: 434, 36: 440, 37: 446, 38: 453, 39: 458, 40: 467,
  41: 477, 42: 483, 43: 489, 44: 496, 45: 499, 46: 502, 47: 507, 48: 511, 49: 515, 50: 518,
  51: 520, 52: 523, 53: 526, 54: 528, 55: 531, 56: 534, 57: 537, 58: 542, 59: 545, 60: 549,
  61: 551, 62: 553, 63: 554, 64: 556, 65: 558, 66: 560, 67: 562, 68: 564, 69: 566, 70: 568,
  71: 570, 72: 572, 73: 574, 74: 575, 75: 577, 76: 578, 77: 580, 78: 582, 79: 583, 80: 585,
  81: 586, 82: 587, 83: 587, 84: 589, 85: 590, 86: 591, 87: 591, 88: 592, 89: 593, 90: 594,
  91: 595, 92: 595, 93: 596, 94: 596, 95: 597, 96: 597, 97: 598, 98: 598, 99: 599, 100: 599,
  101: 600, 102: 600, 103: 601, 104: 601, 105: 601, 106: 602, 107: 602, 108: 602, 109: 603, 110: 603,
  111: 603, 112: 604, 113: 604, 114: 604,
};

export function getSurahStartPage(surahNumber: number): number {
  return SURAH_START_PAGES[surahNumber] ?? 1;
}

export function getJuzForMushafPage(pageNumber: number): number {
  const safe = Math.max(1, Math.min(604, Math.round(pageNumber)));
  for (let i = JUZ_METADATA.length - 1; i >= 0; i--) {
    if (safe >= JUZ_METADATA[i].startPage) {
      return JUZ_METADATA[i].number;
    }
  }
  return 1;
}

