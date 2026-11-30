import fs from 'fs';
import path from 'path';
import readline from 'readline';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const CSV_PATH = path.resolve(__dirname, '../../database/indian_medicine_data.csv');
const SUMMARY_JSON_PATH = path.resolve(__dirname, '../../database/import_report.json');
const SEED_JSON_PATH = path.resolve(__dirname, '../../database/imported_medicines_seed.json');
const INVALID_LOG_PATH = path.resolve(__dirname, '../../database/invalid_medicine_rows.log');

export interface CleanedMedicineRecord {
  id: string;
  medicine_name: string;
  name: string;
  normalized_name: string;
  brand_name: string | null;
  generic_name: string | null;
  composition: string | null;
  manufacturer: string | null;
  strength: string | null;
  dosage_form: string | null;
  packaging: string | null;
  category: string | null;
  description: string | null;
  source: string;
  source_row_id: string;
  unit: string;
  requires_prescription: boolean;
  reference_price: number;
}

export function parseCSVRow(line: string): string[] {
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

const KNOWN_FORMS: Array<{ pattern: RegExp; canonical: string; defaultUnit: string }> = [
  { pattern: /\b(tablet\s*sr|tablet\s*er|tablet\s*dt|tablet\s*md|tablets?|tabs?)\b/i, canonical: 'Tablet', defaultUnit: 'strips' },
  { pattern: /\b(capsule\s*sr|capsule\s*dr|capsules?|caps?|softgels?|rotacaps?)\b/i, canonical: 'Capsule', defaultUnit: 'strips' },
  { pattern: /\b(syrup|oral\s*liquid|elixir|linctus)\b/i, canonical: 'Syrup', defaultUnit: 'bottles' },
  { pattern: /\b(oral\s*suspension|suspension|dry\s*syrup)\b/i, canonical: 'Suspension', defaultUnit: 'bottles' },
  { pattern: /\b(injection|infusion|vial|ampoule|prefilled\s*syringe)\b/i, canonical: 'Injection', defaultUnit: 'vials' },
  { pattern: /\b(cream)\b/i, canonical: 'Cream', defaultUnit: 'tubes' },
  { pattern: /\b(ointment)\b/i, canonical: 'Ointment', defaultUnit: 'tubes' },
  { pattern: /\b(gel)\b/i, canonical: 'Gel', defaultUnit: 'tubes' },
  { pattern: /\b(lotion)\b/i, canonical: 'Lotion', defaultUnit: 'bottles' },
  { pattern: /\b(eye\s*drops?|ear\s*drops?|nasal\s*drops?|oral\s*drops?|drops?)\b/i, canonical: 'Drops', defaultUnit: 'bottles' },
  { pattern: /\b(inhaler|mdi|respules?|transhaler)\b/i, canonical: 'Inhaler', defaultUnit: 'inhalers' },
  { pattern: /\b(nasal\s*spray|spray)\b/i, canonical: 'Spray', defaultUnit: 'bottles' },
  { pattern: /\b(powder|granules|sachet)\b/i, canonical: 'Powder', defaultUnit: 'packs' },
  { pattern: /\b(solution|mouth\s*wash|gargle)\b/i, canonical: 'Solution', defaultUnit: 'bottles' }
];

/**
 * Extracts generic name and strength from short_composition1 & short_composition2
 * Example: short_composition1="Amoxycillin  (500mg)", short_composition2="Clavulanic Acid (125mg)"
 * -> composition: "Amoxycillin (500mg) + Clavulanic Acid (125mg)"
 * -> generic_name: "Amoxycillin + Clavulanic Acid"
 * -> strength: "500mg + 125mg"
 * Never invents values when composition is empty.
 */
export function parseCompositionAndStrength(comp1Raw: string, comp2Raw: string): {
  composition: string | null;
  generic_name: string | null;
  strength: string | null;
} {
  const c1 = comp1Raw.replace(/\s+/g, ' ').trim();
  const c2 = comp2Raw.replace(/\s+/g, ' ').trim();
  const parts = [c1, c2].filter((p) => p.length > 0);
  if (parts.length === 0) {
    return { composition: null, generic_name: null, strength: null };
  }

  const composition = parts.join(' + ');
  const genericNames: string[] = [];
  const strengths: string[] = [];

  for (const part of parts) {
    const match = part.match(/^([^(]+?)\s*\(([^)]+)\)$/);
    if (match) {
      const salt = match[1].trim();
      const str = match[2].trim();
      if (salt) genericNames.push(salt);
      if (str) strengths.push(str);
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

/**
 * Extracts dosage form and unit ONLY when unambiguously present in pack_size_label or medicine_name.
 * Never infers dosage form if neither field states it.
 */
export function extractDosageFormAndUnit(medicineName: string, packSizeLabel: string): {
  dosage_form: string | null;
  unit: string;
} {
  const combined = `${packSizeLabel} ${medicineName}`;
  for (const f of KNOWN_FORMS) {
    if (f.pattern.test(combined)) {
      return { dosage_form: f.canonical, unit: f.defaultUnit };
    }
  }
  return { dosage_form: null, unit: 'strips' };
}

/**
 * Extracts trade/brand name prefix from medicine_name without treating manufacturer as brand_name.
 * Example: "Augmentin 625 Duo Tablet" -> "Augmentin 625 Duo"
 */
export function extractBrandName(medicineName: string): string | null {
  const cleaned = medicineName
    .replace(/\b(Tablets?|Capsules?|Syrup|Oral\s*Suspension|Suspension|Injection|Cream|Ointment|Gel|Drops|Inhaler|Solution|Lotion|Powder|Sachet|SR|ER|DR|PR|DT|MD)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : medicineName.trim();
}

export function deterministicUuid(key: string): string {
  const hash = crypto.createHash('md5').update(key).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export async function runCsvImport(options: { maxSupabaseSyncBatch?: number } = {}) {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(`CSV dataset not found at ${CSV_PATH}`);
  }

  const supabaseUrl = process.env.SUPABASE_URL || '';
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const supabase =
    supabaseUrl && supabaseKey
      ? createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } })
      : null;

  let totalSourceRows = 0;
  let validRecords = 0;
  let insertedRecords = 0;
  let updatedRecords = 0;
  let skippedDiscontinued = 0;
  let duplicateRecordsDetected = 0;
  let missingMedicineNameCount = 0;
  let failedRecords = 0;

  const exactLineSet = new Set<string>();
  const productDedupMap = new Map<string, CleanedMedicineRecord>();
  const invalidLogs: string[] = [];

  const fileStream = fs.createReadStream(CSV_PATH, { encoding: 'utf8' });
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let isHeader = true;
  let headers: string[] = [];

  for await (const rawLine of rl) {
    const line = rawLine.replace(/^\uFEFF/, '').trim();
    if (!line) continue;

    if (isHeader) {
      headers = parseCSVRow(line);
      isHeader = false;
      continue;
    }

    totalSourceRows++;

    if (exactLineSet.has(line)) {
      duplicateRecordsDetected++;
      continue;
    }
    exactLineSet.add(line);

    const cols = parseCSVRow(line);
    // Actual CSV headers: id,name,price(₹),Is_discontinued,manufacturer_name,type,pack_size_label,short_composition1,short_composition2
    const [
      csvId = '',
      rawName = '',
      rawPrice = '',
      rawDiscontinued = '',
      rawManufacturer = '',
      rawType = '',
      rawPackSize = '',
      rawComp1 = '',
      rawComp2 = ''
    ] = cols;

    if (!rawName || rawName.trim().length < 2) {
      missingMedicineNameCount++;
      failedRecords++;
      invalidLogs.push(`Row ${csvId || totalSourceRows}: Missing medicine name`);
      continue;
    }

    // Exclude discontinued medicines from active ordering catalogue
    if (rawDiscontinued.trim().toUpperCase() === 'TRUE') {
      skippedDiscontinued++;
      continue;
    }

    const medicineName = rawName.trim();
    const normalizedName = medicineName.toLowerCase().replace(/\s+/g, ' ');
    const manufacturer = rawManufacturer.trim() || null;
    const packaging = rawPackSize.trim() || null;
    const category = rawType.trim() || null;
    const { composition, generic_name, strength } = parseCompositionAndStrength(rawComp1 || '', rawComp2 || '');
    const { dosage_form, unit } = extractDosageFormAndUnit(medicineName, rawPackSize || '');
    const brand_name = extractBrandName(medicineName);
    const parsedPrice = Number(rawPrice);
    const reference_price = !Number.isNaN(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;

    // Duplicate detection key: normalized_name + strength + dosage_form + manufacturer + packaging
    const dedupKey = [
      normalizedName,
      (strength || '').toLowerCase(),
      (dosage_form || '').toLowerCase(),
      (manufacturer || '').toLowerCase(),
      (packaging || '').toLowerCase()
    ].join('::');

    const record: CleanedMedicineRecord = {
      id: deterministicUuid(dedupKey),
      medicine_name: medicineName,
      name: medicineName,
      normalized_name: normalizedName,
      brand_name,
      generic_name: generic_name || medicineName,
      composition,
      manufacturer,
      strength: strength || 'Standard',
      dosage_form: dosage_form || 'Standard',
      packaging,
      category: category || 'allopathy',
      description: composition && packaging ? `${medicineName} (${composition}) — ${packaging}` : packaging,
      source: 'indian_medicine_data.csv',
      source_row_id: csvId || String(totalSourceRows),
      unit,
      requires_prescription: /antibiotic|amoxycillin|azithromycin|ciprofloxacin|metformin|amlodipine|telmisartan|atorvastatin|alprazolam|lorazepam|clonidine|pregabalin/i.test(
        composition || medicineName
      ),
      reference_price
    };

    validRecords++;

    if (productDedupMap.has(dedupKey)) {
      duplicateRecordsDetected++;
      updatedRecords++;
      productDedupMap.set(dedupKey, record);
    } else {
      insertedRecords++;
      productDedupMap.set(dedupKey, record);
    }
  }

  if (invalidLogs.length > 0) {
    fs.writeFileSync(INVALID_LOG_PATH, invalidLogs.join('\n'), 'utf8');
  }

  // Batch seed to Supabase PostgreSQL in safe chunks of 500 records
  let supabaseSyncedCount = 0;
  let supabaseSchemaMode = 'LOCAL_CATALOGUE_INDEX';
  const uniqueRecords = Array.from(productDedupMap.values());
  const maxBatchToSync = options.maxSupabaseSyncBatch ?? 2500;

  if (supabase) {
    try {
      // Probe Supabase connectivity and columns with a 3s timeout
      const probe = await Promise.race([
        supabase.from('medicines').select('id,name').limit(1),
        new Promise<{ data: null; error: Error }>((resolve) =>
          setTimeout(() => resolve({ data: null, error: new Error('Supabase probe timeout') }), 3000)
        )
      ]);

      if (probe.error) {
        console.log(`[ImportMedicines] Supabase probe status: ${probe.error.message}`);
      } else {
        supabaseSchemaMode = 'SUPABASE_POSTGRESQL_BATCH_UPSERT';
        const batchSize = 500;
        const sliceToSync = uniqueRecords.slice(0, maxBatchToSync);

        for (let i = 0; i < sliceToSync.length; i += batchSize) {
          const chunk = sliceToSync.slice(i, i + batchSize);
          // Upsert full schema; if remote table only has base 001 columns, fallback to base columns cleanly
          const { error: upsertErr } = await Promise.race([
            supabase.from('medicines').upsert(chunk, { onConflict: 'id' }),
            new Promise<{ error: Error }>((resolve) =>
              setTimeout(() => resolve({ error: new Error('Batch timeout') }), 4500)
            )
          ]);

          if (upsertErr) {
            const baseChunk = chunk.map((r) => ({
              id: r.id,
              name: r.name,
              generic_name: r.generic_name || r.name,
              category: r.category || 'allopathy',
              dosage_form: r.dosage_form || 'Tablet',
              strength: r.strength || 'Standard',
              unit: r.unit,
              requires_prescription: r.requires_prescription,
              reference_price: r.reference_price
            }));
            const { error: baseErr } = await Promise.race([
              supabase.from('medicines').upsert(baseChunk, { onConflict: 'id' }),
              new Promise<{ error: Error }>((resolve) =>
                setTimeout(() => resolve({ error: new Error('Base batch timeout') }), 4500)
              )
            ]);
            if (!baseErr) {
              supabaseSyncedCount += chunk.length;
            }
          } else {
            supabaseSyncedCount += chunk.length;
          }
          console.log(
            `[ImportMedicines] Progress: Synced ${supabaseSyncedCount}/${sliceToSync.length} batch records to Supabase...`
          );
        }
      }
    } catch (err) {
      console.log(`[ImportMedicines] Supabase sync note: ${err instanceof Error ? err.message : 'fallback'}`);
      supabaseSchemaMode = 'LOCAL_CATALOGUE_INDEX_FALLBACK';
    }
  }

  // Persist curated seed index (first 1,500 deduplicated CSV records across A-Z) for fast relational boot & offline queries
  const step = Math.max(1, Math.floor(uniqueRecords.length / 1500));
  const representativeRecords: CleanedMedicineRecord[] = [];
  for (let i = 0; i < uniqueRecords.length && representativeRecords.length < 1500; i += step) {
    representativeRecords.push(uniqueRecords[i]);
  }
  // Ensure top 200 records from the CSV are always included too
  const topIds = new Set(representativeRecords.map((r) => r.id));
  for (let i = 0; i < Math.min(200, uniqueRecords.length); i++) {
    if (!topIds.has(uniqueRecords[i].id)) {
      representativeRecords.unshift(uniqueRecords[i]);
      topIds.add(uniqueRecords[i].id);
    }
  }
  fs.writeFileSync(SEED_JSON_PATH, JSON.stringify(representativeRecords, null, 2), 'utf8');

  const report = {
    datasetFile: 'database/indian_medicine_data.csv',
    headersDetected: headers,
    totalSourceCsvRecords: totalSourceRows,
    totalValidRecords: validRecords,
    totalInsertedUniqueRecords: insertedRecords,
    totalUpdatedDuplicateRecords: updatedRecords,
    totalSkippedDiscontinuedRecords: skippedDiscontinued,
    totalFailedRecords: failedRecords,
    duplicateRecordsDetected,
    missingMedicineNamesCount: missingMedicineNameCount,
    finalUniqueCatalogueCount: uniqueRecords.length,
    supabaseSyncMode: supabaseSchemaMode,
    supabaseBatchSyncedRecords: supabaseSyncedCount,
    timestamp: new Date().toISOString()
  };

  fs.writeFileSync(SUMMARY_JSON_PATH, JSON.stringify(report, null, 2), 'utf8');
  return { report, sampleRecords: uniqueRecords.slice(0, 10) };
}

// Execute directly when run via CLI (`npm run import:medicines`)
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  console.log('[ImportMedicines] Starting indian_medicine_data.csv inspection, cleaning, and batch import...');
  runCsvImport({ maxSupabaseSyncBatch: 2500 })
    .then(({ report }) => {
      console.log('[ImportMedicines] Completed successfully:');
      console.log(JSON.stringify(report, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('[ImportMedicines] Fatal error:', err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
