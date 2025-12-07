const express = require('express');
const router = express.Router();
const admin = require('firebase-admin');
const firestoreLib = require('../lib/firestore');
const requireAdmin = require('../middleware/requireAdmin');

function generateKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const groups = [];
  for (let i = 0; i < 5; i++) {
    let part = '';
    for (let j = 0; j < 5; j++) part += chars.charAt(Math.floor(Math.random() * chars.length));
    groups.push(part);
  }
  return groups.join('-');
}

// Create a license (admin / API key allowed)
router.post('/create', requireAdmin, async (req, res) => {
  try {
    const { code, expiresAt, note, allowHwidBinding = true, maxHwids = 1 } = req.body;
    const licenseCode = code || generateKey();
    const createdBy = (req.user && req.user.uid) || (req.apiKey && req.apiKey.id) || 'system';
    
    const license = {
      code: licenseCode,
      note: note || '',
      allowHwidBinding: !!allowHwidBinding,
      maxHwids: parseInt(maxHwids) || 1,
      hwids: [],
      revoked: false,
      createdBy: createdBy,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      expiresAt: expiresAt ? new Date(expiresAt) : null
    };
    await firestoreLib.createLicense(license);
    await firestoreLib.logEvent({ type: 'license.create', key: licenseCode, by: createdBy });
    
    // Kullanıcı aktivitesini kaydet
    if (createdBy !== 'system') {
      await firestoreLib.logUserActivity(createdBy, 'license.create', {
        licenseCode: licenseCode,
        note: license.note,
        expiresAt: license.expiresAt
      });
    }
    
    res.json({ success: true, license });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Verify a license and optionally bind HWID
router.post('/verify', async (req, res) => {
  try {
    const { key, hwid } = req.body;
    if (!key) return res.status(400).json({ success: false, message: 'Missing key' });
    
    // HWID ban kontrolü - ÖNCE BAN KONTROLÜ YAP
    if (hwid) {
      const banDoc = await firestoreLib.getHwidBan(hwid);
      if (banDoc && banDoc.active) {
        await firestoreLib.logEvent({ 
          type: 'verify.denied.hwid_banned', 
          key, 
          hwid, 
          ip: req.ip,
          reason: banDoc.reason || 'No reason provided',
          by: req.user ? req.user.uid : (req.apiKey ? req.apiKey.id : 'anon') 
        });
        return res.json({ 
          success: false, 
          message: 'HWID is banned', 
          reason: banDoc.reason || 'No reason provided' 
        });
      }
    }
    
    const license = await firestoreLib.getLicense(key);
    if (!license) return res.json({ success: false, message: 'Invalid key' });
    if (license.revoked) return res.json({ success: false, message: 'Revoked' });
    
    function isExpired(ts) {
      if (!ts) return false;
      let d = ts;
      if (ts.toDate) d = ts.toDate();
      d = new Date(d);
      return d.getTime() < Date.now();
    }
    if (isExpired(license.expiresAt)) return res.json({ success: false, message: 'Expired' });

    // HWID enforcement
    if (license.allowHwidBinding) {
      const hwids = license.hwids || [];
      if (!hwid) {
        // No HWID provided; allow login if not a HWID-only license
      } else {
        if (!hwids.includes(hwid)) {
          if (hwids.length < (license.maxHwids || 1)) {
            // Bind this hwid
            hwids.push(hwid);
            await firestoreLib.updateLicense(key, { hwids });
          } else {
            return res.json({ success: false, message: 'HWID limit reached' });
          }
        }
      }
    } else {
      // Strict: require that hwid is provided and matches
      if (!hwid || !(license.hwids || []).includes(hwid)) {
        return res.json({ success: false, message: 'HWID mismatch' });
      }
    }

    // Optionally update last used info
    await firestoreLib.updateLicense(key, { lastUsedAt: admin.firestore.FieldValue.serverTimestamp() });
    await firestoreLib.logEvent({ type: 'verify', key, hwid, ip: req.ip, by: req.user ? req.user.uid : (req.apiKey ? req.apiKey.id : 'anon') });
    res.json({ success: true, message: 'OK', license });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Revoke license (admin)
router.post('/revoke', requireAdmin, async (req, res) => {
  try {
    const { key } = req.body;
    if (!key) return res.status(400).json({ success: false, message: 'Missing key' });
    const license = await firestoreLib.getLicense(key);
    if (!license) return res.status(404).json({ success: false, message: 'Not found' });
    
    const revokedBy = (req.user && req.user.uid) || (req.apiKey && req.apiKey.id) || 'system';
    await firestoreLib.updateLicense(key, { revoked: true, revokedAt: admin.firestore.FieldValue.serverTimestamp() });
    await firestoreLib.logEvent({ type: 'license.revoke', key, by: revokedBy });
    
    // Kullanıcı aktivitesini kaydet
    if (revokedBy !== 'system') {
      await firestoreLib.logUserActivity(revokedBy, 'license.revoke', {
        licenseCode: key
      });
    }
    
    res.json({ success: true, message: 'Revoked' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get a license info
router.get('/:code', async (req, res) => {
  try {
    const code = req.params.code;
    const license = await firestoreLib.getLicense(code);
    if (!license) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, license });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Legacy DataTables fetch
router.post('/fetch', async (req, res) => {
  try {
    const draw = parseInt(req.body.draw) || 1;
    const start = parseInt(req.body.start) || 0;
    const length = parseInt(req.body.length) || 10;
    const db = admin.firestore();
    const snapshot = await db.collection('licenses').limit(length).offset(start).get();
    const list = snapshot.docs.map(d => ({
      checkbox: '',
      key: d.id,
      gendate: (d.data().createdAt && d.data().createdAt.toDate) ? d.data().createdAt.toDate().toISOString() : (d.data().createdAt || ''),
      genby: d.data().createdBy || 'n/a',
      expires: d.data().expiresAt && d.data().expiresAt.toDate ? d.data().expiresAt.toDate().toISOString() : (d.data().expiresAt || 'Never'),
      note: d.data().note || '',
      usedon: d.data().lastUsedAt && d.data().lastUsedAt.toDate ? d.data().lastUsedAt.toDate().toISOString() : (d.data().lastUsedAt || 'N/A'),
      usedby: d.data().usedBy || 'N/A',
      status: d.data().revoked ? 'Revoked' : 'Active',
      actions: ''
    }));

    const total = list.length;
    const data = list;

    res.json({ draw: draw, recordsTotal: total, recordsFiltered: total, data: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;