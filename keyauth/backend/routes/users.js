const express = require('express');
const router = express.Router();
const admin = require('firebase-admin');
const firestoreLib = require('../lib/firestore');
const requireAdmin = require('../middleware/requireAdmin');

// Support DataTables fetch
router.post('/fetch', async (req, res) => {
  try {
    const draw = parseInt(req.body.draw) || 1;
    const start = parseInt(req.body.start) || 0;
    const length = parseInt(req.body.length) || 10;

    const db = admin.firestore();
    const snapshot = await db.collection('users').limit(length).offset(start).get();
    const list = snapshot.docs.map(d => {
      const dt = d.data();
      return {
        checkbox: '',
        username: dt.displayName || dt.email || d.id,
        hwid: dt.lastHwid || 'N/A',
        ip: dt.lastIp || 'N/A',
        createdate: dt.createdAt && dt.createdAt.toDate ? dt.createdAt.toDate().toISOString() : (dt.createdAt || 'N/A'),
        lastlogin: dt.lastLogin && dt.lastLogin.toDate ? dt.lastLogin.toDate().toISOString() : (dt.lastLogin || 'Never'),
        banned: dt.banned ? 'Yes' : 'No',
        actions: ''
      };
    });
    const totalRecords = list.length;
    const data = list;

    res.json({
      draw: draw,
      recordsTotal: totalRecords,
      recordsFiltered: totalRecords,
      data: data
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create a user record in Firestore (admin-only)
router.post('/create', requireAdmin, async (req, res) => {
  try {
    const { uid, email, displayName, roles } = req.body;
    if (!uid) return res.status(400).json({ success: false, message: 'Missing uid' });
    const db = admin.firestore();
    const createdBy = req.user ? req.user.uid : (req.apiKey ? req.apiKey.id : 'system');
    
    const payload = {
      uid,
      email: email || null,
      displayName: displayName || null,
      roles: roles || [],
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      banned: false,
      createdBy: createdBy
    };
    await db.collection('users').doc(uid).set(payload, { merge: true });
    await firestoreLib.logEvent({ type: 'user.create', uid, by: createdBy });
    
    // Kullanıcı aktivitesini kaydet
    if (createdBy !== 'system') {
      await firestoreLib.logUserActivity(createdBy, 'user.create', {
        targetUid: uid,
        targetEmail: email,
        targetDisplayName: displayName
      });
    }
    
    res.json({ success: true, user: payload });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// HWID Ban endpoint
router.post('/ban-hwid', requireAdmin, async (req, res) => {
  try {
    const { hwid, reason } = req.body;
    if (!hwid) return res.status(400).json({ success: false, message: 'Missing HWID' });
    
    const bannedBy = req.user ? req.user.uid : (req.apiKey ? req.apiKey.id : 'system');
    const banData = {
      hwid: hwid,
      reason: reason || 'No reason provided',
      bannedBy: bannedBy,
      bannedAt: admin.firestore.FieldValue.serverTimestamp(),
      active: true
    };
    
    await firestoreLib.createHwidBan(banData);
    await firestoreLib.logEvent({ 
      type: 'hwid.ban', 
      hwid, 
      reason, 
      by: bannedBy 
    });
    
    // Kullanıcı aktivitesini kaydet
    if (bannedBy !== 'system') {
      await firestoreLib.logUserActivity(bannedBy, 'hwid.ban', {
        hwid: hwid,
        reason: reason
      });
    }
    
    res.json({ success: true, message: 'HWID banned successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// HWID Unban endpoint
router.post('/unban-hwid', requireAdmin, async (req, res) => {
  try {
    const { hwid } = req.body;
    if (!hwid) return res.status(400).json({ success: false, message: 'Missing HWID' });
    
    const unbannedBy = req.user ? req.user.uid : (req.apiKey ? req.apiKey.id : 'system');
    await firestoreLib.updateHwidBan(hwid, { 
      active: false,
      unbannedAt: admin.firestore.FieldValue.serverTimestamp(),
      unbannedBy: unbannedBy
    });
    
    await firestoreLib.logEvent({ 
      type: 'hwid.unban', 
      hwid, 
      by: unbannedBy 
    });
    
    // Kullanıcı aktivitesini kaydet
    if (unbannedBy !== 'system') {
      await firestoreLib.logUserActivity(unbannedBy, 'hwid.unban', {
        hwid: hwid
      });
    }
    
    res.json({ success: true, message: 'HWID unbanned successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Check if HWID is banned
router.post('/check-hwid', async (req, res) => {
  try {
    const { hwid } = req.body;
    if (!hwid) return res.status(400).json({ success: false, message: 'Missing HWID' });
    
    const banDoc = await firestoreLib.getHwidBan(hwid);
    
    if (banDoc && banDoc.active) {
      return res.json({ 
        success: false, 
        banned: true, 
        reason: banDoc.reason || 'No reason provided' 
      });
    }
    
    res.json({ success: true, banned: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get all banned HWIDs (admin)
router.get('/banned-hwids', requireAdmin, async (req, res) => {
  try {
    const db = admin.firestore();
    const snapshot = await db.collection('hwid_bans').where('active', '==', true).get();
    const bannedHwids = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.json({ success: true, bannedHwids });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;