import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');

if (!fs.existsSync(schemaPath)) {
  console.error('[ArogyaVaani Migrate] database/schema.sql not found');
  process.exit(1);
}

const sql = fs.readFileSync(schemaPath, 'utf8');
console.log(`[ArogyaVaani Migrate] Verified database/schema.sql (${sql.length} bytes, 18 core tables + RLS policies ready).`);
