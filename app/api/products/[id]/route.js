import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { dbConnect } from '@/lib/mongodb';
import Product from '@/models/Product';
import Category from '@/models/Category';
import { requireAdmin } from '@/lib/apiAuth';
import { getProductPageData, getFilter } from '@/lib/products';
import { computeBasePrice } from '@/lib/pricing';
import { sanitizeFreeShipping } from '@/lib/freeShipping';
import {
  normalizeSizeChart,
  sanitizeSizeChartPayload,
  validateSizeChartMeasurements,
} from '@/lib/sizeChart';

// Admin read (?admin=1): always fresh, includes inactive products, and the
// category stays a plain id so the edit form can post it back safely.
const adminGet = requireAdmin(async (req, { params }) => {
  const { id } = await params;
  await dbConnect();
  const product = await Product.findOne(getFilter(id)).lean();
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

  const categoryDoc = product.category
    ? await Category.findById(product.category).select('name slug').lean()
    : null;
  product.sizeChart = normalizeSizeChart(
    product.sizeChart,
    categoryDoc,
    product.sizeChartTable
  );

  return NextResponse.json(
    { product: JSON.parse(JSON.stringify(product)) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
});

export async function GET(req, ctx) {
  if (new URL(req.url).searchParams.get('admin') === '1') return adminGet(req, ctx);

  const { id } = await ctx.params; // works on Next 14 and 15

  // Same cached function the product page uses (includes the category
  // sizeChart fallback, isActive / isApproved filters, parallel queries).
  const data = await getProductPageData(id);
  if (!data) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  });
}

export const PUT = requireAdmin(async (req, { params }) => {
  const { id } = await params;
  await dbConnect();
  const body = await req.json();

  const current = await Product.findOne(getFilter(id)).select('_id category sku').lean();
  if (!current) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

  // SKU is auto-managed and permanently locked after creation.
  delete body.sku;

  // Weight is entered manually in grams; never allow negatives (updates skip schema validators)
  if ('weight' in body) body.weight = Math.max(0, Number(body.weight) || 0);

  // Clean freeShipping / freeShippingStates (updates skip schema validators)
  sanitizeFreeShipping(body);

  if ('sizeChart' in body) {
    const scCheck = validateSizeChartMeasurements(body.sizeChart);
    if (!scCheck.valid) {
      return NextResponse.json({ error: scCheck.error }, { status: 400 });
    }
    const catId = body.category || current.category;
    const categoryDoc = catId
      ? await Category.findById(catId).select('name slug').lean()
      : null;
    body.sizeChart = sanitizeSizeChartPayload(body.sizeChart, categoryDoc);
  }

  // Enforce max 3 images per variant
  if (Array.isArray(body.variants)) {
    for (const v of body.variants) {
      if (Array.isArray(v.images) && v.images.length > 3) {
        return NextResponse.json({ error: 'Maximum 3 images allowed per variant' }, { status: 400 });
      }
    }
  }
  // Enforce max 1 video (as string URL)
  if (body.video && typeof body.video !== 'string') {
    return NextResponse.json({ error: 'Only one video is allowed per product' }, { status: 400 });
  }

  if (body.variants?.length) {
    body.basePrice = computeBasePrice(body.variants);
  }

  // Persists whatever is on body (sizeChart / isReadyToShip / sleeveOptions /
  // zipOptions / pantOptions / shawlOptions / freeShipping / freeShippingStates)
  // as long as the schema defines them.
  const product = await Product.findOneAndUpdate(getFilter(id), body, { new: true });
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

  revalidateTag('products'); // storefront shows the edit immediately
  return NextResponse.json({ product });
});

export const DELETE = requireAdmin(async (req, { params }) => {
  const { id } = await params;
  await dbConnect();
  await Product.findOneAndDelete(getFilter(id));

  revalidateTag('products');
  return NextResponse.json({ success: true });
});