import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../model/User.js';
import ProviderProfile from '../model/ProviderProfile.js';
import SystemConfig from '../model/SystemConfig.js';
import {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
} from '../middleware/auth.js';

function makeInitials(name) {
  const parts = String(name || 'SH')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function timingSafeCompareText(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function getAdminBootstrapStatus(_req, res, next) {
  try {
    const envCodeConfigured = Boolean(
      process.env.ADMIN_INVITE_CODE && process.env.ADMIN_INVITE_CODE.trim()
    );
    const config = await SystemConfig.findOne({ key: 'admin_setup' }).lean();
    const existingAdminCount = await User.countDocuments({ role: 'Admin' });

    const requiresFirstRunClaim =
      !envCodeConfigured && (!config || !config.adminClaimed) && existingAdminCount === 0;

    return res.json({
      requiresFirstRunClaim,
      envCodeConfigured,
      adminExists: existingAdminCount > 0,
    });
  } catch (err) {
    next(err);
  }
}

export async function register(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      role = 'Customer',
      phone,
      city,
      area,
      adminInviteCode,
      businessName,
      category,
    } = req.body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Full name is required (minimum 2 characters).' });
    }
    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const allowedRoles = ['Customer', 'Provider', 'Admin'];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ error: 'Invalid account role selected.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // Enforce Admin Invite Code verification on backend
    if (role === 'Admin') {
      const envCode = process.env.ADMIN_INVITE_CODE && process.env.ADMIN_INVITE_CODE.trim();
      const config = await SystemConfig.findOne({ key: 'admin_setup' });
      const existingAdminCount = await User.countDocuments({ role: 'Admin' });

      if (envCode) {
        if (!adminInviteCode || !timingSafeCompareText(adminInviteCode.trim(), envCode)) {
          return res.status(403).json({
            error: 'Invalid Admin invite passcode. Admin registration requires a valid server passcode.',
          });
        }
      } else if (config && config.adminClaimed && config.adminInviteCodeHash) {
        if (
          !adminInviteCode ||
          !(await bcrypt.compare(String(adminInviteCode).trim(), config.adminInviteCodeHash))
        ) {
          return res.status(403).json({
            error: 'Invalid Admin invite passcode.',
          });
        }
      } else if (existingAdminCount > 0) {
        return res.status(403).json({
          error: 'Admin registration is locked. Configure ADMIN_INVITE_CODE on the server.',
        });
      } else {
        // First-run Admin bootstrap: first Admin sets an invite passcode (min 6 chars) stored hashed
        if (!adminInviteCode || String(adminInviteCode).trim().length < 6) {
          return res.status(400).json({
            error:
              'Initial Admin setup requires setting a 6+ character Admin Invite Passcode.',
          });
        }
        const inviteHash = await bcrypt.hash(String(adminInviteCode).trim(), 12);
        await SystemConfig.findOneAndUpdate(
          { key: 'admin_setup' },
          {
            key: 'admin_setup',
            adminInviteCodeHash: inviteHash,
            adminClaimed: true,
          },
          { upsert: true, new: true }
        );
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      phone: phone ? String(phone).trim() : '+92 300 0000000',
      city: city ? String(city).trim() : 'Lahore',
      area: area ? String(area).trim() : 'DHA Phase 5, Lahore',
      walletBalance: role === 'Customer' ? 15000 : 0,
      avatarInitials: makeInitials(name),
    });

    let providerProfile = null;
    if (role === 'Provider') {
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      providerProfile = await ProviderProfile.create({
        user: user._id,
        businessName:
          businessName && String(businessName).trim()
            ? String(businessName).trim()
            : `${user.name} Services`,
        category: category || 'Home Maintenance',
        city: user.city,
        area: user.area,
        bio: 'Sahulat partner ready to deliver trusted local service.',
        verificationStatus: 'Pending',
        availabilitySlots: [
          { date: tomorrow, slot: '09:00 - 11:00', isBooked: false },
          { date: tomorrow, slot: '12:00 - 14:00', isBooked: false },
        ],
      });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token, req);

    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
      providerProfile,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    let providerProfile = null;
    if (user.role === 'Provider') {
      providerProfile = await ProviderProfile.findOne({ user: user._id });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token, req);

    return res.json({
      token,
      user: user.toSafeJSON(),
      providerProfile,
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    let providerProfile = null;
    if (req.user.role === 'Provider') {
      providerProfile = await ProviderProfile.findOne({ user: req.user._id });
    }
    return res.json({
      token: req.authToken,
      user: req.user.toSafeJSON(),
      providerProfile,
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res) {
  clearAuthCookie(res, req);
  return res.json({ message: 'Signed out successfully.' });
}

export async function topupWallet(req, res, next) {
  try {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount < 500 || amount > 50000) {
      return res.status(400).json({
        error: 'Top-up amount must be between PKR 500 and PKR 50,000.',
      });
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { walletBalance: Math.round(amount) } },
      { new: true }
    );

    return res.json({
      user: updated.toSafeJSON(),
      message: `Added PKR ${Math.round(amount).toLocaleString()} to Sahulat Wallet.`,
    });
  } catch (err) {
    next(err);
  }
}
