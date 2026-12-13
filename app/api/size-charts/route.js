export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import SizeChart from '@/models/SizeChart';
import { requireAdmin } from '@/lib/apiAuth';
import {
  sanitizeMasterSizeChart,
  inferDressCategory,
  validateSizeChartMeasurements,
} from '@/lib/sizeChart';

// GET /api/size-charts?category=...
export const GET = requireAdmin(async (req) => {
  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);
    const categoryParam = String(searchParams.get('category') || '').trim();

    const all = await SizeChart.find({ isActive: true }).sort({ createdAt: -1 }).lean();

    if (!categoryParam || categoryParam.toLowerCase() === 'all') {
      return NextResponse.json({ sizeCharts: all });
    }

    const lower = categoryParam.toLowerCase();
    const inferred = inferDressCategory(categoryParam).toLowerCase();

    const filtered = all.filter((sc) => {
      const scCat = String(sc.category || '').trim().toLowerCase();
      if (scCat === lower) return true;
      if (inferred !== 'other categories' && scCat === inferred) return true;
      if (inferred !== 'other categories' && inferDressCategory(scCat).toLowerCase() === inferred) {
        return true;
      }
      return false;
    });

    return NextResponse.json({ sizeCharts: filtered, allCount: all.length });
  } catch (err) {
    console.error('GET /api/size-charts error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load size charts' }, { status: 500 });
  }
});

// POST /api/size-charts
export const POST = requireAdmin(async (req) => {
  try {
    await dbConnect();
    const body = await req.json();

    const validation = validateSizeChartMeasurements(body);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const cleaned = sanitizeMasterSizeChart(body);

    if (!cleaned.category) {
      return NextResponse.json({ error: 'Dress category is required' }, { status: 400 });
    }
    if (cleaned.rows.length === 0) {
      return NextResponse.json(
        { error: 'Enter measurements for at least one size row before saving' },
        { status: 400 }
      );
    }

    const sizeChart = await SizeChart.create(cleaned);
    return NextResponse.json({ sizeChart }, { status: 201 });
  } catch (err) {
    console.error('POST /api/size-charts error:', err);
    return NextResponse.json({ error: err.message || 'Failed to create size chart' }, { status: 500 });
  }
});
