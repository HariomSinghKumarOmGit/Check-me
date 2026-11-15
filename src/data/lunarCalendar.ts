/**
 * Accurate Drik Panchang Tithi Dates and Exact Timings (IST) for New Delhi, India.
 * Covers Kalashtami, Amavasya, and Purnima for November & December 2026.
 */

export interface LunarObservance {
  date: string; // YYYY-MM-DD
  observance: string;
  type: "kalashtami" | "amavasya" | "purnima";
  symbols: string[]; // e.g. ["🌕"], ["🌓", "🐺"], ["🌑", "🐺"]
  displayBadge: string;
  tithiBeginsIST: string;
  tithiEndsIST: string;
  notes: string;
  specialSignificance?: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
}

export const LUNAR_OBSERVANCES_2026: Record<string, LunarObservance> = {
  // === November 2026 ===
  "2026-11-01": {
    date: "2026-11-01",
    observance: "Kalashtami (Kartika)",
    type: "kalashtami",
    symbols: ["🌓", "🐺"],
    displayBadge: "🌓 🐺 Kalashtami",
    tithiBeginsIST: "Nov 1, 2:51 PM",
    tithiEndsIST: "Nov 2, 1:10 PM",
    notes: "Ashtami prevails during Nishita Kaal (night) on Nov 1.",
    specialSignificance: "Kartika Krishna Ashtami — dedicated to Lord Kalabhairava. Fasting observed with night puja.",
    bgColor: "bg-amber-500/10 dark:bg-amber-500/20",
    textColor: "text-amber-800 dark:text-amber-300",
    borderColor: "border-amber-300 dark:border-amber-700/60"
  },
  "2026-11-09": {
    date: "2026-11-09",
    observance: "Amavasya (Kartika)",
    type: "amavasya",
    symbols: ["🌑", "🐺"],
    displayBadge: "🌑 🐺 Amavasya",
    tithiBeginsIST: "Nov 8, 11:27 AM",
    tithiEndsIST: "Nov 9, 12:31 PM",
    notes: "Darsha Amavasya / Diwali falls on Nov 8; Kartika Amavasya (Udaya Tithi) is observed on Nov 9.",
    specialSignificance: "Most auspicious Amavasya of the year (Deepavali / Lakshmi Puja period & Pitru tarpan).",
    bgColor: "bg-purple-500/10 dark:bg-purple-500/20",
    textColor: "text-purple-800 dark:text-purple-300",
    borderColor: "border-purple-300 dark:border-purple-700/60"
  },
  "2026-11-24": {
    date: "2026-11-24",
    observance: "Purnima (Kartika)",
    type: "purnima",
    symbols: ["🌕"],
    displayBadge: "🌕 Purnima (Dev Diwali)",
    tithiBeginsIST: "Nov 23, 11:42 PM",
    tithiEndsIST: "Nov 24, 8:23 PM",
    notes: "Observed as Kartika Purnima Vrat & Dev Diwali.",
    specialSignificance: "Kartika Purnima / Tripurari Purnima / Dev Deepawali. River bathing, deep-daan & full moon meditation.",
    bgColor: "bg-yellow-500/15 dark:bg-yellow-500/25",
    textColor: "text-yellow-800 dark:text-yellow-300",
    borderColor: "border-yellow-400/80 dark:border-yellow-600/80"
  },

  // === December 2026 ===
  "2026-12-01": {
    date: "2026-12-01",
    observance: "Kalashtami / Kalabhairav Jayanti",
    type: "kalashtami",
    symbols: ["🌓", "🐺"],
    displayBadge: "🌓 🐺 Kalabhairav Jayanti",
    tithiBeginsIST: "Dec 1, 12:12 AM",
    tithiEndsIST: "Dec 1, 11:14 PM",
    notes: "Margashirsha Krishna Ashtami (annual Kalabhairav Jayanti).",
    specialSignificance: "Appearance day of Lord Bhairava (fierce form of Shiva). The sacred wolf/dog vehicle is revered; powerful midnight protection prayers.",
    bgColor: "bg-rose-500/10 dark:bg-rose-500/20",
    textColor: "text-rose-800 dark:text-rose-300",
    borderColor: "border-rose-300 dark:border-rose-700/60"
  },
  "2026-12-08": {
    date: "2026-12-08",
    observance: "Amavasya (Margashirsha)",
    type: "amavasya",
    symbols: ["🌑", "🐺"],
    displayBadge: "🌑 🐺 Bhaumvati Amavasya",
    tithiBeginsIST: "Dec 8, 4:12 AM",
    tithiEndsIST: "Dec 9, 6:21 AM",
    notes: "Bhaumvati Amavasya.",
    specialSignificance: "Tuesday Amavasya (Bhaumvati), especially potent for resolving debts and performing ancestral prayers.",
    bgColor: "bg-zinc-700/10 dark:bg-zinc-700/30",
    textColor: "text-zinc-800 dark:text-zinc-200",
    borderColor: "border-zinc-400 dark:border-zinc-600"
  },
  "2026-12-23": {
    date: "2026-12-23",
    observance: "Purnima (Margashirsha)",
    type: "purnima",
    symbols: ["🌕"],
    displayBadge: "🌕 Purnima (Dattatreya Jayanti)",
    tithiBeginsIST: "Dec 23, 10:47 AM",
    tithiEndsIST: "Dec 24, 6:57 AM",
    notes: "Margashirsha Purnima Vrat & Dattatreya Jayanti.",
    specialSignificance: "Lord Dattatreya appearance day and full moon satyanarayan vrat.",
    bgColor: "bg-yellow-500/15 dark:bg-yellow-500/25",
    textColor: "text-yellow-800 dark:text-yellow-300",
    borderColor: "border-yellow-400/80 dark:border-yellow-600/80"
  },
  "2026-12-30": {
    date: "2026-12-30",
    observance: "Kalashtami (Pausha)",
    type: "kalashtami",
    symbols: ["🌓", "🐺"],
    displayBadge: "🌓 🐺 Kalashtami (Pausha)",
    tithiBeginsIST: "Dec 30, 12:37 PM",
    tithiEndsIST: "Dec 31, 12:32 PM",
    notes: "Ashtami prevails during Nishita Kaal (night) on Dec 30.",
    specialSignificance: "Pausha Krishna Ashtami vrat for strength, spiritual discipline, and dispelling inner darkness.",
    bgColor: "bg-amber-500/10 dark:bg-amber-500/20",
    textColor: "text-amber-800 dark:text-amber-300",
    borderColor: "border-amber-300 dark:border-amber-700/60"
  }
};

export function getLunarObservance(dateStr: string): LunarObservance | undefined {
  return LUNAR_OBSERVANCES_2026[dateStr];
}
