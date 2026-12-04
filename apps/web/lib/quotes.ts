export interface Quote {
  arabic: string;
  transliteration: string;
  meaning: string;
  source: string;
}

// One entry for now; My Day shows QUOTES[0]. Add entries here to rotate later.
export const QUOTES: readonly Quote[] = [
  {
    arabic: "حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ ۖ عَلَيْهِ تَوَكَّلْتُ ۖ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
    transliteration: "Hasbiyallahu la ilaha illa huwa, 'alayhi tawakkaltu, wa huwa rabbul 'arshil 'azeem",
    meaning: "Allah is enough for me; there is no god but Him. In Him I put my trust, and He is the Lord of the Mighty Throne.",
    source: "At-Tawbah 9:129",
  },
];
