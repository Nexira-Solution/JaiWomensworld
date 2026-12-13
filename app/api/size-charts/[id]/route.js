export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/mongodb';
import SizeChart from '@/models/SizeChart';
import { requireAdmin } from '@/lib/apiAuth';
import { sanitizeMasterSizeChart, validateSizeChartMeasurements } from '@/lib/sizeChart';

// GET /api/size-charts/[id]
export const GET = requireAdmin(async (req, { params }) => {
  try {
    await dbConnect();
    const { id } = await params;
    const sizeChart = await SizeChart.findById(id).lean();
    if (!sizeChart) {
      return NextResponse.json({ error: 'Size chart not found' }, { status: 404 });
    }
    return NextResponse.json({ sizeChart });
  } catch (err) {
    console.error('GET /api/size-charts/[id] error:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch size chart' }, { status: 500 });
  }
});

// PUT /api/size-charts/[id] — updates ONLY the master template; existing product snapshots stay independent
export const PUT = requireAdmin(async (req, { params }) => {
  try {
    await dbConnect();
    const { id } = await params;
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
        { error: 'Enter measurements for at least one size row before updating' },
        { status: 400 }
      );
    }

    const sizeChart = await SizeChart.findByIdAndUpdate(id, cleaned, { new: true });
    if (!sizeChart) {
      return NextResponse.json({ error: 'Size chart not found' }, { status: 404 });
    }
    return NextResponse.json({ sizeChart });
  } catch (err) {
    console.error('PUT /api/size-charts/[id] error:', err);
    return NextResponse.json({ error: err.message || 'Failed to update size chart' }, { status: 500 });
  }
});

// DELETE /api/size-charts/[id]
export const DELETE = requireAdmin(async (req, { params }) => {
  try {
    await dbConnect();
    const { id } = await params;
    const deleted = await SizeChart.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Size chart not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/size-charts/[id] error:', err);
    return NextResponse.json({ error: err.message || 'Failed to delete size chart' }, { status: 500 });
  }
});
