export interface BibleBook {
  id: string;
  nameEs: string;
  nameEn: string;
  chapters: number;
}

export const BIBLE_BOOKS: readonly BibleBook[] = [
  { id: "GEN", nameEs: "Génesis", nameEn: "Genesis", chapters: 50 },
  { id: "EXO", nameEs: "Éxodo", nameEn: "Exodus", chapters: 40 },
  { id: "LEV", nameEs: "Levítico", nameEn: "Leviticus", chapters: 27 },
  { id: "NUM", nameEs: "Números", nameEn: "Numbers", chapters: 36 },
  { id: "DEU", nameEs: "Deuteronomio", nameEn: "Deuteronomy", chapters: 34 },
  { id: "JOS", nameEs: "Josué", nameEn: "Joshua", chapters: 24 },
  { id: "JDG", nameEs: "Jueces", nameEn: "Judges", chapters: 21 },
  { id: "RUT", nameEs: "Rut", nameEn: "Ruth", chapters: 4 },
  { id: "1SA", nameEs: "1 Samuel", nameEn: "1 Samuel", chapters: 31 },
  { id: "2SA", nameEs: "2 Samuel", nameEn: "2 Samuel", chapters: 24 },
  { id: "1KI", nameEs: "1 Reyes", nameEn: "1 Kings", chapters: 22 },
  { id: "2KI", nameEs: "2 Reyes", nameEn: "2 Kings", chapters: 25 },
  { id: "1CH", nameEs: "1 Crónicas", nameEn: "1 Chronicles", chapters: 29 },
  { id: "2CH", nameEs: "2 Crónicas", nameEn: "2 Chronicles", chapters: 36 },
  { id: "EZR", nameEs: "Esdras", nameEn: "Ezra", chapters: 10 },
  { id: "NEH", nameEs: "Nehemías", nameEn: "Nehemiah", chapters: 13 },
  { id: "EST", nameEs: "Ester", nameEn: "Esther", chapters: 10 },
  { id: "JOB", nameEs: "Job", nameEn: "Job", chapters: 42 },
  { id: "PSA", nameEs: "Salmos", nameEn: "Psalms", chapters: 150 },
  { id: "PRO", nameEs: "Proverbios", nameEn: "Proverbs", chapters: 31 },
  { id: "ECC", nameEs: "Eclesiastés", nameEn: "Ecclesiastes", chapters: 12 },
  { id: "SNG", nameEs: "Cantares", nameEn: "Song of Solomon", chapters: 8 },
  { id: "ISA", nameEs: "Isaías", nameEn: "Isaiah", chapters: 66 },
  { id: "JER", nameEs: "Jeremías", nameEn: "Jeremiah", chapters: 52 },
  { id: "LAM", nameEs: "Lamentaciones", nameEn: "Lamentations", chapters: 5 },
  { id: "EZK", nameEs: "Ezequiel", nameEn: "Ezekiel", chapters: 48 },
  { id: "DAN", nameEs: "Daniel", nameEn: "Daniel", chapters: 12 },
  { id: "HOS", nameEs: "Oseas", nameEn: "Hosea", chapters: 14 },
  { id: "JOL", nameEs: "Joel", nameEn: "Joel", chapters: 3 },
  { id: "AMO", nameEs: "Amós", nameEn: "Amos", chapters: 9 },
  { id: "OBA", nameEs: "Abdías", nameEn: "Obadiah", chapters: 1 },
  { id: "JON", nameEs: "Jonás", nameEn: "Jonah", chapters: 4 },
  { id: "MIC", nameEs: "Miqueas", nameEn: "Micah", chapters: 7 },
  { id: "NAM", nameEs: "Nahúm", nameEn: "Nahum", chapters: 3 },
  { id: "HAB", nameEs: "Habacuc", nameEn: "Habakkuk", chapters: 3 },
  { id: "ZEP", nameEs: "Sofonías", nameEn: "Zephaniah", chapters: 3 },
  { id: "HAG", nameEs: "Hageo", nameEn: "Haggai", chapters: 2 },
  { id: "ZEC", nameEs: "Zacarías", nameEn: "Zechariah", chapters: 14 },
  { id: "MAL", nameEs: "Malaquías", nameEn: "Malachi", chapters: 4 },
  { id: "MAT", nameEs: "Mateo", nameEn: "Matthew", chapters: 28 },
  { id: "MRK", nameEs: "Marcos", nameEn: "Mark", chapters: 16 },
  { id: "LUK", nameEs: "Lucas", nameEn: "Luke", chapters: 24 },
  { id: "JHN", nameEs: "Juan", nameEn: "John", chapters: 21 },
  { id: "ACT", nameEs: "Hechos", nameEn: "Acts", chapters: 28 },
  { id: "ROM", nameEs: "Romanos", nameEn: "Romans", chapters: 16 },
  { id: "1CO", nameEs: "1 Corintios", nameEn: "1 Corinthians", chapters: 16 },
  { id: "2CO", nameEs: "2 Corintios", nameEn: "2 Corinthians", chapters: 13 },
  { id: "GAL", nameEs: "Gálatas", nameEn: "Galatians", chapters: 6 },
  { id: "EPH", nameEs: "Efesios", nameEn: "Ephesians", chapters: 6 },
  { id: "PHP", nameEs: "Filipenses", nameEn: "Philippians", chapters: 4 },
  { id: "COL", nameEs: "Colosenses", nameEn: "Colossians", chapters: 4 },
  { id: "1TH", nameEs: "1 Tesalonicenses", nameEn: "1 Thessalonians", chapters: 5 },
  { id: "2TH", nameEs: "2 Tesalonicenses", nameEn: "2 Thessalonians", chapters: 3 },
  { id: "1TI", nameEs: "1 Timoteo", nameEn: "1 Timothy", chapters: 6 },
  { id: "2TI", nameEs: "2 Timoteo", nameEn: "2 Timothy", chapters: 4 },
  { id: "TIT", nameEs: "Tito", nameEn: "Titus", chapters: 3 },
  { id: "PHM", nameEs: "Filemón", nameEn: "Philemon", chapters: 1 },
  { id: "HEB", nameEs: "Hebreos", nameEn: "Hebrews", chapters: 13 },
  { id: "JAS", nameEs: "Santiago", nameEn: "James", chapters: 5 },
  { id: "1PE", nameEs: "1 Pedro", nameEn: "1 Peter", chapters: 5 },
  { id: "2PE", nameEs: "2 Pedro", nameEn: "2 Peter", chapters: 3 },
  { id: "1JN", nameEs: "1 Juan", nameEn: "1 John", chapters: 5 },
  { id: "2JN", nameEs: "2 Juan", nameEn: "2 John", chapters: 1 },
  { id: "3JN", nameEs: "3 Juan", nameEn: "3 John", chapters: 1 },
  { id: "JUD", nameEs: "Judas", nameEn: "Jude", chapters: 1 },
  { id: "REV", nameEs: "Apocalipsis", nameEn: "Revelation", chapters: 22 },
] as const;

const BOOK_BY_ID = new Map<string, BibleBook>(BIBLE_BOOKS.map((b) => [b.id, b]));

export function findBibleBook(bookId: string): BibleBook | undefined {
  return BOOK_BY_ID.get(bookId.toUpperCase());
}

/**
 * Construye el identificador de pasaje USFM usado por API.Bible
 * (ej. `JHN.3.16` o `PSA.23.1-PSA.23.3`).
 */
export function buildPassageId(
  bookId: string,
  chapter: number,
  verseStart: number,
  verseEnd?: number | null
): string {
  const book = findBibleBook(bookId);
  if (!book) {
    throw new Error(`Libro bíblico inválido: ${bookId}`);
  }
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
    throw new Error(`Capítulo fuera de rango para ${book.nameEs} (1-${book.chapters})`);
  }
  if (!Number.isInteger(verseStart) || verseStart < 1) {
    throw new Error("El versículo inicial debe ser un entero positivo");
  }

  const startId = `${book.id}.${chapter}.${verseStart}`;
  if (verseEnd == null || verseEnd === verseStart) {
    return startId;
  }
  if (!Number.isInteger(verseEnd) || verseEnd < verseStart) {
    throw new Error("El versículo final debe ser mayor o igual al inicial");
  }

  return `${startId}-${book.id}.${chapter}.${verseEnd}`;
}

/**
 * Selección curada de pasajes bíblicos para el modo automático diario
 * cuando el administrador no ha cargado un versículo manual.
 */
export const DAILY_VERSE_PASSAGES: readonly string[] = [
  "MAT.11.28",
  "PSA.23.1",
  "PHP.4.6-PHP.4.7",
  "ISA.41.10",
  "JOS.1.9",
  "ROM.8.28",
  "JHN.3.16",
  "PRO.3.5-PRO.3.6",
  "JER.29.11",
  "PSA.46.1",
  "2TI.1.7",
  "PSA.121.1-PSA.121.2",
  "MAT.6.33",
  "ISA.40.31",
  "ROM.15.13",
  "1PE.5.7",
  "PSA.27.1",
  "GAL.6.9",
  "PHP.4.13",
  "2CO.12.9",
  "HEB.11.1",
  "PSA.119.105",
  "LAM.3.22-LAM.3.23",
  "JHN.14.27",
  "ROM.8.38-ROM.8.39",
  "PRO.16.3",
  "PSA.34.8",
  "COL.3.23",
  "MAT.5.14-MAT.5.16",
  "ISA.26.3",
  "PSA.37.4",
  "EPH.2.8-EPH.2.9",
  "JHN.16.33",
  "PSA.91.1-PSA.91.2",
  "JAS.1.5",
  "1CO.16.14",
  "MIC.6.8",
  "PSA.139.14",
  "HEB.13.5",
  "ROM.12.12",
  "ZEP.3.17",
  "2CO.5.7",
  "PSA.55.22",
  "MAT.28.20",
  "JHN.8.12",
  "GAL.5.22-GAL.5.23",
  "PSA.100.5",
  "PRO.18.10",
  "ISA.43.2",
  "1JN.4.18",
  "COL.3.15",
  "PSA.16.11",
  "DEU.31.6",
  "ROM.5.8",
  "JHN.15.5",
  "2CO.4.16",
  "PSA.103.1-PSA.103.2",
  "EPH.3.20",
  "HEB.4.16",
  "1TH.5.16-1TH.5.18",
];

/**
 * Elige de forma determinista el pasaje del día para una fecha `YYYY-MM-DD`,
 * rotando sin repetir en días consecutivos.
 */
export function pickDailyPassageForDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    return DAILY_VERSE_PASSAGES[0];
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDays = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  const index =
    ((utcDays % DAILY_VERSE_PASSAGES.length) + DAILY_VERSE_PASSAGES.length) %
    DAILY_VERSE_PASSAGES.length;
  return DAILY_VERSE_PASSAGES[index];
}
