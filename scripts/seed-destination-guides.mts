import { readFile, access } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import { guideSchema } from '../apps/api/src/guide-data.ts'

const content = JSON.parse(await readFile(new URL('../catalog/destination-guides.json',import.meta.url),'utf8')).map((g:unknown)=>guideSchema.parse(g))
const publish = process.argv.includes('--publish')
const url = process.env.SUPABASE_URL; const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required.')
const db = createClient(url,key,{auth:{persistSession:false}})
for (const guide of content) {
  for (const photo of guide.photos) await access(new URL(`../apps/web/public${photo.path}`,import.meta.url))
  const result = await db.from('catalog_locations').select('id,name').eq('name',guide.title)
  if (result.error) throw result.error
  if (result.data.length !== 1) throw new Error(`${guide.title}: expected one exact catalog location; seed the travel catalog first.`)
  const id = result.data[0]!.id
  const entry = await db.from('catalog_entries').select('active').eq('source_id',id).eq('catalog_type','location').single()
  if (entry.error || !entry.data.active) throw new Error(`${guide.title}: catalog location must be active before publishing.`)
  if (publish) {
    // Insert-only seeding preserves subsequent platform edits and all company overrides.
    const result = await db.from('destination_guides').upsert({location_id:id,published:guide,published_at:new Date().toISOString()},{onConflict:'location_id',ignoreDuplicates:true})
    if (result.error) throw new Error(`Apply 0012_destination_guides.sql first: ${result.error.message}`)
  }
  console.log(`${publish ? 'Seeded (existing guides preserved)' : 'Validated, no changes'}: ${guide.title} (${guide.photos.length} photos, ${guide.attractions.length} attractions, ${guide.food.length} food suggestions, ${guide.nearby.length} nearby places)`)
}
if (!publish) console.log('After the migration, API and frontend deployment, rerun with --publish to make new shared guides visible.')
