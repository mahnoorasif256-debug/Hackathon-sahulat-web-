export async function listBookings(req, res, next) {
  try {
    const { status, category, area, search } = req.query;
    const filter = {};

    if (req.user.role === 'Customer') {
      filter.customer = req.user._id;
    } else if (req.user.role === 'Provider') {
      const profile = await ProviderProfile.findOne({ user: req.user._id });
      if (!profile) {
        return res.json({ bookings: [] });
      }
      filter.$or = [
        { provider: profile._id },
        {
          provider: null,
          status: 'Requested',
          category: profile.category,
        },
      ];
    }

    if (status && typeof status === 'string' && status !== 'All') {
      if (BOOKING_STATUSES.includes(status)) {
        filter.status = status;
      }
    }
    if (category && typeof category === 'string' && category !== 'All') {
      filter.category = category;
    }
    if (area && typeof area === 'string' && area !== 'All') {
      filter.area = area;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchCond = [
        { trackingNumber: { $regex: escaped, $options: 'i' } },
        { serviceTitle: { $regex: escaped, $options: 'i' } },
        { area: { $regex: escaped, $options: 'i' } },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const bookings = await Booking.find(filter)
      .populate('customer', 'name email phone area avatarInitials')
      .populate({
        path: 'provider',
        select: 'businessName category area verificationStatus ratingAvg ratingCount user',
        populate: { path: 'user', select: 'name phone avatarInitials' },
      })
      .populate('service', 'title category basePrice durationMinutes imageUrl')
      .sort({ createdAt: -1 })
      .lean();

    let queueHint = null;
    if (req.user.role === 'Provider' && bookings.length === 0) {
      const profile = await ProviderProfile.findOne({ user: req.user._id }).lean();
      if (profile) {
        const [otherOpenByCategory, assignedElsewhereInCategory] = await Promise.all([
          Booking.aggregate([
            {
              $match: {
                provider: null,
                status: 'Requested',
                category: { $ne: profile.category },
              },
            },
            { $group: { _id: '$category', count: { $sum: 1 } } },
          ]),
          Booking.countDocuments({
            category: profile.category,
            status: 'Requested',
            provider: { $nin: [null, profile._id] },
          }),
        ]);
        queueHint = {
          providerCategory: profile.category,
          providerBusinessName: profile.businessName,
          otherOpenByCategory: otherOpenByCategory.map((g) => ({
            category: g._id,
            count: g.count,
          })),
          assignedElsewhereInCategory,
        };
      }
    }

    return res.json({ bookings, queueHint });
  } catch (err) {
    next(err);
  }
}