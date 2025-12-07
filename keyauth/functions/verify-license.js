// netlify/functions/verify-license.js
const admin = require('firebase-admin');

// Firebase Admin init
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    })
  });
}

exports.handler = async (event) => {
  // CORS headers
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  };

  // Handle preflight
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { 
      statusCode: 405, 
      headers,
      body: JSON.stringify({ success: false, message: 'Method Not Allowed' })
    };
  }

  try {
    const { key, hwid } = JSON.parse(event.body);
    
    if (!key) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ success: false, message: 'Missing key' })
      };
    }

    const db = admin.firestore();
    
    // HWID ban check
    if (hwid) {
      const banDoc = await db.collection('hwid_bans').doc(hwid).get();
      if (banDoc.exists && banDoc.data().active) {
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ 
            success: false, 
            message: 'HWID is banned',
            reason: banDoc.data().reason 
          })
        };
      }
    }

    // Get license
    const doc = await db.collection('licenses').doc(key).get();
    
    if (!doc.exists) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: false, message: 'Invalid key' })
      };
    }

    const license = doc.data();
    
    // Check revoked
    if (license.revoked) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: false, message: 'Revoked' })
      };
    }

    // Check expiry
    if (license.expiresAt) {
      const expiryDate = license.expiresAt.toDate();
      if (expiryDate.getTime() < Date.now()) {
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: false, message: 'Expired' })
        };
      }
    }

    // HWID binding
    if (hwid && license.allowHwidBinding) {
      const hwids = license.hwids || [];
      if (!hwids.includes(hwid)) {
        if (hwids.length < (license.maxHwids || 1)) {
          hwids.push(hwid);
          await db.collection('licenses').doc(key).update({ 
            hwids,
            lastUsedAt: admin.firestore.FieldValue.serverTimestamp() 
          });
        } else {
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ success: false, message: 'HWID limit reached' })
          };
        }
      }
    }

    // Log activity
    await db.collection('license_logs').add({
      type: 'verify',
      key,
      hwid,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      success: true
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ 
        success: true, 
        message: 'OK',
        expiresAt: license.expiresAt ? license.expiresAt.toDate().toISOString() : null
      })
    };
  } catch (error) {
    console.error('Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, message: 'Server error' })
    };
  }
};