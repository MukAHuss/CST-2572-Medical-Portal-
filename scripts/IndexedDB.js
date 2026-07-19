/*
 * scripts/IndexedDB.js
 * The core database "engine" for the medical portal.
 * Defines the MedicalDB object, which handles:
 * - DB Initialization (onupgradeneeded)
 * - One-time data seeding from JSON
 * - Password generation and encryption (CryptoJS)
 * - Public functions for search (findUserByEmail)
 * - Public functions for login (checkPassword)
 * - Public functions for CRUD (getAll, get, add, update, delete)
 * - M00851824
 */
(function () {
    // --- Configuration ---
    const DB_NAME = 'MedicalPortalDB';
    const DB_VERSION = 5; // *** VERSION BUMPED TO 5 ***
    const ENCRYPTION_KEY = '1234567890987654321'; // From Lecture 5
    const SEED_FLAG = 'MedicalDB_Seeded_v5'; // *** Use a new flag for v5 ***

    const DATA_SOURCES = {
        patients: 'https://jsethi-mdx.github.io/cst2572.github.io/patients.json',
        doctors: 'https://jsethi-mdx.github.io/cst2572.github.io/doctors.json',
        admins: 'https://jsethi-mdx.github.io/cst2572.github.io/admin.json',
        medicines: 'https://jsethi-mdx.github.io/cst2572.github.io/medicines.json'
    };

    const STORES = {
        patients: 'patients',
        doctors: 'doctors',
        admins: 'admins',
        medicines: 'medicines',
        appointments: 'appointments',
        medical_notes: 'medical_notes',
        prescriptions: 'prescriptions'
    };

    let _db = null; // Private DB instance

    // --- 1. Internal: Encryption (From Lecture 5) ---

    function _hasCryptoJS() {
        return (typeof CryptoJS !== 'undefined');
    }

    function _generatePassword() {
        // From Lecture 4
        const length = 10;
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!$£';
        let password = '';
        for (let i = 0; i < length; i++) {
            const randomIndex = Math.floor(Math.random() * characters.length);
            password += characters.charAt(randomIndex);
        }
        return password;
    }

    function encryptAES(plainText) {
        if (!_hasCryptoJS()) { console.error('CryptoJS is not loaded. Cannot encrypt.'); return plainText; }
        return CryptoJS.AES.encrypt(String(plainText), ENCRYPTION_KEY).toString();
    }

    function decryptAES(cipherText) {
        if (!_hasCryptoJS()) { console.error('CryptoJS is not loaded. Cannot decrypt.'); return cipherText; }
        try {
            const bytes = CryptoJS.AES.decrypt(String(cipherText), ENCRYPTION_KEY);
            return bytes.toString(CryptoJS.enc.Utf8);
        } catch (e) { console.error('Decryption failed:', e); return ''; }
    }

    // --- 2. Internal: DB Open & Seed ---

    /**
     * Opens the database. This is the core 'onupgradeneeded' logic.
     */
    function _openDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => {
                console.error('IndexedDB error:', event.target.error);
                reject('Error opening database');
            };

            request.onsuccess = (event) => {
                _db = event.target.result;
                resolve(_db);
            };

            // This runs if the DB_VERSION is higher than the one in the browser
            request.onupgradeneeded = (event) => {
                console.log('Database upgrade needed (v5)...');
                const db = event.target.result;
                const tx = event.target.transaction; // Get transaction for schema changes

                // Create User Stores
                if (!db.objectStoreNames.contains(STORES.patients)) {
                    const store = db.createObjectStore(STORES.patients, { keyPath: 'id', autoIncrement: true });
                    store.createIndex('email_idx', 'Email', { unique: true });
                }
                if (!db.objectStoreNames.contains(STORES.doctors)) {
                    const store = db.createObjectStore(STORES.doctors, { keyPath: 'id', autoIncrement: true });
                    store.createIndex('email_idx', 'Email', { unique: true });
                }
                if (!db.objectStoreNames.contains(STORES.admins)) {
                    const store = db.createObjectStore(STORES.admins, { keyPath: 'id', autoIncrement: true });
                    store.createIndex('email_idx', 'Email', { unique: true });
                }
                
                // Create Data Stores
                if (!db.objectStoreNames.contains(STORES.medicines)) {
                    db.createObjectStore(STORES.medicines, { keyPath: 'id', autoIncrement: true });
                }

                // Create Empty Stores (from ERD)
                if (!db.objectStoreNames.contains(STORES.appointments)) {
                    const apptStore = db.createObjectStore(STORES.appointments, { keyPath: 'appointmentID', autoIncrement: true });
                    apptStore.createIndex('patientID_idx', 'patientID', { unique: false });
                    apptStore.createIndex('doctorID_idx', 'doctorID', { unique: false });
                }

                if (!db.objectStoreNames.contains(STORES.medical_notes)) {
                    const noteStore = db.createObjectStore(STORES.medical_notes, { keyPath: 'noteID', autoIncrement: true });
                    noteStore.createIndex('patientID_idx', 'patientID', { unique: false });
                    noteStore.createIndex('doctorID_idx', 'doctorID', { unique: false });
                    noteStore.createIndex('appointmentID_idx', 'appointmentID', { unique: false });

                } else {
                    const noteStore = tx.objectStore(STORES.medical_notes);
                    if (!noteStore.indexNames.contains('appointmentID_idx')) {
                        noteStore.createIndex('appointmentID_idx', 'appointmentID', { unique: false });
                    }
                }

                // Create Prescriptions Store
                if (!db.objectStoreNames.contains(STORES.prescriptions)) {
                    const presStore = db.createObjectStore(STORES.prescriptions, { keyPath: 'requestID', autoIncrement: true });
                    presStore.createIndex('patientID_idx', 'patientID', { unique: false });
                    presStore.createIndex('doctorID_idx', 'doctorID', { unique: false });
                    presStore.createIndex('status_idx', 'status', { unique: false });
                }
                
                console.log('Database upgrade to v5 complete.');
            };
        });
    }

    /**
     * Fetches JSON data, processes it (adds/encrypts passwords), and stores it.
     */
    function _seedDatabase() {
        return new Promise((resolve, reject) => {
            console.log('Seeding database from JSON sources...');
            const fetchPromises = Object.keys(DATA_SOURCES).map(key =>
                fetch(DATA_SOURCES[key]).then(res => {
                    if (!res.ok) throw new Error(`Failed to fetch ${key}`);
                    return res.json();
                }).then(data => ({ key, data }))
            );

            Promise.all(fetchPromises)
                .then(results => {
                    const tx = _db.transaction(Object.values(STORES), 'readwrite');
                    tx.onerror = (event) => reject(event.target.error);
                    tx.oncomplete = () => {
                        console.log('Database seeding complete.');
                        localStorage.setItem(SEED_FLAG, 'true'); // Set the flag
                        resolve();
                    };

                    results.forEach(result => {
                        const storeName = result.key;
                        const store = tx.objectStore(storeName);
                        let data = result.data;

                        // Process user data (patients, doctors, admins)
                        if (storeName === STORES.patients || storeName === STORES.doctors || storeName === STORES.admins) {
                            
                            data.forEach(item => {
                                const plainPassword = _generatePassword();
                                let mappedItem = {};

                                if (storeName === STORES.patients) {
                                    mappedItem = {
                                        id: item.id,
                                        Email: item.Email, 
                                        FirstName: item.First, 
                                        LastName: item.Last, 
                                        Password: encryptAES(plainPassword),
                                        Gender: item.gender,
                                        Address: item.Address,
                                        Telephone: item.Telephone,
                                        DOB: item.DOB, // *** NEW: Added DOB ***
                                        NHS: item.NHS  // *** NEW: Added NHS ***
                                    };
                                } else if (storeName === STORES.doctors) {
                                    mappedItem = {
                                        id: item.id,
                                        Email: item.email, 
                                        FirstName: item.first_name, 
                                        LastName: item.last_name, 
                                        Password: encryptAES(plainPassword),
                                        Specialty: item.Specialty,
                                        Gender: item.gender,
                                        Address: item.Address,
                                        Telephone: item.Telephone,
                                        Title: item.Title // *** NEW: Added Title ***
                                    };
                                } else { // Admins
                                     mappedItem = {
                                        id: item.id,
                                        Email: item.email, 
                                        FirstName: item.first_name, 
                                        LastName: item.last_name, 
                                        Password: encryptAES(plainPassword)
                                    };
                                }
                                
                                console.log(`GENERATED [${storeName}]: ${mappedItem.Email} / ${plainPassword}`);
                                store.add(mappedItem);
                            });
                        
                        } else {
                            // For 'medicines', just add the data as-is
                            data.forEach(item => { store.add(item); });
                        }
                    });
                })
                .catch(err => {
                    console.error('Seeding failed:', err);
                    reject(err);
                });
        });
    }

    // --- 3. Public API Functions ---
    // (init, findUserByEmail, checkPassword, getAll, get, add, update, remove)
    
    function init() {
        return new Promise((resolve, reject) => {
            if (_db) return resolve(_db); 
            if (!_hasCryptoJS()) { 
                return reject('CryptoJS library is not loaded. Please check script order.'); 
            }

            _openDB().then(() => {
                const isSeeded = localStorage.getItem(SEED_FLAG) === 'true';
                if (!isSeeded) {
                    _seedDatabase().then(() => resolve(_db)).catch(reject);
                } else {
                    console.log('Database already seeded (v5). Skipping.');
                    resolve(_db);
                }
            }).catch(reject);
        });
    }

    function findUserByEmail(storeName, email) {
        return new Promise((resolve, reject) => {
            if (!_db) return reject('DB not initialized');
            try {
                const tx = _db.transaction(storeName, 'readonly');
                const store = tx.objectStore(storeName);
                const index = store.index('email_idx');
                const request = index.get(email);
                request.onsuccess = (event) => { resolve(event.target.result); };
                request.onerror = (event) => { reject(event.target.error); };
            } catch (e) { reject(e); }
        });
    }
    function checkPassword(storedEncryptedPassword, plainTextPassword) {
        const decryptedPassword = decryptAES(storedEncryptedPassword);
        return decryptedPassword === plainTextPassword;
    }
    function getAll(storeName) {
        return new Promise((resolve, reject) => {
            if (!_db) return reject('DB not initialized');
            const tx = _db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const request = store.getAll();
            request.onsuccess = (event) => { resolve(event.target.result); };
            request.onerror = (event) => { reject(event.target.error); };
        });
    }
    function get(storeName, key) {
         return new Promise((resolve, reject) => {
            if (!_db) return reject('DB not initialized');
            const tx = _db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const request = store.get(key);
            request.onsuccess = (event) => { resolve(event.target.result); };
            request.onerror = (event) => { reject(event.target.error); };
        });
    }
    function add(storeName, data) {
        return new Promise((resolve, reject) => {
             if (!_db) return reject('DB not initialized');
             // *** Encrypt the password before adding ***
             if (data.Password) { 
                data.Password = encryptAES(data.Password); 
             }
             const tx = _db.transaction(storeName, 'readwrite');
             const store = tx.objectStore(storeName);
             const request = store.add(data);
             request.onsuccess = (event) => resolve(event.target.result);
             request.onerror = (event) => reject(event.target.error);
        });
    }
    function update(storeName, data) {
         return new Promise((resolve, reject) => {
             if (!_db) return reject('DB not initialized');
             
             // *** Check if password is plain text before encrypting ***
             // (Simple check: length < 50 and not '*** ENCRYPTED ***')
             if (data.Password && data.Password.length < 50 && data.Password.indexOf('*') === -1) { 
                data.Password = encryptAES(data.Password); 
             }
             
             const tx = _db.transaction(storeName, 'readwrite');
             const store = tx.objectStore(storeName);
             const request = store.put(data);
             request.onsuccess = (event) => resolve(event.target.result);
             request.onerror = (event) => reject(event.target.error);
        });
    }
    function remove(storeName, key) {
         return new Promise((resolve, reject) => {
             if (!_db) return reject('DB not initialized');
             const tx = _db.transaction(storeName, 'readwrite');
             const store = tx.objectStore(storeName);
             const request = store.delete(key);
             request.onsuccess = () => resolve(true);
             request.onerror = (event) => reject(event.target.error);
        });
    }

    // Expose the public API to the window
    window.MedicalDB = {
        init: init,
        findUserByEmail: findUserByEmail,
        checkPassword: checkPassword,
        getAll: getAll,
        get: get,
        add: add,
        update: update,
        delete: remove,
        STORES: STORES,
        // *** NEW: Exposing helper functions for admin.js ***
        generatePassword: _generatePassword,
        decryptAES: decryptAES 
    };

})();