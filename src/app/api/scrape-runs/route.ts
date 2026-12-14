import { requireAdmin } from '@/lib/authz';
import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';

export async function GET() {
  const authz = await requireAdmin();
  if ('response' in authz) return authz.response;

  const runs = await prisma.scrapeRun.findMany({
    orderBy: { startedAt: 'desc' },
    take: 30,
    include: {
      results: { orderBy: { clubName: 'asc' } },
    },
  });

  return NextResponse.json(runs);
}
