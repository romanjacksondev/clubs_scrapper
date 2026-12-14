import { NextResponse } from 'next/server';

/**
 * Lightweight health check for Docker / Caddy.
 * Intentionally does NOT query Neon so periodic probes do not prevent DB auto-suspend.
 */
export async function GET() {
  return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() });
}
