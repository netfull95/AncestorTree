/**
 * Migrate document objects using server credentials supplied to the process.
 * Does not read/write .env files. Default is inventory-only; --apply performs
 * verified copy, conditional metadata update, then removal of the public copy.
 * Run only in a trusted administrative environment, after migration 28.
 */
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Supply Supabase URL/service role in the trusted process environment. Do not paste secrets into logs.');
const client = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const apply = process.argv.includes('--apply');
const project = new URL(url);
const marker = '/storage/v1/object/public/media/';
const hash = buffer => createHash('sha256').update(buffer).digest('hex');
let migrated = 0, pending = 0;

async function run() {
  if (apply) {
    const bucket = await client.storage.getBucket('documents');
    if (bucket.error || !bucket.data || bucket.data.public !== false) {
      throw new Error('Migration 28 and a private documents bucket are required before --apply.');
    }
  }
  const docs = [];
  for (let offset=0;;offset+=100) {
    const {data,error} = await client.from('clan_documents').select('id,file_url,file_type').order('id').range(offset,offset+99);
    if(error) throw new Error(`Cannot list documents (${error.code})`);
    if(!data?.length) break;
    docs.push(...data);
  }
  // Migration 28 prevents adding/changing a row to a public URL. Count all
  // existing references, including differently encoded URLs, before cleanup.
  const remaining = new Map();
  for (const doc of docs) {
    if (doc.file_url.startsWith(project.origin+marker)) {
      const path = decodeURIComponent(new URL(doc.file_url).pathname.slice(marker.length));
      remaining.set(path,(remaining.get(path)||0)+1);
    }
  }
    for(const doc of docs) {
      if(doc.file_url.startsWith('storage://documents/')) {
        // After an interrupted run, metadata already points at the private copy.
        // Remove its old public copy only after byte-for-byte verification below.
        if (!doc.file_url.startsWith(`storage://documents/migrated/${doc.id}/`)) continue;
      } else if (!doc.file_url.startsWith(project.origin+marker)) {
        pending++;
        console.log(`SKIP ${doc.id}: external/unrecognized source requires manual review`);
        continue;
      }
      const originalPath = doc.file_url.startsWith('storage://documents/migrated/')
        ? doc.file_url.slice(`storage://documents/migrated/${doc.id}/`.length)
        : decodeURIComponent(new URL(doc.file_url).pathname.slice(marker.length));
      if (!originalPath.startsWith('documents/') || originalPath.split('/').some(p=>!p || p==='..' || p==='.') || originalPath.includes('\\')) {
        pending++;console.log(`SKIP ${doc.id}: unexpected path`);continue;
      }
      const targetPath = `migrated/${doc.id}/${originalPath}`;
      if(!apply) {pending++;console.log(`READY ${doc.id}`);continue;}
      const source = await client.storage.from('media').download(originalPath);
      if(source.error) {
        if(doc.file_url===`storage://documents/${targetPath}` && (String(source.error.statusCode)==='404' || source.error.message==='Object not found')) continue;
        throw new Error(`Cannot download source for ${doc.id}`);
      }
      const bytes = Buffer.from(await source.data.arrayBuffer());
      const uploaded = await client.storage.from('documents').upload(targetPath,bytes,{contentType:source.data.type || doc.file_type,upsert:false});
      // A previous interrupted run may already have copied this object. Only
      // a matching private download below permits metadata/source changes.
      void uploaded;
      const copy = await client.storage.from('documents').download(targetPath);
      if(copy.error || hash(Buffer.from(await copy.data.arrayBuffer()))!==hash(bytes)) throw new Error(`Copy verification failed for ${doc.id}`);
      const updated = await client.from('clan_documents').update({file_url:`storage://documents/${targetPath}`}).eq('id',doc.id).eq('file_url',doc.file_url).select('id');
      if(updated.error || updated.data?.length!==1) throw new Error(`Document changed concurrently: ${doc.id}; public source retained`);
      if (doc.file_url.startsWith(project.origin+marker)) remaining.set(originalPath,Math.max(0,(remaining.get(originalPath)||1)-1));
      if (!(remaining.get(originalPath) || 0)) {
        const removed = await client.storage.from('media').remove([originalPath]);
        if(removed.error) throw new Error(`Private copy saved; public source cleanup pending for ${doc.id}`);
      }
      migrated++;
    }
  console.log(JSON.stringify({mode:apply?'apply':'inventory',migrated,pending}));
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
