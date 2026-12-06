import ProviderProfile from '../model/ProviderProfile.js';
import User from '../model/User.js';
import { uploadDocumentFile } from '../config/cloudinary.js';
import { sendRealtimeNotification } from '../utils/notify.js';

export async function getMyProfile(req, res, next) {
  try {
    let profile = await ProviderProfile.findOne({ user: req.user._id }).populate(
      'user',
      'name email phone city area avatarInitials'
    );

    if (!profile) {
      profile = await ProviderProfile.create({
        user: req.user._id,
        businessName: `${req.user.name} Services`,
        category: 'Home Maintenance',
        city: req.user.city,
        area: req.user.area,
      });
      profile = await ProviderProfile.findById(profile._id).populate(
        'user',
        'name email phone city area avatarInitials'
      );
    }

    return res.json({ profile });
  } catch (err) {
    next(err);
  }
}

export async function submitApplication(req, res, next) {
  try {
    const {
      businessName,
      category,
      city,
      area,
      bio,
      experienceYears,
      hourlyRate,
    } = req.body || {};

    let profile = await ProviderProfile.findOne({ user: req.user._id });
    if (!profile) {
      profile = new ProviderProfile({
        user: req.user._id,
        businessName: businessName || `${req.user.name} Services`,
        category: category || 'Home Maintenance',
      });
    }

    if (businessName && typeof businessName === 'string') {
      profile.businessName = businessName.trim();
    }
    if (category && typeof category === 'string') {
      profile.category = category;
    }
    if (city && typeof city === 'string') {
      profile.city = city.trim();
    }
    if (area && typeof area === 'string') {
      profile.area = area.trim();
    }
    if (bio && typeof bio === 'string') {
      profile.bio = bio.trim().slice(0, 600);
    }
    if (experienceYears !== undefined && Number.isFinite(Number(experienceYears))) {
      profile.experienceYears = Math.max(0, Number(experienceYears));
    }
    if (hourlyRate !== undefined && Number.isFinite(Number(hourlyRate))) {
      profile.hourlyRate = Math.max(200, Number(hourlyRate));
    }

    // Process uploaded verification documents via Multer -> Cloudinary/local
    const files = Array.isArray(req.files) ? req.files : [];
    for (const file of files) {
      const uploaded = await uploadDocumentFile(file);
      profile.documents.push(uploaded);
    }

    // If re-submitting after rejection or uploading new verification docs, mark Pending
    if (files.length > 0 || profile.verificationStatus === 'Rejected') {
      profile.verificationStatus = 'Pending';
    }

    await profile.save();

    // Notify Admins of updated provider verification packet
    const admins = await User.find({ role: 'Admin' }).select('_id').lean();
    await Promise.all(
      admins.map((admin) =>
        sendRealtimeNotification({
          recipientId: admin._id,
          title: 'Provider Verification Submitted',
          message: `${profile.businessName} (${profile.category}) submitted documents for review.`,
          type: 'provider_verified',
        })
      )
    );

    const populated = await ProviderProfile.findById(profile._id).populate(
      'user',
      'name email phone city area avatarInitials'
    );

    return res.json({
      profile: populated,
      message: 'Provider application and documents submitted for Admin verification.',
    });
  } catch (err) {
    next(err);
  }
}

export async function addAvailabilitySlot(req, res, next) {
  try {
    const { date, slot } = req.body || {};
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      return res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
    }
    if (!slot || typeof slot !== 'string' || slot.trim().length < 5) {
      return res.status(400).json({ error: 'Valid time window is required.' });
    }

    const profile = await ProviderProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(404).json({ error: 'Provider profile not found.' });
    }

    const duplicate = profile.availabilitySlots.some(
      (s) => s.date === String(date) && s.slot === slot.trim()
    );
    if (duplicate) {
      return res.status(409).json({
        error: 'Slot conflict: this date and time window already exists on your calendar.',
      });
    }

    profile.availabilitySlots.push({
      date: String(date),
      slot: slot.trim(),
      isBooked: false,
    });
    await profile.save();

    return res.json({ profile, message: 'Availability slot added.' });
  } catch (err) {
    next(err);
  }
}

export async function removeAvailabilitySlot(req, res, next) {
  try {
    const { slotId } = req.params;
    const profile = await ProviderProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(404).json({ error: 'Provider profile not found.' });
    }

    const target = profile.availabilitySlots.id(slotId);
    if (!target) {
      return res.status(404).json({ error: 'Availability slot not found.' });
    }
    if (target.isBooked) {
      return res.status(409).json({
        error: 'Cannot remove a slot that is currently reserved by an active booking.',
      });
    }

    target.deleteOne();
    await profile.save();

    return res.json({ profile, message: 'Availability slot removed.' });
  } catch (err) {
    next(err);
  }
}

export async function reviewApplication(req, res, next) {
  try {
    const { providerId } = req.params;
    const { status, adminNotes = '' } = req.body || {};

    if (!['Verified', 'Rejected', 'Pending'].includes(status)) {
      return res.status(400).json({ error: 'Status must be Verified, Rejected, or Pending.' });
    }

    const profile = await ProviderProfile.findById(providerId).populate('user', 'name email');
    if (!profile) {
      return res.status(404).json({ error: 'Provider application not found.' });
    }

    profile.verificationStatus = status;
    profile.adminNotes = String(adminNotes || '').trim();
    profile.verifiedAt = status === 'Verified' ? new Date() : null;
    await profile.save();

    await sendRealtimeNotification({
      recipientId: profile.user._id,
      title:
        status === 'Verified'
          ? 'Sahulat Verified Badge Approved'
          : `Provider Verification ${status}`,
      message:
        status === 'Verified'
          ? `Congratulations! ${profile.businessName} is now Verified and visible to customers.`
          : `Your verification status was updated to ${status}. ${profile.adminNotes}`,
      type: 'provider_verified',
    });

    const updated = await ProviderProfile.findById(profile._id).populate(
      'user',
      'name email phone city area avatarInitials'
    );

    return res.json({
      profile: updated,
      message: `Provider marked as ${status}.`,
    });
  } catch (err) {
    next(err);
  }
}
