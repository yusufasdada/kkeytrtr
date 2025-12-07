const admin = require('firebase-admin');

function getFirestore() {
  if (!admin.apps.length) {
    console.warn('Firebase Admin not initialized; Firestore unavailable');
    return null;
  }
  return admin.firestore();
}

async function getUser(uid) {
  const db = getFirestore();
  if (!db) return null;
  const doc = await db.collection('users').doc(uid).get();
  return doc.exists ? { id: doc.id, ...doc.data() } : null;
}

async function createLicense(license) {
  const db = getFirestore();
  if (!db) throw new Error('Firestore not initialized');

  const ref = db.collection('licenses').doc(license.code);
  await ref.set(license);
  return license;
}

async function getLicense(code) {
  const db = getFirestore();
  if (!db) return null;
  const doc = await db.collection('licenses').doc(code).get();
  return doc.exists ? { id: doc.id, ...doc.data() } : null;
}

async function updateLicense(code, patch) {
  const db = getFirestore();
  if (!db) throw new Error('Firestore not initialized');
  const ref = db.collection('licenses').doc(code);
  await ref.set(patch, { merge: true });
  const doc = await ref.get();
  return { id: doc.id, ...doc.data() };
}

async function logEvent(event) {
  const db = getFirestore();
  if (!db) return null;
  event.createdAt = admin.firestore.FieldValue.serverTimestamp();
  const ref = await db.collection('logs').add(event);
  const doc = await ref.get();
  return { id: doc.id, ...doc.data() };
}

async function logUserActivity(userId, activityType, details = {}) {
  const db = getFirestore();
  if (!db) return null;
  
  const activity = {
    userId: userId,
    activityType: activityType, // 'license.create', 'user.create', 'hwid.ban', etc.
    details: details,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  };
  
  const ref = await db.collection('user_activities').add(activity);
  const doc = await ref.get();
  return { id: doc.id, ...doc.data() };
}

async function getHwidBan(hwid) {
  const db = getFirestore();
  if (!db) return null;
  const doc = await db.collection('hwid_bans').doc(hwid).get();
  return doc.exists ? { id: doc.id, ...doc.data() } : null;
}

async function createHwidBan(banData) {
  const db = getFirestore();
  if (!db) throw new Error('Firestore not initialized');
  const ref = db.collection('hwid_bans').doc(banData.hwid);
  await ref.set(banData, { merge: true });
  const doc = await ref.get();
  return { id: doc.id, ...doc.data() };
}

async function updateHwidBan(hwid, patch) {
  const db = getFirestore();
  if (!db) throw new Error('Firestore not initialized');
  const ref = db.collection('hwid_bans').doc(hwid);
  await ref.set(patch, { merge: true });
  const doc = await ref.get();
  return { id: doc.id, ...doc.data() };
}

module.exports = {
  getFirestore,
  getUser,
  createLicense,
  getLicense,
  updateLicense,
  logEvent,
  logUserActivity,
  getHwidBan,
  createHwidBan,
  updateHwidBan
};