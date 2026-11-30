import fs from 'fs';
import path from 'path';
import readline from 'readline';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { db, supabaseAdmin } from '../../config/db.js';
import { env } from '../../config/env.js';
import { Medicine, MedicineImportLog } from '../../types/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSV_PATH = path.resolve(__dirname, '../../../../database/indian_medicine_data.csv');

function parseCSVRow(line: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function parseCompositionAndStrength(comp1Raw: string, comp2Raw: string) {
  const c1 = comp1Raw.replace(/\s+/g, ' ').trim();
  const c2 = comp2Raw.replace(/\s+/g, ' ').trim();
  const parts = [c1, c2].filter((p) => p.length > 0);
  if (parts.length === 0) return { composition: null, generic_name: null, strength: null };
  const composition = parts.join(' + ');
  const genericNames: string[] = [];
  const strengths: string[] = [];
  for (const part of parts) {
    const match = part.match(/^([^(]+?)\s*\(([^)]+)\)$/);
    if (match) {
      if (match[1].trim()) genericNames.push(match[1].trim());
      if (match[2].trim()) strengths.push(match[2].trim());
    } else {
      genericNames.push(part);
    }
  }
  return {
    composition,
    generic_name: genericNames.length > 0 ? genericNames.join(' + ') : null,
    strength: strengths.length > 0 ? strengths.join(' + ') : null
  };
}

function extractDosageFormAndUnit(medicineName: string, packSizeLabel: string) {
  const combined = `${packSizeLabel} ${medicineName}`;
  if (/\btablets?\b/i.test(combined)) return { dosage_form: 'Tablet', unit: 'strips' };
  if (/\bcapsules?\b/i.test(combined)) return { dosage_form: 'Capsule', unit: 'strips' };
  if (/\bsyrup\b/i.test(combined)) return { dosage_form: 'Syrup', unit: 'bottles' };
  if (/\bsuspension\b/i.test(combined)) return { dosage_form: 'Suspension', unit: 'bottles' };
  if (/\binjection\b/i.test(combined)) return { dosage_form: 'Injection', unit: 'vials' };
  if (/\bcream\b/i.test(combined)) return { dosage_form: 'Cream', unit: 'tubes' };
  if (/\bointment\b/i.test(combined)) return { dosage_form: 'Ointment', unit: 'tubes' };
  if (/\bdrops?\b/i.test(combined)) return { dosage_form: 'Drops', unit: 'bottles' };
  if (/\binhaler\b/i.test(combined)) return { dosage_form: 'Inhaler', unit: 'inhalers' };
  return { dosage_form: 'Tablet', unit: 'strips' };
}

function extractBrandName(medicineName: string): string {
  const cleaned = medicineName
    .replace(/\b(Tablets?|Capsules?|Syrup|Oral\s*Suspension|Suspension|Injection|Cream|Ointment|Gel|Drops|Inhaler|Solution|Lotion|Powder|Sachet|SR|ER|DR|PR|DT|MD)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : medicineName.trim();
}

function deterministicUuid(key: string): string {
  const hash = crypto.createHash('md5').update(key).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export interface DetectedLanguageInfo {
  code: string;
  name: string;
  ttsLocale: 'en-IN' | 'hi-IN' | 'mr-IN';
}

export interface MedicineMatchCandidate {
  medicine: Medicine;
  confidence: number;
  matchType: 'EXACT_NAME' | 'EXACT_BRAND' | 'EXACT_SYNONYM' | 'GENERIC_SALT' | 'FUZZY_TRIGRAM' | 'AI_ASSISTED';
  strengthMismatchWarning?: string | null;
  formMismatchWarning?: string | null;
  availablePharmaciesCount: number;
  lowestAvailablePrice: number | null;
}

export interface PharmacyStockEntry {
  inventory_id: string;
  vendor_id: string;
  pharmacy_name: string;
  area: string;
  stock_quantity: number;
  unit_price: number;
  last_confirmed_at: string;
}

export interface UniversalMedicineRecognitionResult {
  originalInput: string;
  detectedLanguage: DetectedLanguageInfo;
  extractedQuery: string;
  requestedStrength: string | null;
  requestedForm: string | null;
  quantity: number | null;
  unit: string;
  matchedMedicine: Medicine | null;
  confidence: number;
  matchStatus: 'MATCHED_HIGH_CONFIDENCE' | 'AMBIGUOUS_CANDIDATES' | 'STRENGTH_OR_FORM_MISMATCH' | 'UNMATCHED';
  candidates: MedicineMatchCandidate[];
  sameIngredientAlternatives: Medicine[];
  pharmacyStock: PharmacyStockEntry[];
  warningMessage: string | null;
}

const SCRIPT_DIGIT_MAP: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
  '૦': '0', '૧': '1', '૨': '2', '૩': '3', '૪': '4', '૫': '5', '૬': '6', '૭': '7', '૮': '8', '૯': '9',
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
  '௦': '0', '௧': '1', '௨': '2', '௩': '3', '௪': '4', '௫': '5', '௬': '6', '௭': '7', '௮': '8', '௯': '9',
  '౦': '0', '౧': '1', '౨': '2', '౩': '3', '౪': '4', '౫': '5', '౬': '6', '౭': '7', '౮': '8', '౯': '9',
  '೦': '0', '೧': '1', '೨': '2', '೩': '3', '೪': '4', '೫': '5', '೬': '6', '೭': '7', '೮': '8', '೯': '9',
  '൦': '0', '൧': '1', '൨': '2', '൩': '3', '൪': '4', '൫': '5', '൬': '6', '൭': '7', '൮': '8', '൯': '9',
  '੦': '0', '੧': '1', '੨': '2', '੩': '3', '੪': '4', '੫': '5', '੬': '6', '੭': '7', '੮': '8', '੯': '9',
  '୦': '0', '୧': '1', '୨': '2', '୩': '3', '୪': '4', '୫': '5', '୬': '6', '୭': '7', '୮': '8', '୯': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9'
};

export function normalizeDigits(input: string): string {
  return input.replace(/[०-९૦-૯০-৯௦-௯౦-౯೦-೯൦-൯੦-੯୦-୯٠-٩]/g, (ch) => SCRIPT_DIGIT_MAP[ch] ?? ch);
}

const MULTILINGUAL_NUMBER_WORDS: Record<string, number> = {
  one: 1, ek: 1, एक: 1, એક: 1, এক: 1, ஒன்று: 1, ఒక: 1, ఒకటి: 1, ಒಂದು: 1, ഒന്ന്: 1, ਇੱਕ: 1, ଏକ: 1, ایک: 1,
  two: 2, do: 2, don: 2, दो: 2, दोन: 2, બે: 2, দুই: 2, দুটি: 2, দুটা: 2, இரண்டு: 2, రెండు: 2, ಎರಡು: 2, രണ്ട്: 2, ਦੋ: 2, ଦୁଇ: 2, دو: 2,
  three: 3, teen: 3, तीन: 3, ત્રણ: 3, তিন: 3, তিনটি: 3, மூன்று: 3, మూడు: 3, ಮೂರು: 3, മൂന്ന്: 3, ਤਿੰਨ: 3, ତିନି: 3, تین: 3,
  four: 4, char: 4, chaar: 4, चार: 4, ચાર: 4, চার: 4, நான்கு: 4, నాలుగు: 4, ನಾಲ್ಕು: 4, നാല്: 4, ਚਾਰ: 4, ଚାରି: 4, چار: 4,
  five: 5, paanch: 5, pach: 5, पांच: 5, पाच: 5, પાંચ: 5, পাঁচ: 5, ஐந்து: 5, ఐదు: 5, ಐದು: 5, അഞ്ച്: 5, ਪੰਜ: 5, ପାଞ୍ଚ: 5, پانچ: 5,
  six: 6, chhah: 6, saha: 6, सहा: 6, છ: 6, ছয়: 6, ஆறு: 6, ఆరు: 6, ಆರು: 6, ആറ്: 6, ਛੇ: 6, ଛଅ: 6,
  ten: 10, das: 10, daha: 10, दहा: 10, दस: 10, દસ: 10, দশ: 10, பத்து: 10, పది: 10, ಹತ್ತು: 10, പത്ത്: 10, ਦਸ: 10, ଦଶ: 10
};

export function detectUniversalLanguage(text: string, hint?: string): DetectedLanguageInfo {
  if (hint && hint !== 'auto') {
    const map: Record<string, DetectedLanguageInfo> = {
      mr: { code: 'mr', name: 'Marathi', ttsLocale: 'mr-IN' },
      hi: { code: 'hi', name: 'Hindi', ttsLocale: 'hi-IN' },
      en: { code: 'en', name: 'English', ttsLocale: 'en-IN' },
      gu: { code: 'gu', name: 'Gujarati', ttsLocale: 'hi-IN' },
      ta: { code: 'ta', name: 'Tamil', ttsLocale: 'en-IN' },
      te: { code: 'te', name: 'Telugu', ttsLocale: 'en-IN' },
      bn: { code: 'bn', name: 'Bengali', ttsLocale: 'en-IN' },
      kn: { code: 'kn', name: 'Kannada', ttsLocale: 'en-IN' },
      ml: { code: 'ml', name: 'Malayalam', ttsLocale: 'en-IN' },
      pa: { code: 'pa', name: 'Punjabi', ttsLocale: 'hi-IN' },
      ur: { code: 'ur', name: 'Urdu', ttsLocale: 'hi-IN' },
      or: { code: 'or', name: 'Odia', ttsLocale: 'en-IN' },
      as: { code: 'as', name: 'Assamese', ttsLocale: 'en-IN' }
    };
    if (map[hint]) return map[hint];
  }

  if (/[\u0A80-\u0AFF]/.test(text)) return { code: 'gu', name: 'Gujarati', ttsLocale: 'hi-IN' };
  if (/[\u0B80-\u0BFF]/.test(text)) return { code: 'ta', name: 'Tamil', ttsLocale: 'en-IN' };
  if (/[\u0C00-\u0C7F]/.test(text)) return { code: 'te', name: 'Telugu', ttsLocale: 'en-IN' };
  if (/[\u0980-\u09FF]/.test(text)) return { code: 'bn', name: 'Bengali / Assamese', ttsLocale: 'en-IN' };
  if (/[\u0C80-\u0CFF]/.test(text)) return { code: 'kn', name: 'Kannada', ttsLocale: 'en-IN' };
  if (/[\u0D00-\u0D7F]/.test(text)) return { code: 'ml', name: 'Malayalam', ttsLocale: 'en-IN' };
  if (/[\u0A00-\u0A7F]/.test(text)) return { code: 'pa', name: 'Punjabi', ttsLocale: 'hi-IN' };
  if (/[\u0B00-\u0B7F]/.test(text)) return { code: 'or', name: 'Odia', ttsLocale: 'en-IN' };
  if (/[\u0600-\u06FF]/.test(text)) return { code: 'ur', name: 'Urdu', ttsLocale: 'hi-IN' };

  const lower = text.toLowerCase();
  if (
    /\b(mala|havi|havya|aahe|aahet|madhe|pahije|ahe|javal|pattya)\b/i.test(lower) ||
    /(पट्ट्या|मला|हवी|हव्या|आहे|आहेत|मध्ये|पाहिजे|च्या|जवळ)/.test(text)
  ) {
    return { code: 'mr', name: 'Marathi', ttsLocale: 'mr-IN' };
  }
  if (
    /[\u0900-\u097F]/.test(text) ||
    /\b(mujhe|chahiye|paas|dawai|strip|teen)\b/i.test(lower) ||
    /(मुझे|चाहिए|पास|दवा)/.test(text)
  ) {
    return { code: 'hi', name: 'Hindi', ttsLocale: 'hi-IN' };
  }

  return { code: 'en', name: 'English', ttsLocale: 'en-IN' };
}

export function extractMultilingualQuantityAndUnit(text: string): { quantity: number | null; unit: string } {
  const norm = normalizeDigits(text);

  let unit = 'strips';
  if (/bottle|syrup|बॉटल|बाटली|बोतल|सिरप|સિરપ|பாட்டில்|బాటిల్/i.test(norm)) unit = 'bottles';
  else if (/tube|cream|ointment|ट्यूब|क्रीम|मलहम/i.test(norm)) unit = 'tubes';
  else if (/inhaler|इनहेलर|ઇન્હેલર/i.test(norm)) unit = 'inhalers';
  else if (/sachet|pack|पाकीट|पैकेट|पुडा/i.test(norm)) unit = 'packs';
  else if (/strip|pattya|patti|स्ट्रिप|पट्ट्या|पट्टी|સ્ટ્રીપ|ஸ்ட்ரிப்|స్ట్రిప్స్|స్ట్రిప్|স্ট্রিপ/i.test(norm)) unit = 'strips';

  const tokens = norm
    .toLowerCase()
    .replace(/[.,;!?()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const tok of tokens) {
    if (MULTILINGUAL_NUMBER_WORDS[tok] !== undefined) {
      return { quantity: MULTILINGUAL_NUMBER_WORDS[tok], unit };
    }
  }

  const unitAdjacencyMatch = norm.match(
    /\b(\d{1,2})\s*(?:strips?|pattya|bottles?|tubes?|packs?|inhalers?|स्ट्रिप|पट्ट्या|સ્ટ્રીપ|ஸ்ட்ரிப்|స్ట్రిప్స్|স্ট্রিপ)/i
  );
  if (unitAdjacencyMatch) {
    return { quantity: Number(unitAdjacencyMatch[1]), unit };
  }

  const COMMON_STRENGTH_NUMBERS = new Set([650, 625, 500, 400, 250, 150, 125, 120, 100, 75, 50, 40, 25, 20]);
  const allNumbers = Array.from(norm.matchAll(/\b(\d{1,3})\b/g)).map((m) => Number(m[1]));
  for (const n of allNumbers) {
    if (n > 0 && n <= 30 && !COMMON_STRENGTH_NUMBERS.has(n)) {
      return { quantity: n, unit };
    }
  }

  return { quantity: null, unit };
}

export function extractRequestedStrengthAndForm(text: string): { strength: string | null; form: string | null } {
  const norm = normalizeDigits(text).toLowerCase();
  let strength: string | null = null;

  const explicitStrength = norm.match(/\b(\d{1,4})\s*(mg|mcg|ml|g|%)\b/i);
  if (explicitStrength) {
    strength = `${explicitStrength[1]}${explicitStrength[2].toLowerCase()}`;
  } else {
    const bareStrength = norm.match(/\b(650|625|500|400|250|120|100|75|50|40|25|20|10|5)\b/);
    if (bareStrength) {
      strength = `${bareStrength[1]}mg`;
    }
  }

  let form: string | null = null;
  if (/\b(tablet|tab|गोळी|गोळ्या|गोली|ટેબલેટ|மாத்திரை|టాబ్లెట్)\b/i.test(norm)) form = 'Tablet';
  else if (/\b(capsule|cap|कॅप्सूल|कैप्सूल)\b/i.test(norm)) form = 'Capsule';
  else if (/\b(syrup|liquid|सिरप|औषध पातळ|સિરપ)\b/i.test(norm)) form = 'Syrup';
  else if (/\b(cream|क्रीम)\b/i.test(norm)) form = 'Cream';
  else if (/\b(ointment|मलहम)\b/i.test(norm)) form = 'Ointment';
  else if (/\b(drops|ड्रॉप्स|थेंब)\b/i.test(norm)) form = 'Drops';
  else if (/\b(inhaler|इनहेलर)\b/i.test(norm)) form = 'Inhaler';
  else if (/\b(powder|sachet|पावडर|पुडा)\b/i.test(norm)) form = 'Powder';
  else if (/\b(injection|इंजेक्शन)\b/i.test(norm)) form = 'Injection';

  return { strength, form };
}

export function trigramSimilarity(a: string, b: string): number {
  const cleanA = a.toLowerCase().trim();
  const cleanB = b.toLowerCase().trim();
  if (!cleanA || !cleanB) return 0;
  if (cleanA === cleanB) return 1;
  if (cleanA.length < 3 || cleanB.length < 3) {
    return cleanA.includes(cleanB) || cleanB.includes(cleanA) ? 0.8 : 0;
  }

  const getTrigrams = (s: string) => {
    const padded = `  ${s} `;
    const set = new Set<string>();
    for (let i = 0; i < padded.length - 2; i++) {
      set.add(padded.slice(i, i + 3));
    }
    return set;
  };

  const triA = getTrigrams(cleanA);
  const triB = getTrigrams(cleanB);
  let intersection = 0;
  for (const t of triA) {
    if (triB.has(t)) intersection++;
  }
  return (2 * intersection) / (triA.size + triB.size);
}

const STOPWORDS = new Set([
  'i', 'need', 'want', 'please', 'give', 'me', 'get', 'buy', 'order', 'of', 'near', 'in', 'at', 'for', 'the', 'from', 'to', 'and', 'with', 'urgently', 'urgent',
  'strips', 'strip', 'tablets', 'tablet', 'capsules', 'capsule', 'bottles', 'bottle', 'packs', 'pack', 'tubes', 'tube', 'syrup', 'inhaler', 'cream', 'drops',
  'mala', 'havi', 'havya', 'aahe', 'aahet', 'ahe', 'madhe', 'javal', 'chya', 'pattya', 'pahije',
  'mujhe', 'chahiye', 'paas', 'ke', 'ki', 'dawai', 'goli', 'ka', 'se',
  'thergaon', 'wakad', 'pimple', 'saudagar', 'kalewadi', 'hinjewadi', 'pune', 'chinchwad', 'aundh', 'kothrud', 'baner', 'hadapsar', 'viman', 'nagar', 'kharadi',
  'one', 'two', 'three', 'four', 'five', 'six', 'ten', 'ek', 'don', 'do', 'teen', 'char', 'paanch',
  'मला', 'हवी', 'हव्या', 'आहे', 'आहेत', 'च्या', 'दोन', 'तीन', 'एक', 'पट्ट्या', 'स्ट्रिप', 'थेरगाव', 'वाकड', 'मध्ये', 'जवळ', 'पाहिजे',
  'मुझे', 'चाहिए', 'पास', 'दो', 'के', 'में',
  'મને', 'બે', 'સ્ટ્રીપ', 'જોઈએ', 'છે',
  'எனக்கு', 'இரண்டு', 'ஸ்ட்ரிப்', 'வேண்டும்',
  'నాకు', 'రెండు', 'స్ట్రిప్స్', 'కావాలి'
]);

export function cleanMedicineCandidateTokens(text: string): string {
  const norm = normalizeDigits(text);

  // Also strip "near <Location>", "<Location> madhe", "<Location> ke paas"
  const withoutLocationPhrase = norm
    .replace(/\b(?:near|in|at|around|from)\s+[A-Za-z\s]{2,25}$/i, ' ')
    .replace(/\b[A-Za-z]+\s+(?:madhe|javal|paas|ke\s+paas)\b/gi, ' ');

  const strippedSuffixes = withoutLocationPhrase
    .replace(/\b(\d{1,2})\s*(?:strips?|pattya|bottles?|tubes?|packs?|inhalers?|स्ट्रिप|पट्ट्या|સ્ટ્રીપ|ஸ்ட்ரிப்|స్ట్రిప్స్|স্ট্রিপ)/gi, ' ')
    .replace(/(च्या|ची|चा|ला|ने|ની|નું|ના|ની|కి|కు|లో|های)(?=\s|$|[.,;!?()])/g, ' ')
    .replace(/[.,;!?()"']/g, ' ');

  const kept = strippedSuffixes
    .split(/\s+/)
    .filter((tok) => tok.length >= 1 && !STOPWORDS.has(tok.toLowerCase()));

  const joined = kept.join(' ').trim() || norm.trim();
  return joined.replace(/^([a-zA-Z]{5,})\s+\d+\s*(?:mg|mcg|ml|g|%)\b/i, '$1');
}

export function getLivePharmacyStockForMedicine(medicineId: string): PharmacyStockEntry[] {
  const entries: PharmacyStockEntry[] = [];
  for (const inv of db.inventory) {
    if (inv.medicine_id === medicineId && inv.is_available && inv.stock_quantity > 0) {
      const vendor = db.vendors.find((v) => v.id === inv.vendor_id && v.verification_status === 'VERIFIED');
      if (vendor) {
        entries.push({
          inventory_id: inv.id,
          vendor_id: vendor.id,
          pharmacy_name: vendor.pharmacy_name,
          area: vendor.area,
          stock_quantity: inv.stock_quantity,
          unit_price: inv.unit_price,
          last_confirmed_at: inv.last_confirmed_at
        });
      }
    }
  }
  entries.sort((a, b) => a.unit_price - b.unit_price);
  return entries;
}

export function findSameIngredientAlternatives(medicine: Medicine): Medicine[] {
  const baseGeneric = medicine.generic_name.toLowerCase().split(' ')[0];
  return db.medicines.filter(
    (m) =>
      m.id !== medicine.id &&
      (m.generic_name.toLowerCase() === medicine.generic_name.toLowerCase() ||
        m.generic_name.toLowerCase().startsWith(baseGeneric))
  );
}

/**
 * On-demand lookup against live Supabase `medicines` table and full 253,973-row `indian_medicine_data.csv`
 * when a medicine is not already in the in-memory `db.medicines` cache.
 */
async function enrichCatalogueFromSupabaseOrCsv(candidateTokens: string[]): Promise<void> {
  const searchTerms = candidateTokens
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 3 && !/^\d+/.test(t));
  if (searchTerms.length === 0) return;

  const primaryTerm = searchTerms[0];

  // 1. Query live Supabase PostgreSQL `medicines` table
  if (supabaseAdmin && env.NODE_ENV !== 'test') {
    try {
      const { data, error } = await Promise.race([
        supabaseAdmin
          .from('medicines')
          .select('*')
          .or(`name.ilike.%${primaryTerm}%,generic_name.ilike.%${primaryTerm}%,brand_name.ilike.%${primaryTerm}%`)
          .limit(15),
        new Promise<{ data: null; error: Error }>((resolve) =>
          setTimeout(() => resolve({ data: null, error: new Error('Supabase lookup timeout') }), 1500)
        )
      ]);
      if (!error && Array.isArray(data) && data.length > 0) {
        const existingIds = new Set(db.medicines.map((m) => m.id));
        for (const row of data) {
          if (!existingIds.has(row.id)) {
            existingIds.add(row.id);
            db.medicines.push({
              ...row,
              reference_price: Number(row.reference_price ?? 0),
              synonyms: [
                String(row.normalized_name || row.name || '').toLowerCase(),
                String(row.brand_name || '').toLowerCase(),
                String(row.generic_name || '').toLowerCase()
              ].filter(Boolean)
            });
          }
        }
        return;
      }
    } catch {
      // Fall through to fast CSV stream scan
    }
  }

  // 2. Fast on-demand scan of `database/indian_medicine_data.csv` (253,973 records) if not in memory yet
  if (fs.existsSync(CSV_PATH) && env.NODE_ENV !== 'test') {
    try {
      const existingNames = new Set(db.medicines.map((m) => (m.normalized_name || m.name).toLowerCase()));
      const fileStream = fs.createReadStream(CSV_PATH, { encoding: 'utf8' });
      const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });
      let isHeader = true;
      let added = 0;

      for await (const rawLine of rl) {
        if (isHeader) {
          isHeader = false;
          continue;
        }
        const lowerLine = rawLine.toLowerCase();
        if (!lowerLine.includes(primaryTerm)) continue;

        const cols = parseCSVRow(rawLine);
        const [csvId = '', rawName = '', rawPrice = '', rawDisc = '', rawMfr = '', rawType = '', rawPack = '', rawC1 = '', rawC2 = ''] = cols;
        if (!rawName || rawDisc.toUpperCase() === 'TRUE') continue;

        const medName = rawName.trim();
        const normName = medName.toLowerCase().replace(/\s+/g, ' ');
        if (existingNames.has(normName)) continue;
        existingNames.add(normName);

        const { composition, generic_name, strength } = parseCompositionAndStrength(rawC1, rawC2);
        const { dosage_form, unit } = extractDosageFormAndUnit(medName, rawPack);
        const brand_name = extractBrandName(medName);
        const now = new Date().toISOString();

        db.medicines.push({
          id: deterministicUuid(`${normName}::${strength}::${dosage_form}::${rawMfr}`),
          medicine_name: medName,
          name: medName,
          normalized_name: normName,
          brand_name: brand_name || medName,
          generic_name: generic_name || medName,
          composition: composition || undefined,
          active_ingredients: composition ? [composition] : [],
          category: rawType || 'allopathy',
          dosage_form: dosage_form || 'Tablet',
          strength: strength || 'Standard',
          packaging: rawPack || undefined,
          pack_size: rawPack || 'Standard Pack',
          unit,
          manufacturer: rawMfr || undefined,
          source: 'indian_medicine_data.csv',
          source_row_id: csvId,
          requires_prescription: false,
          reference_price: Number(rawPrice) || 50,
          synonyms: [normName, (brand_name || '').toLowerCase(), (generic_name || '').toLowerCase()].filter(Boolean),
          created_at: now,
          updated_at: now
        });

        added++;
        if (added >= 10) {
          rl.close();
          fileStream.destroy();
          break;
        }
      }
    } catch {
      // Ignore stream error
    }
  }
}

export async function recognizeMedicineFromUniversalInput(
  rawInput: string,
  languageHint = 'auto',
  aiHintMedicineName?: string | null
): Promise<UniversalMedicineRecognitionResult> {
  const detectedLanguage = detectUniversalLanguage(rawInput, languageHint);
  const { quantity, unit } = extractMultilingualQuantityAndUnit(rawInput);
  const { strength: requestedStrength, form: requestedForm } = extractRequestedStrengthAndForm(rawInput);

  const combinedInput = aiHintMedicineName ? `${rawInput} ${aiHintMedicineName}` : rawInput;
  const extractedQuery = cleanMedicineCandidateTokens(combinedInput);
  const normQuery = extractedQuery.toLowerCase();
  const queryTokens = normQuery.split(/\s+/).filter((t) => t.length >= 3);

  const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const GENERIC_NON_MEDICINE_WORDS = new Set([
    'need', 'want', 'give', 'take', 'plus', 'care', 'life', 'good', 'well', 'best', 'fast', 'pure',
    'strips', 'strip', 'tablets', 'tablet', 'capsules', 'capsule', 'syrup', 'drops', 'cream', 'ointment', 'gel', 'inhaler', 'powder', 'solution'
  ]);
  const hasWordBoundaryMatch = (haystack: string, needle: string) => {
    const cleanNeedle = needle.trim().toLowerCase();
    if (!cleanNeedle || cleanNeedle.length < 3 || GENERIC_NON_MEDICINE_WORDS.has(cleanNeedle) || /^\d+(?:mg|mcg|ml|g|%)?$/i.test(cleanNeedle)) {
      return false;
    }
    if (/^[a-z0-9\s-]+$/i.test(cleanNeedle)) {
      return new RegExp(`(?:^|\\s|[.,;!?()])${escapeRx(cleanNeedle)}(?:$|\\s|[.,;!?()])`, 'i').test(haystack);
    }
    return haystack.includes(cleanNeedle);
  };

  const scoreCatalogue = (): MedicineMatchCandidate[] => {
    const scoredCandidates: MedicineMatchCandidate[] = [];

    for (const med of db.medicines) {
      const medNameLower = med.name.toLowerCase();
      const medNormLower = (med.normalized_name || med.name).toLowerCase();
      const medBrandLower = (med.brand_name || '').toLowerCase();
      const medGenericLower = med.generic_name.toLowerCase();
      const firstWordRx = /^[a-z]+/i;
      const baseMedToken = (medNameLower.match(firstWordRx)?.[0] || medNameLower.split(' ')[0]).trim();
      const baseGenericToken = (medGenericLower.match(firstWordRx)?.[0] || medGenericLower.split(' ')[0]).trim();
      const synonyms = (med.synonyms || []).map((s) => normalizeDigits(s).toLowerCase());

      let score = 0;
      let matchType: MedicineMatchCandidate['matchType'] = 'FUZZY_TRIGRAM';

      // 1. Exact full name or brand match in input
      if (hasWordBoundaryMatch(normQuery, medNormLower) || hasWordBoundaryMatch(normQuery, medNameLower)) {
        score = 98;
        matchType = 'EXACT_NAME';
      } else if (medBrandLower && hasWordBoundaryMatch(normQuery, medBrandLower.split('/')[0].trim())) {
        score = 96;
        matchType = 'EXACT_BRAND';
      }
      // 2. Multilingual synonym / script / transliteration exact match
      else if (
        synonyms.some(
          (syn) =>
            (syn.length >= 4 || !/^[a-z0-9\s-]+$/i.test(syn)) &&
            syn.length >= 2 &&
            hasWordBoundaryMatch(normQuery, syn)
        )
      ) {
        const matchedSyn =
          synonyms.find(
            (syn) =>
              (syn.length >= 4 || !/^[a-z0-9\s-]+$/i.test(syn)) &&
              syn.length >= 2 &&
              hasWordBoundaryMatch(normQuery, syn)
          ) || '';
        score = matchedSyn.includes(' ') || /\d/.test(matchedSyn) ? 95 : 88;
        matchType = 'EXACT_SYNONYM';
      }
      // 3. Generic salt or base name token match
      else if (
        (baseMedToken.length >= 4 && hasWordBoundaryMatch(normQuery, baseMedToken)) ||
        (baseGenericToken.length >= 4 && hasWordBoundaryMatch(normQuery, baseGenericToken))
      ) {
        score = 86;
        matchType = 'GENERIC_SALT';
      }
      // 4. Trigram fuzzy similarity against EVERY extracted query token (so multi-word inputs work regardless of word order)
      else {
        const tokensToTest = queryTokens.length > 0 ? [normQuery, ...queryTokens] : [normQuery];
        let bestSim = 0;
        for (const qTok of tokensToTest) {
          if (qTok.length < 5 || GENERIC_NON_MEDICINE_WORDS.has(qTok) || /^\d+/.test(qTok)) continue;
          const simName = trigramSimilarity(qTok, medNormLower);
          const simBase = baseMedToken.length >= 5 ? trigramSimilarity(qTok, baseMedToken) : 0;
          const simGeneric = baseGenericToken.length >= 5 ? trigramSimilarity(qTok, baseGenericToken) : 0;
          const simSyn = Math.max(
            0,
            ...synonyms
              .filter((s) => s.length >= 5 && /^[a-z0-9\s]+$/.test(s))
              .map((s) => trigramSimilarity(qTok, s))
          );
          bestSim = Math.max(bestSim, simName, simBase, simGeneric, simSyn);
        }
        if (bestSim >= 0.62) {
          score = Math.round(bestSim * 90);
          matchType = 'FUZZY_TRIGRAM';
        }
      }

      if (score <= 0) continue;

      let strengthMismatchWarning: string | null = null;
      let formMismatchWarning: string | null = null;

      if (requestedStrength) {
        const reqNum = requestedStrength.replace(/[^0-9]/g, '');
        const medNums = Array.from(med.strength.matchAll(/\d+(?:\.\d+)?/g)).map((m) => m[0]);
        if (reqNum && medNums.length > 0) {
          if (medNums.includes(reqNum)) {
            if (matchType !== 'FUZZY_TRIGRAM') {
              score = Math.min(100, score + 5);
            }
          } else {
            score = Math.max(0, score - 25);
            strengthMismatchWarning = `Requested strength (${requestedStrength}) differs from catalogue record strength (${med.strength}). Never substitute strength without confirmation.`;
          }
        } else {
          // Catalogue entry has 'Standard' or unspecified numeric strength while user asked for a specific strength
          score = Math.max(0, score - 22);
          strengthMismatchWarning = `Requested strength (${requestedStrength}) differs from catalogue record strength (${med.strength}). Never substitute strength without confirmation.`;
        }
      }

      if (requestedForm) {
        if (med.dosage_form.toLowerCase() === requestedForm.toLowerCase()) {
          score = Math.min(100, score + 3);
        } else {
          score = Math.max(0, score - 20);
          formMismatchWarning = `Requested dosage form (${requestedForm}) differs from catalogue record form (${med.dosage_form}).`;
        }
      }

      if (score < 58) continue;

      const stock = getLivePharmacyStockForMedicine(med.id);

      scoredCandidates.push({
        medicine: med,
        confidence: score,
        matchType,
        strengthMismatchWarning,
        formMismatchWarning,
        availablePharmaciesCount: stock.length,
        lowestAvailablePrice: stock.length > 0 ? stock[0].unit_price : null
      });
    }

    scoredCandidates.sort((a, b) => b.confidence - a.confidence);
    return scoredCandidates;
  };

  let scoredCandidates = scoreCatalogue();

  // If no high-confidence match in memory, dynamically query live Supabase `medicines` table and full 253k CSV
  if (scoredCandidates.length === 0 || scoredCandidates[0].confidence < 75) {
    await enrichCatalogueFromSupabaseOrCsv(queryTokens);
    scoredCandidates = scoreCatalogue();
  }

  const topCandidates = scoredCandidates.slice(0, 5);
  const best = topCandidates[0] || null;

  if (!best || best.confidence < 58) {
    return {
      originalInput: rawInput,
      detectedLanguage,
      extractedQuery,
      requestedStrength,
      requestedForm,
      quantity,
      unit,
      matchedMedicine: null,
      confidence: 0,
      matchStatus: 'UNMATCHED',
      candidates: [],
      sameIngredientAlternatives: [],
      pharmacyStock: [],
      warningMessage: `No verified medicine matching "${extractedQuery}" was found in the ArogyaVaani database catalogue. AI will never invent unverified medicine records. Please check the spelling or search the catalogue manually.`
    };
  }

  const hasMismatch = Boolean(best.strengthMismatchWarning || best.formMismatchWarning);
  const secondBest = topCandidates[1];
  const isAmbiguous =
    best.confidence < 78 ||
    (secondBest &&
      secondBest.confidence >= 80 &&
      best.confidence - secondBest.confidence <= 5 &&
      secondBest.medicine.generic_name !== best.medicine.generic_name);

  const matchStatus: UniversalMedicineRecognitionResult['matchStatus'] = hasMismatch
    ? 'STRENGTH_OR_FORM_MISMATCH'
    : isAmbiguous
      ? 'AMBIGUOUS_CANDIDATES'
      : 'MATCHED_HIGH_CONFIDENCE';

  const pharmacyStock = getLivePharmacyStockForMedicine(best.medicine.id);
  const sameIngredientAlternatives = findSameIngredientAlternatives(best.medicine);

  const warningMessage = hasMismatch
    ? [best.strengthMismatchWarning, best.formMismatchWarning].filter(Boolean).join(' ')
    : isAmbiguous
      ? 'Multiple potential medicines matched your request. Please confirm the exact product, strength, and dosage form below.'
      : null;

  return {
    originalInput: rawInput,
    detectedLanguage,
    extractedQuery,
    requestedStrength,
    requestedForm,
    quantity,
    unit: best.medicine.unit || unit,
    matchedMedicine: best.medicine,
    confidence: best.confidence,
    matchStatus,
    candidates: topCandidates,
    sameIngredientAlternatives,
    pharmacyStock,
    warningMessage
  };
}

export interface RawMedicineImportRow {
  name: string;
  brand_name?: string;
  generic_name: string;
  active_ingredients?: string[];
  category?: string;
  dosage_form?: string;
  strength: string;
  unit?: string;
  manufacturer?: string;
  pack_size?: string;
  sku?: string;
  barcode?: string;
  requires_prescription?: boolean;
  reference_price?: number;
  synonyms?: string[];
  data_source?: string;
}

export async function importMedicineCatalogueRecords(
  rows: RawMedicineImportRow[],
  sourceName = 'ADMIN_BATCH_IMPORT',
  format: 'JSON' | 'CSV' | 'OPENFDA_API' | 'SEED' = 'JSON',
  actorId?: string
) {
  let processed = 0;
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  for (const row of rows) {
    processed++;
    if (!row.name || !row.generic_name || !row.strength) {
      skipped++;
      continue;
    }

    const normName = row.name.trim().toLowerCase().replace(/\s+/g, ' ');
    const normStrength = row.strength.trim();
    const normForm = (row.dosage_form || 'Tablet').trim();

    const existing = db.medicines.find(
      (m) =>
        (row.sku && m.sku === row.sku) ||
        ((m.normalized_name || m.name.toLowerCase()) === normName &&
          m.strength.toLowerCase() === normStrength.toLowerCase() &&
          m.dosage_form.toLowerCase() === normForm.toLowerCase())
    );

    if (existing) {
      existing.generic_name = row.generic_name.trim();
      existing.brand_name = row.brand_name || existing.brand_name;
      existing.manufacturer = row.manufacturer || existing.manufacturer;
      existing.reference_price = row.reference_price ?? existing.reference_price;
      if (row.synonyms && row.synonyms.length > 0) {
        const merged = new Set([...(existing.synonyms || []), ...row.synonyms.map((s) => s.toLowerCase())]);
        existing.synonyms = Array.from(merged);
      }
      existing.updated_at = now;
      updated++;
    } else {
      const newMed: Medicine = {
        id: crypto.randomUUID(),
        name: row.name.trim(),
        normalized_name: normName,
        brand_name: row.brand_name?.trim() || row.name.trim(),
        generic_name: row.generic_name.trim(),
        active_ingredients: row.active_ingredients || [`${row.generic_name.trim()} ${normStrength}`],
        category: row.category || 'Other Prescription and OTC Medicines',
        dosage_form: normForm,
        strength: normStrength,
        unit: row.unit || 'strips',
        manufacturer: row.manufacturer || 'Licensed Indian Pharmaceutical Manufacturer',
        pack_size: row.pack_size || '10 Units per Pack',
        sku: row.sku || `SKU-${normName.replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 8)}-${Date.now().toString().slice(-4)}`,
        barcode: row.barcode,
        requires_prescription: Boolean(row.requires_prescription),
        reference_price: Number(row.reference_price ?? 50),
        data_source: row.data_source || sourceName,
        is_verified_catalogue: true,
        synonyms: (row.synonyms || [normName, row.generic_name.toLowerCase()]).map((s) => s.toLowerCase()),
        created_at: now,
        updated_at: now
      };
      db.medicines.push(newMed);
      inserted++;
    }
  }

  const logEntry: MedicineImportLog = {
    id: crypto.randomUUID(),
    source_name: sourceName,
    format,
    records_processed: processed,
    records_inserted: inserted,
    records_updated: updated,
    duplicates_skipped: skipped,
    imported_by: actorId,
    created_at: now
  };
  db.medicine_import_logs.unshift(logEntry);

  if (supabaseAdmin && env.NODE_ENV !== 'test') {
    supabaseAdmin.from('medicine_import_logs').insert(logEntry).then(() => undefined, () => undefined);
  }

  return logEntry;
}
