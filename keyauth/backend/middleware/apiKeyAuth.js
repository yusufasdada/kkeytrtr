const firestoreLib = require('../lib/firestore');

async function apiKeyAuth(req, res, next) {
  const header = req.headers['x-api-key'] || req.headers['x-api-token'] || '';
  if (!header) return next();
  try {
    const db = firestoreLib.getFirestore();
    if (!db) return next();
    const snapshot = await db.collection('apiKeys').where('key', '==', header).limit(1).get();
    if (snapshot.empty) return res.status(401).json({ success: false, message: 'Invalid API key' });
    const doc = snapshot.docs[0];
    req.apiKey = { id: doc.id, ...doc.data() };
    next();
  } catch (err) {
    console.error('apiKeyAuth.error', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
}

module.exports = apiKeyAuth;
