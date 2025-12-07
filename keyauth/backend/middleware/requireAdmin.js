const firestoreLib = require('../lib/firestore');

async function requireAdmin(req, res, next) {
  // Allow admin access via API key
  if (req.apiKey && req.apiKey.admin) return next();

  // If we don't have an authenticated Firebase user, reject
  if (!req.user) return res.status(403).json({ success: false, message: 'Admin-only: missing token' });

  try {
    // If the Firebase token has admin custom claim, allow
    if (req.user && req.user.admin) return next();

    // Also check Firestore users collection for role
    const u = await firestoreLib.getUser(req.user.uid);
    if (u && (u.roles || []).includes('admin')) return next();

    return res.status(403).json({ success: false, message: 'Admin-only access' });
  } catch (err) {
    console.error('requireAdmin.error', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
}

module.exports = requireAdmin;
