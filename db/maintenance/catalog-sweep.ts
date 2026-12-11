import {
  filesystemImageStore,
  LOCAL_IMAGE_DIR,
  remoteImageStore,
  type ImageStore,
} from '../../lib/catalog/io/image-store.ts';
import {
  parseSweepArgs,
  sweepAllowed,
  sweepCandidates,
} from '../../lib/catalog/logic/images.ts';

import { requiredEnv, withClient } from '../provision/sql.ts';

/**
 * Lists photo blobs that no `product_images` row references and that were
 * written more than 24 hours ago. A dry run unless given `--delete`.
 * `--store local` sweeps `.data/catalog-images`; a Netlify store name needs
 * NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN. The production store is swept
 * only from CircleCI on `main`.
 */
const parsed = parseSweepArgs(process.argv.slice(2));
if (!parsed.ok) {
  console.error(parsed.message);
  process.exit(1);
}
const { store: name, remove } = parsed.options;
if (
  !sweepAllowed({
    store: name,
    circleci: process.env.CIRCLECI,
    branch: process.env.CIRCLE_BRANCH,
  })
) {
  console.error(
    'catalog-images-prod is swept only from CircleCI on main, with the production context.',
  );
  process.exit(1);
}

const store: ImageStore =
  name === 'local'
    ? filesystemImageStore(LOCAL_IMAGE_DIR)
    : remoteImageStore({
        name,
        siteID: requiredEnv('NETLIFY_SITE_ID'),
        token: requiredEnv('NETLIFY_AUTH_TOKEN'),
      });

// Listed before the rows are read: a photo uploaded meanwhile is either
// referenced or younger than 24 hours.
const blobs = await store.list();
const referenced = await withClient(
  requiredEnv('DATABASE_URL'),
  async (client) => {
    const rows = await client.query<{ blob_key: string }>(
      'SELECT DISTINCT blob_key FROM product_images',
    );
    return new Set(rows.rows.map((row) => row.blob_key));
  },
);
const keys = sweepCandidates({ blobs, referenced, now: new Date() });

console.log(
  `${blobs.length} stored photos, ${referenced.size} referenced, ${keys.length} unused for more than 24 hours.`,
);
for (const key of keys) {
  if (remove) await store.remove(key);
  console.log(`${remove ? 'Deleted' : 'Would delete'} ${key}`);
}
if (!remove && keys.length > 0) {
  console.log('Dry run. Run again with --delete to remove them.');
}
