-- Additive, idempotent migration: shipping to Argentina on Club + stock & available sizes on Product
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'Club'
          AND column_name = 'shipsToArgentina'
    ) THEN
        ALTER TABLE "Club" ADD COLUMN "shipsToArgentina" TEXT NOT NULL DEFAULT 'UNKNOWN';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'Club'
          AND column_name = 'shippingNote'
    ) THEN
        ALTER TABLE "Club" ADD COLUMN "shippingNote" TEXT;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'Product'
          AND column_name = 'inStock'
    ) THEN
        ALTER TABLE "Product" ADD COLUMN "inStock" BOOLEAN;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'Product'
          AND column_name = 'availableSizes'
    ) THEN
        ALTER TABLE "Product" ADD COLUMN "availableSizes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
    END IF;
END $$;

-- Seed Argentine clubs (Primera División) as local shipping to Argentina
UPDATE "Club" AS c
SET
    "shipsToArgentina" = 'YES',
    "shippingNote" = COALESCE(c."shippingNote", 'Envío local AR')
FROM "League" AS l
WHERE c."leagueId" = l.id
  AND l.name = 'Primera División'
  AND c."shipsToArgentina" = 'UNKNOWN';
