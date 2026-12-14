import { requireAdmin } from '@/lib/authz';
import { prisma } from '@/lib/prisma';
import { sanitizeHttpUrl } from '@/lib/security';
import { NextResponse } from 'next/server';

const VALID_SHIPPING_STATUSES = new Set(['YES', 'NO', 'UNKNOWN']);

function parseShippingStatus(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  const s = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return VALID_SHIPPING_STATUSES.has(s) ? s : undefined;
}

function parseShippingNote(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().slice(0, 120);
  return trimmed.length > 0 ? trimmed : null;
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authz = await requireAdmin();
  if ('response' in authz) return authz.response;
  const { id } = await params;
  const clubId = parseInt(id, 10);
  if (isNaN(clubId)) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }
  const existing = await prisma.club.findFirst({
    where: { id: clubId, deletedAt: null },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Club not found' }, { status: 404 });
  }
  try {
    const { name, leagueId, officialSiteUrl, officialStoreUrl, shipsToArgentina, shippingNote } =
      await req.json();
    if (!name?.trim() || !leagueId) {
      return NextResponse.json({ error: 'Name and league are required' }, { status: 400 });
    }
    const parsedLeagueId = parseInt(leagueId, 10);
    if (isNaN(parsedLeagueId)) {
      return NextResponse.json({ error: 'Invalid leagueId' }, { status: 400 });
    }
    const safeSiteUrl = sanitizeHttpUrl(officialSiteUrl);
    const safeStoreUrl = sanitizeHttpUrl(officialStoreUrl);
    if (safeSiteUrl === null || safeStoreUrl === null) {
      return NextResponse.json(
        { error: 'URLs must use http:// or https://' },
        { status: 400 },
      );
    }
    const nextShipping = parseShippingStatus(shipsToArgentina);
    const nextShippingNote = parseShippingNote(shippingNote);
    const club = await prisma.club.update({
      where: { id: clubId },
      data: {
        name: name.trim(),
        leagueId: parsedLeagueId,
        officialSiteUrl: safeSiteUrl,
        officialStoreUrl: safeStoreUrl,
        ...(nextShipping !== undefined ? { shipsToArgentina: nextShipping } : {}),
        ...(nextShippingNote !== undefined ? { shippingNote: nextShippingNote } : {}),
      },
      include: { league: true },
    });
    return NextResponse.json(club);
  } catch {
    return NextResponse.json({ error: 'Failed to update club' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authz = await requireAdmin();
  if ('response' in authz) return authz.response;
  const { id } = await params;
  const clubId = parseInt(id, 10);
  if (isNaN(clubId)) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }
  const target = await prisma.club.findFirst({
    where: { id: clubId, deletedAt: null },
    select: { id: true },
  });
  if (!target) {
    return NextResponse.json({ error: 'Club not found' }, { status: 404 });
  }
  try {
    const now = new Date();
    await prisma.product.updateMany({
      where: { clubId, deletedAt: null },
      data: { deletedAt: now },
    });
    await prisma.club.update({ where: { id: clubId }, data: { deletedAt: now } });
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: 'Failed to delete club' }, { status: 500 });
  }
}
