import { db, supabaseAdmin } from '../config/db.js';

async function runSeed() {
  db.seed();

  if (supabaseAdmin) {
    console.log('[ArogyaVaani Seed] Syncing demonstration records and verificarion accounts to Supabase PostgreSQL...');

    const profilesPayload = db.profiles.map(({ password_hash: _, ...rest }) => rest);
    const { error: profErr } = await supabaseAdmin.from('profiles').upsert(profilesPayload, { onConflict: 'id' });
    if (profErr) console.warn('[ArogyaVaani Seed] profiles sync note:', profErr.message);

    const { error: addrErr } = await supabaseAdmin.from('addresses').upsert(db.addresses, { onConflict: 'id' });
    if (addrErr) console.warn('[ArogyaVaani Seed] addresses sync note:', addrErr.message);

    const { error: vendErr } = await supabaseAdmin.from('vendors').upsert(db.vendors, { onConflict: 'id' });
    if (vendErr) console.warn('[ArogyaVaani Seed] vendors sync note:', vendErr.message);

    const { error: hospErr } = await supabaseAdmin.from('hospitals').upsert(db.hospitals, { onConflict: 'id' });
    if (hospErr) console.warn('[ArogyaVaani Seed] hospitals sync note:', hospErr.message);

    const { error: docErr } = await supabaseAdmin.from('doctors').upsert(db.doctors, { onConflict: 'id' });
    if (docErr) console.warn('[ArogyaVaani Seed] doctors sync note:', docErr.message);

    // Sync all core NLEM medicines referenced by inventory so foreign keys in inventory succeed
    const coreMeds = db.medicines
      .filter((m) => m.id.startsWith('44444444-'))
      .map((m) => ({
        id: m.id,
        medicine_name: m.medicine_name || m.name,
        name: m.name,
        normalized_name: m.normalized_name || m.name.toLowerCase(),
        brand_name: m.brand_name || m.name,
        generic_name: m.generic_name,
        composition: m.composition || (m.active_ingredients || []).join(' + '),
        category: m.category,
        dosage_form: m.dosage_form,
        strength: m.strength,
        packaging: m.pack_size || '10 Tablets per Strip',
        unit: m.unit,
        manufacturer: m.manufacturer || 'Licensed Indian Pharma',
        requires_prescription: m.requires_prescription,
        reference_price: m.reference_price,
        source: m.data_source || 'NPPA_CDSCO_REFERENCE'
      }));
    const { error: medErr } = await supabaseAdmin.from('medicines').upsert(coreMeds, { onConflict: 'id' });
    if (medErr) console.warn('[ArogyaVaani Seed] medicines sync note:', medErr.message);

    const { error: invErr } = await supabaseAdmin.from('inventory').upsert(db.inventory, { onConflict: 'id' });
    if (invErr) console.warn('[ArogyaVaani Seed] inventory sync note:', invErr.message);

    const tables = ['profiles', 'addresses', 'vendors', 'medicines', 'inventory', 'hospitals', 'doctors'];
    for (const t of tables) {
      const { count, error } = await supabaseAdmin.from(t).select('*', { count: 'exact', head: true });
      console.log(`[Supabase Live Table] ${t.padEnd(15)} -> ${count ?? 0} rows (${error ? error.message : 'OK'})`);
    }
  }

  console.log(
    `[ArogyaVaani Seed] Completed: ${db.medicines.length} active catalogue medicines, ${db.vendors.length} pharmacies, ${db.hospitals.length} hospitals, ${db.doctors.length} doctors.`
  );
}

runSeed();
