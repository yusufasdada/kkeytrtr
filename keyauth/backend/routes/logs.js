const express = require('express');
const router = express.Router();
const admin = require('firebase-admin');
const firestoreLib = require('../lib/firestore');
const requireAdmin = require('../middleware/requireAdmin');

// Record a log entry (public)
router.post('/record', async (req, res) => {
  try {
    const { type, key, uid, hwid, ip, meta } = req.body;
    const entry = {
      type: type || 'event',
      key: key || null,
      uid: uid || null,
      hwid: hwid || null,
      ip: ip || req.ip,
      meta: meta || {}
    };
    const doc = await firestoreLib.logEvent(entry);
    res.json({ success: true, id: doc.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Fetch logs (admin)
router.post('/fetch', requireAdmin, async (req, res) => {
  try {
    const draw = parseInt(req.body.draw) || 1;
    const start = parseInt(req.body.start) || 0;
    const length = parseInt(req.body.length) || 10;
    const db = admin.firestore();
    const snapshot = await db.collection('logs').orderBy('createdAt', 'desc').limit(length).offset(start).get();
    const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    const total = list.length;
    res.json({ draw, recordsTotal: total, recordsFiltered: total, data: list });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
