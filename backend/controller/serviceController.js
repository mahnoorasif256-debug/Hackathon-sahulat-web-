import Service from '../model/Service.js';
import ProviderProfile from '../model/ProviderProfile.js';
import Review from '../model/Review.js';
import { SAHULAT_AREAS, SAHULAT_POLICIES } from '../config/seed.js';

export async function listServices(req, res, next) {
  try {
    const { category, area, search } = req.query;
    const filter = { isActive: true };

    if (category && typeof category === 'string' && category !== 'All') {
      filter.category = category;
    }
    if (area && typeof area === 'string' && area !== 'All') {
      filter.areas = area;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
      ];
    }

    const services = await Service.find(filter).sort({ createdAt: 1 }).lean();
    return res.json({ services, areas: SAHULAT_AREAS });
  } catch (err) {
    next(err);
  }
}

export async function listPublicProviders(req, res, next) {
  try {
    const { category, area } = req.query;
    const filter = { verificationStatus: 'Verified' };

    if (category && typeof category === 'string' && category !== 'All') {
      filter.category = category;
    }
    if (area && typeof area === 'string' && area !== 'All') {
      filter.area = area;
    }

    const providers = await ProviderProfile.find(filter)
      .populate('user', 'name city area avatarInitials')
      .sort({ ratingAvg: -1, completedJobsCount: -1 })
      .lean();

    const providerIds = providers.map((p) => p._id);
    const reviews = await Review.find({ provider: { $in: providerIds } })
      .populate('customer', 'name avatarInitials')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.json({ providers, reviews });
  } catch (err) {
    next(err);
  }
}

export async function getPolicies(_req, res) {
  return res.json({ policies: SAHULAT_POLICIES, areas: SAHULAT_AREAS });
}

export async function serveSampleDoc(req, res) {
  const safeName = String(req.params.filename || 'Sahulat_Document.pdf').replace(
    /[^a-zA-Z0-9_.-]/g,
    '_'
  );
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${safeName}</title>
<style>body{font-family:system-ui,sans-serif;max-width:680px;margin:40px auto;padding:32px;border:1px solid #e2e8f0;border-radius:12px;color:#0f172a;background:#f8fafc}
.card{background:#fff;padding:28px;border-radius:10px;border:1px solid #e2e8f0}
.badge{display:inline-block;padding:4px 10px;background:#ecfdf5;color:#047857;font-weight:600;border-radius:6px;font-size:12px}
</style></head>
<body><div class="card">
<span class="badge">Sahulat Verification Record</span>
<h1 style="margin:14px 0 6px;font-size:20px">${safeName}</h1>
<p style="color:#475569;font-size:14px;line-height:1.6">
This sample KYC &amp; trade credential record belongs to the seeded Sahulat Data Pack for verification queue review.
New providers uploading real PDF, PNG, or JPG documents via Multer store their files on Cloudinary or the confined server upload directory.
</p>
<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0">
<p style="font-size:12px;color:#64748b">Document Reference: ${safeName} &middot; Sahulat Trust &amp; Safety</p>
</div></body></html>`);
}
