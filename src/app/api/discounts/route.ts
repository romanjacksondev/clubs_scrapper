import { NextRequest, NextResponse } from 'next/server';
import { getDiscountedProducts } from '../../../lib/deals';

export async function GET(request: NextRequest) {
  try {
    const param = request.nextUrl.searchParams.get('minDiscount');
    const minDiscount = Number.parseInt(param ?? '', 10);
    const adultMaleShirtsOnly = request.nextUrl.searchParams.get('adultMaleShirts') === 'true';

    const result = await getDiscountedProducts(
      Number.isNaN(minDiscount) ? 30 : minDiscount,
      adultMaleShirtsOnly,
    );

    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    });
  } catch (error) {
    console.error('Discounts API failed', error);
    return NextResponse.json([], {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    });
  }
}
