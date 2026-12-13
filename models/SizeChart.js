import mongoose from 'mongoose';

const SizeChartRowSchema = new mongoose.Schema(
  {
    size: { type: String, required: true, trim: true },
    measurements: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const SizeChartSchema = new mongoose.Schema(
  {
    name: { type: String, default: '', trim: true },
    category: { type: String, required: true, trim: true },
    unit: { type: String, enum: ['inches', 'cm'], default: 'inches' },
    columns: [{ type: String, trim: true }],
    rows: [SizeChartRowSchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

SizeChartSchema.index({ category: 1, createdAt: -1 });

if (process.env.NODE_ENV !== 'production' && mongoose.models.SizeChart) {
  delete mongoose.models.SizeChart;
}

export default mongoose.models.SizeChart || mongoose.model('SizeChart', SizeChartSchema);
