// productsProcessor.ts
import { prisma } from '../../../lib/prisma';
import { Product } from '../../../types/Product';
import { normalizeProducts } from '../scrappers/shared/core/parsers';

const HISTORY_RETENTION_DAYS = 90;

export async function purgeOldHistory() {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - HISTORY_RETENTION_DAYS);
  await prisma.productHistory.deleteMany({
    where: { recordedAt: { lt: cutoff } },
  });
}

export async function processProducts(data: Product[], clubId: number) {
  const cleanData = normalizeProducts(data);
  if (cleanData.length === 0) {
    return prisma.product.findMany({
      where: { clubId, deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  const returnedNames = new Set(cleanData.map((p) => p.name.toLowerCase()));

  // 1. Fetch all existing active products in one query
  const existingProducts = await prisma.product.findMany({
    where: { clubId, deletedAt: null },
  });
  const existingByName = new Map(existingProducts.map((p) => [p.name.toLowerCase(), p]));

  // 2. Classify incoming products into creates vs actual updates (skipping no-ops)
  type NewProduct = {
    name: string;
    price: number;
    currency: string;
    productUrl: string;
    imageUrl: string | null;
    inStock: boolean | null;
    availableSizes: string[];
    clubId: number;
  };
  const toCreate: NewProduct[] = [];
  const toUpdate: Array<{
    id: number;
    price: number;
    currency: string;
    productUrl: string;
    imageUrl?: string | null;
    inStock?: boolean | null;
    availableSizes?: string[];
    priceChanged: boolean;
  }> = [];

  for (const product of cleanData) {
    const currency = product.currency ?? 'USD';
    const existing = existingByName.get(product.name.toLowerCase());
    if (existing) {
      const priceChanged = existing.price !== product.price || existing.currency !== currency;
      const urlChanged = existing.productUrl !== product.productUrl;
      const nextImage = product.imageUrl ?? undefined;
      const imageChanged = nextImage !== undefined && existing.imageUrl !== nextImage;
      const nextInStock = product.inStock;
      const stockChanged = nextInStock !== undefined && existing.inStock !== nextInStock;
      const nextSizes = product.availableSizes;
      const sizesChanged =
        nextSizes !== undefined && existing.availableSizes.join(',') !== nextSizes.join(',');

      if (priceChanged || urlChanged || imageChanged || stockChanged || sizesChanged) {
        toUpdate.push({
          id: existing.id,
          price: product.price,
          currency,
          productUrl: product.productUrl,
          ...(nextImage !== undefined ? { imageUrl: nextImage } : {}),
          ...(nextInStock !== undefined ? { inStock: nextInStock } : {}),
          ...(nextSizes !== undefined ? { availableSizes: nextSizes } : {}),
          priceChanged,
        });
      }
    } else {
      toCreate.push({
        name: product.name,
        price: product.price,
        currency,
        productUrl: product.productUrl,
        imageUrl: product.imageUrl ?? null,
        inStock: product.inStock ?? null,
        availableSizes: product.availableSizes ?? [],
        clubId,
      });
    }
  }

  // 3. Batch-create new products and their initial history in a transaction
  if (toCreate.length > 0) {
    const created = await prisma.product.createManyAndReturn({ data: toCreate });
    await prisma.productHistory.createMany({
      data: created.map((p) => ({ productId: p.id, price: p.price, currency: p.currency })),
    });
  }

  // 4. Bulk-update changed products in a single round-trip (avoids 5s Prisma transaction
  //    timeouts on large clubs like Hull City / Lanús / Sevilla across cross-region latency)
  //    and record history only for price/currency changes.
  const historyEntries = toUpdate
    .filter((u) => u.priceChanged)
    .map((u) => ({ productId: u.id, price: u.price, currency: u.currency }));

  if (toUpdate.length > 0) {
    const ids = toUpdate.map((u) => u.id);
    const prices = toUpdate.map((u) => u.price);
    const currencies = toUpdate.map((u) => u.currency);
    const urls = toUpdate.map((u) => u.productUrl);
    const images: Array<string | null> = toUpdate.map((u) => u.imageUrl ?? null);
    const inStocks: Array<boolean | null> = toUpdate.map((u) =>
      u.inStock === undefined ? null : u.inStock,
    );
    const sizesCsvs: Array<string | null> = toUpdate.map((u) =>
      u.availableSizes === undefined ? null : u.availableSizes.join(','),
    );

    await prisma.$executeRaw`
      UPDATE "Product" AS p
      SET
        price            = v.price,
        currency         = v.currency,
        "productUrl"     = v.product_url,
        "imageUrl"       = COALESCE(v.image_url, p."imageUrl"),
        "inStock"        = COALESCE(v.in_stock, p."inStock"),
        "availableSizes" = CASE
                             WHEN v.sizes_csv IS NULL THEN p."availableSizes"
                             WHEN v.sizes_csv = '' THEN ARRAY[]::text[]
                             ELSE string_to_array(v.sizes_csv, ',')
                           END,
        "updatedAt"      = NOW()
      FROM UNNEST(
        ${ids}::int[],
        ${prices}::float8[],
        ${currencies}::text[],
        ${urls}::text[],
        ${images}::text[],
        ${inStocks}::boolean[],
        ${sizesCsvs}::text[]
      ) AS v(id, price, currency, product_url, image_url, in_stock, sizes_csv)
      WHERE p.id = v.id
    `;
  }

  if (historyEntries.length > 0) {
    await prisma.productHistory.createMany({ data: historyEntries });
  }

  // 5. Handle products no longer returned by the scraper — grace period of 3 days
  //    before soft-deleting, to avoid losing products that are temporarily unavailable.
  const now = new Date();
  const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
  const missingProducts = existingProducts.filter((p) => !returnedNames.has(p.name.toLowerCase()));

  const toSoftDelete = missingProducts
    .filter(
      (p) => p.missingSince != null && now.getTime() - p.missingSince.getTime() >= THREE_DAYS_MS,
    )
    .map((p) => p.id);

  const toMarkMissing = missingProducts.filter((p) => p.missingSince == null).map((p) => p.id);

  // Clear missingSince for products that came back
  const returnedWithMissing = existingProducts
    .filter((p) => returnedNames.has(p.name.toLowerCase()) && p.missingSince != null)
    .map((p) => p.id);

  await Promise.all([
    toSoftDelete.length > 0
      ? prisma.product.updateMany({ where: { id: { in: toSoftDelete } }, data: { deletedAt: now } })
      : Promise.resolve(),
    toMarkMissing.length > 0
      ? prisma.product.updateMany({
          where: { id: { in: toMarkMissing } },
          data: { missingSince: now },
        })
      : Promise.resolve(),
    returnedWithMissing.length > 0
      ? prisma.product.updateMany({
          where: { id: { in: returnedWithMissing } },
          data: { missingSince: null },
        })
      : Promise.resolve(),
  ]);

  // 6. Return the up-to-date DB records
  return prisma.product.findMany({
    where: { clubId, deletedAt: null },
    orderBy: { name: 'asc' },
  });
}
