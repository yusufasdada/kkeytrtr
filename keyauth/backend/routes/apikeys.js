const express = require('express');
const router = express.Router();
const admin = require('firebase-admin');
const firestoreLib = require('../lib/firestore');
const requireAdmin = require('../middleware/requireAdmin');

function generateApiKey() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let s = '';
  for (let i = 0; i < 40; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// Create an API key (admin)
router.post('/create', requireAdmin, async (req, res) => {
  try {
    const { name = 'unnamed', admin: isAdmin = false } = req.body;
    const key = generateApiKey();
    const db = admin.firestore();
    const payload = { key, name, admin: !!isAdmin, createdAt: admin.firestore.FieldValue.serverTimestamp() };
    const ref = await db.collection('apiKeys').add(payload);
    const doc = await ref.get();
    await firestoreLib.logEvent({ type: 'apikey.create', id: doc.id, by: req.user ? req.user.uid : (req.apiKey ? req.apiKey.id : 'system') });
    res.json({ success: true, id: doc.id, key: payload.key, name: payload.name, admin: payload.admin });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Revoke API key (admin)
router.post('/revoke', requireAdmin, async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ success: false, message: 'Missing id' });
    const db = admin.firestore();
    await db.collection('apiKeys').doc(id).delete();
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Fetch keys (admin)
router.post('/fetch', requireAdmin, async (req, res) => {
  try {
    const draw = parseInt(req.body.draw) || 1;
    const start = parseInt(req.body.start) || 0;
    const length = parseInt(req.body.length) || 10;
    const db = admin.firestore();
    const snapshot = await db.collection('apiKeys').limit(length).offset(start).get();
    const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    const total = list.length;
    res.json({ draw, recordsTotal: total, recordsFiltered: total, data: list });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
