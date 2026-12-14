const crypto = require('crypto');
const User = require('../models/User');

const SECRET = () => process.env.JWT_SECRET || 'smartadmit_secret';

// Token format: base64(JSON payload) + "." + HMAC-SHA256 signature
const verifyToken = (token) => {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET()).update(payload).digest('hex');
  if (sig.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try { return JSON.parse(Buffer.from(payload, 'base64').toString('utf8')); }
  catch { return null; }
};

// 1) Authentication: who is calling?
const requireAuth = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const decoded = verifyToken(header.startsWith('Bearer ') ? header.slice(7) : null);
  if (!decoded) return res.status(401).json({ success: false, message: 'Login required.' });

  const user = await User.findById(decoded.id).select('-passwordHash');
  if (!user) return res.status(401).json({ success: false, message: 'User not found.' });

  req.user = user;              // available to every later handler
  next();
};

// 2) Authorisation: is this role allowed?
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }
  next();
};

module.exports = { verifyToken, requireAuth, requireRole };
