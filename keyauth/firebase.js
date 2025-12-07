// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyB7CkJ46rbtoWr5kxm02bKhDqy4PyHJVok",
    authDomain: "keyauth-v2.firebaseapp.com",
    projectId: "keyauth-v2",
    storageBucket: "keyauth-v2.firebasestorage.app",
    messagingSenderId: "184505054264",
    appId: "1:184505054264:web:5da7ab43a8457885ffe2cd"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

// Servisleri Başlat
const db = firebase.firestore();

// Firestore Settings - Offline support
db.settings({
    cacheSizeBytes: firebase.firestore.CACHE_SIZE_UNLIMITED
});

// Analytics - Optional
try {
    const analytics = firebase.analytics();
} catch(e) {
    console.warn("Analytics not available");
}

// ========== DATABASE FONKSİYONLARI ==========

// LİSANS İŞLEMLERİ
async function createLicense(licenseData) {
    try {
        const license = {
            code: licenseData.code || generateLicenseCode(),
            note: licenseData.note || '',
            allowHwidBinding: licenseData.allowHwidBinding !== false,
            maxHwids: licenseData.maxHwids || 1,
            hwids: [],
            revoked: false,
            createdBy: firebase.auth().currentUser?.uid || 'system',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            expiresAt: licenseData.expiresAt ? new Date(licenseData.expiresAt) : null
        };
        
        await db.collection('licenses').doc(license.code).set(license);
        console.log('✅ License created:', license.code);
        return license;
    } catch (error) {
        console.error('❌ Error creating license:', error);
        throw error;
    }
}

function generateLicenseCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const groups = [];
    for (let i = 0; i < 6; i++) {
        let part = '';
        for (let j = 0; j < 5; j++) {
            part += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        groups.push(part);
    }
    return groups.join('-');
}

async function getLicense(code) {
    try {
        const doc = await db.collection('licenses').doc(code).get();
        if (doc.exists) {
            return { id: doc.id, ...doc.data() };
        }
        return null;
    } catch (error) {
        console.error('❌ Error getting license:', error);
        return null;
    }
}

async function updateLicense(code, updates) {
    try {
        await db.collection('licenses').doc(code).update({
            ...updates,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log('✅ License updated:', code);
    } catch (error) {
        console.error('❌ Error updating license:', error);
        throw error;
    }
}

async function revokeLicense(code) {
    try {
        await db.collection('licenses').doc(code).update({
            revoked: true,
            revokedAt: firebase.firestore.FieldValue.serverTimestamp(),
            revokedBy: firebase.auth().currentUser?.uid || 'system'
        });
        console.log('✅ License revoked:', code);
    } catch (error) {
        console.error('❌ Error revoking license:', error);
        throw error;
    }
}

// KULLANICI İŞLEMLERİ
async function createAppUser(userData) {
    try {
        const user = {
            username: userData.username,
            email: userData.email || null,
            password: userData.password ? await hashPassword(userData.password) : null, // Şifreyi hash'le
            licenseKey: userData.licenseKey || null,
            hwid: userData.hwid || null,
            ip: userData.ip || null,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            lastLogin: null,
            lastLoginTimestamp: null,
            banned: false,
            createdBy: firebase.auth().currentUser?.uid || 'system'
        };
        
        const docRef = await db.collection('app_users').add(user);
        console.log('✅ App user created:', docRef.id);
        return { id: docRef.id, ...user };
    } catch (error) {
        console.error('❌ Error creating app user:', error);
        throw error;
    }
}

async function hashPassword(password) {
    // Basit hash (production'da daha güvenli bir yöntem kullanın)
    // Şimdilik basit bir hash kullanıyoruz
    return btoa(password).split('').reverse().join('');
}

async function updateAppUser(userId, updates) {
    try {
        await db.collection('app_users').doc(userId).update({
            ...updates,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log('✅ App user updated:', userId);
    } catch (error) {
        console.error('❌ Error updating app user:', error);
        throw error;
    }
}

async function banAppUser(userId, reason) {
    try {
        await db.collection('app_users').doc(userId).update({
            banned: true,
            banReason: reason || 'No reason provided',
            bannedAt: firebase.firestore.FieldValue.serverTimestamp(),
            bannedBy: firebase.auth().currentUser?.uid || 'system'
        });
        console.log('✅ App user banned:', userId);
    } catch (error) {
        console.error('❌ Error banning app user:', error);
        throw error;
    }
}

// HWID BAN İŞLEMLERİ
async function banHwid(hwid, reason) {
    try {
        await db.collection('hwid_bans').doc(hwid).set({
            hwid: hwid,
            reason: reason || 'No reason provided',
            bannedBy: firebase.auth().currentUser?.uid || 'system',
            bannedAt: firebase.firestore.FieldValue.serverTimestamp(),
            active: true
        }, { merge: true });
        console.log('✅ HWID banned:', hwid);
    } catch (error) {
        console.error('❌ Error banning HWID:', error);
        throw error;
    }
}

async function checkHwidBan(hwid) {
    try {
        const doc = await db.collection('hwid_bans').doc(hwid).get();
        if (doc.exists) {
            const data = doc.data();
            return data.active ? { banned: true, reason: data.reason } : { banned: false };
        }
        return { banned: false };
    } catch (error) {
        console.error('❌ Error checking HWID ban:', error);
        return { banned: false };
    }
}

// LİSANS DOĞRULAMA (C# uygulaması için)
async function verifyLicense(licenseKey, hwid) {
    try {
        // HWID ban kontrolü
        if (hwid) {
            const banCheck = await checkHwidBan(hwid);
            if (banCheck.banned) {
                return {
                    success: false,
                    message: 'HWID is banned',
                    reason: banCheck.reason
                };
            }
        }
        
        // Lisans kontrolü
        const license = await getLicense(licenseKey);
        if (!license) {
            return { success: false, message: 'Invalid key' };
        }
        
        if (license.revoked) {
            return { success: false, message: 'Revoked' };
        }
        
        // Süre kontrolü
        if (license.expiresAt) {
            const expiresDate = license.expiresAt.toDate ? license.expiresAt.toDate() : new Date(license.expiresAt);
            if (expiresDate.getTime() < Date.now()) {
                return { success: false, message: 'Expired' };
            }
        }
        
        // HWID binding
        if (license.allowHwidBinding && hwid) {
            const hwids = license.hwids || [];
            if (!hwids.includes(hwid)) {
                if (hwids.length < (license.maxHwids || 1)) {
                    hwids.push(hwid);
                    await updateLicense(licenseKey, { hwids });
                } else {
                    return { success: false, message: 'HWID limit reached' };
                }
            }
        } else if (!license.allowHwidBinding && hwid) {
            const hwids = license.hwids || [];
            if (!hwids.includes(hwid)) {
                return { success: false, message: 'HWID mismatch' };
            }
        }
        
        // Son kullanım bilgisini güncelle
        await updateLicense(licenseKey, {
            lastUsedAt: firebase.firestore.FieldValue.serverTimestamp(),
            lastUsedHwid: hwid || null
        });
        
        return {
            success: true,
            message: 'OK',
            license: license
        };
    } catch (error) {
        console.error('❌ Error verifying license:', error);
        return { success: false, message: 'Server error' };
    }
}

// LOCAL EMAIL/PASSWORD LOGIN
function handleLocalLogin() {
    const email = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const loginBtn = document.getElementById('loginBtn');
    
    if (!email || !password) {
        showNotification('Please fill in all fields', 'warning');
        return;
    }

    loginBtn.disabled = true;
    showNotification('Logging in...', 'loading');

    firebase.auth().signInWithEmailAndPassword(email, password)
        .then((userCredential) => {
            const user = userCredential.user;
            console.log("Local login successful:", user.email);
            
            setInputFeedback('username', 'emailFeedback', 'success');
            setInputFeedback('password', 'passwordFeedback', 'success');
            showNotification('Login successful! Redirecting...', 'success', 2000);
            
            user.getIdToken().then((idToken) => {
                storeUserLoginInfo(user, idToken);
                trackUserActivity(user, "local_login", {
                    loginMethod: "email",
                    timestamp: new Date().toISOString()
                });
                
                setTimeout(() => {
                    window.location.href = "/panel.html";
                }, 1000);
            });
        })
        .catch((error) => {
            console.error("Login error:", error.message);
            
            setInputFeedback('username', 'emailFeedback', 'error');
            setInputFeedback('password', 'passwordFeedback', 'error');
            
            let errorMessage = "Login failed";
            
            if (error.code === 'auth/user-not-found') {
                errorMessage = 'User not found. Please register first.';
            } else if (error.code === 'auth/wrong-password') {
                errorMessage = 'Incorrect password.';
            } else if (error.code === 'auth/invalid-email') {
                errorMessage = 'Invalid email format.';
            } else if (error.code === 'auth/invalid-login-credentials') {
                errorMessage = 'Invalid email or password.';
            } else if (error.code === 'auth/too-many-requests') {
                errorMessage = 'Too many failed login attempts. Try again later.';
            }
            
            showNotification(errorMessage, 'error');
            loginBtn.disabled = false;
        });
}

// GOOGLE LOGIN
const loginButton = document.getElementById('firebaseLogin');

if (loginButton) {
    loginButton.addEventListener('click', function(e) {
        e.preventDefault();
        const provider = new firebase.auth.GoogleAuthProvider();
        
        this.disabled = true;
        showNotification('Connecting to Google...', 'loading');
        
        firebase.auth().signInWithPopup(provider)
            .then((result) => {
                const user = result.user;
                console.log("Google login successful:", user.email);
                
                showNotification('Login successful! Redirecting...', 'success', 2000);
                
                user.getIdToken().then((idToken) => {
                    storeUserLoginInfo(user, idToken);
                    trackUserActivity(user, "google_login", {
                        loginMethod: "google",
                        timestamp: new Date().toISOString()
                    });
                    
                    setTimeout(() => {
                        window.location.href = "/panel.html";
                    }, 1000);
                });
            })
            .catch((error) => {
                console.error("Google login error:", error.message);
                
                if (error.code !== 'auth/popup-closed-by-user') {
                    showNotification('Google login failed: ' + error.message, 'error');
                }
                
                this.disabled = false;
            });
    });
}

// SAVE USER INFO TO FIRESTORE
function storeUserLoginInfo(user, tokenId) {
    if (!user) {
        console.error("User is null or undefined");
        return;
    }
    
    const userId = user.uid;
    const userData = {
        uid: userId,
        displayName: user.displayName || user.email.split('@')[0],
        email: user.email || "No email provided",
        photoURL: user.photoURL || "",
        tokenId: tokenId,
        loginTime: firebase.firestore.FieldValue.serverTimestamp(),
        lastLogin: new Date().toISOString(),
        lastLoginTimestamp: firebase.firestore.FieldValue.serverTimestamp(),
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    console.log("Saving user data:", userData);

    db.collection("users")
        .doc(userId)
        .set(userData, { merge: true })
        .then(() => {
            console.log("✅ User info successfully saved to Firestore");
        })
        .catch((error) => {
            console.error("❌ Firestore save error:", error);
        });
}

// TRACK USER ACTIVITY - Geliştirilmiş versiyon
function trackUserActivity(user, activityType, additionalData = {}) {
    if (!user) {
        console.error("User is null or undefined for activity tracking");
        return;
    }
    
    const activityData = {
        userId: user.uid,
        userEmail: user.email || 'unknown',
        activityType: activityType,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        userAgent: navigator.userAgent,
        pageUrl: window.location.href,
        pageTitle: document.title,
        referrer: document.referrer || 'direct',
        screenResolution: `${window.screen.width}x${window.screen.height}`,
        language: navigator.language || 'unknown',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown',
        additionalData: additionalData
    };

    console.log("Tracking activity:", activityData);

    db.collection("user_activities")
        .add(activityData)
        .then((docRef) => {
            console.log("✅ Activity logged with ID:", docRef.id);
        })
        .catch((error) => {
            console.error("❌ Activity logging error:", error);
        });
}

// PANEL SAYFA AÇILIŞ TAKİBİ
function trackPageView(user, pageName) {
    if (!user) return;
    
    trackUserActivity(user, "page_view", {
        pageName: pageName,
        pagePath: window.location.pathname,
        pageSearch: window.location.search,
        timestamp: new Date().toISOString()
    });
}

// Kullanıcının son açtığı sayfaları kaydet
function saveUserLastPages(user, pageName) {
    if (!user) return;
    
    const userId = user.uid;
    const pageData = {
        pageName: pageName,
        pageUrl: window.location.href,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        timestampISO: new Date().toISOString()
    };
    
    db.collection("users").doc(userId).get().then((doc) => {
        if (doc.exists) {
            const userData = doc.data();
            let lastPages = userData.lastPages || [];
            
            lastPages.unshift(pageData);
            
            if (lastPages.length > 10) {
                lastPages = lastPages.slice(0, 10);
            }
            
            db.collection("users").doc(userId).update({
                lastPages: lastPages,
                lastPageView: firebase.firestore.FieldValue.serverTimestamp()
            }).then(() => {
                console.log("✅ Last pages updated");
            }).catch((error) => {
                console.error("❌ Error updating last pages:", error);
            });
        }
    }).catch((error) => {
        console.error("❌ Error getting user data:", error);
    });
}

console.log("Firebase initialized successfully");