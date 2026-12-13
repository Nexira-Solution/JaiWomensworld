export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { dbConnect } from '@/lib/mongodb';
import Product from '@/models/Product';
import Category from '@/models/Category';
import { requireAdmin } from '@/lib/apiAuth';
import { getFilter } from '@/lib/products';
import {
  normalizeSizeChart,
  sanitizeSizeChartPayload,
  validateSizeChartMeasurements,
} from '@/lib/sizeChart';

// GET /api/products/[id]/size-chart
export async function GET(req, { params }) {
  try {
    await dbConnect();
    const { id } = await params;
    const product = await Product.findOne(getFilter(id))
      .select('name category sizeChart sizeChartTable')
      .populate('category', 'name slug')
      .lean();

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const sizeChart = normalizeSizeChart(
      product.sizeChart,
      product.category,
      product.sizeChartTable
    );
    return NextResponse.json({ sizeChart });
  } catch (err) {
    console.error('GET /api/products/[id]/size-chart error:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch product size chart' }, { status: 500 });
  }
}

// PUT /api/products/[id]/size-chart — Assigns or updates product-specific size chart snapshot independently
export const PUT = requireAdmin(async (req, { params }) => {
  try {
    await dbConnect();
    const { id } = await params;
    const body = await req.json();

    const product = await Product.findOne(getFilter(id)).select('_id category').lean();
    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const categoryDoc = product.category
      ? await Category.findById(product.category).select('name slug').lean()
      : null;

    const rawSc = body.sizeChart ?? body;
    const scCheck = validateSizeChartMeasurements(rawSc);
    if (!scCheck.valid) {
      return NextResponse.json({ error: scCheck.error }, { status: 400 });
    }

    const cleanSizeChart = sanitizeSizeChartPayload(rawSc, categoryDoc);

    const updated = await Product.findByIdAndUpdate(
      product._id,
      { sizeChart: cleanSizeChart },
      { new: true }
    ).select('_id sizeChart');

    revalidateTag('products');
    return NextResponse.json({ sizeChart: updated.sizeChart });
  } catch (err) {
    console.error('PUT /api/products/[id]/size-chart error:', err);
    return NextResponse.json({ error: err.message || 'Failed to update product size chart' }, { status: 500 });
  }
});
