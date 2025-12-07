const express = require('express');
const router = express.Router();
const admin = require('firebase-admin');
const requireAdmin = require('../middleware/requireAdmin');

// Returns simple summary statistics for admin dashboards
router.get('/summary', requireAdmin, async (req, res) => {
  try {
    const db = admin.firestore();
    const usersSnap = await db.collection('users').get();
    const licensesSnap = await db.collection('licenses').get();
    const logsSnap = await db.collection('logs').get();
    const totalUsers = usersSnap.size;
    const totalLicenses = licensesSnap.size;
    let activeLicenses = 0;
    licensesSnap.forEach(doc => { const d = doc.data(); if (!d.revoked && (!d.expiresAt || (d.expiresAt.toDate ? d.expiresAt.toDate() : new Date(d.expiresAt)) > new Date())) activeLicenses++; });
    res.json({ success: true, users: totalUsers, licenses: totalLicenses, activeLicenses, logCount: logsSnap.size });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
