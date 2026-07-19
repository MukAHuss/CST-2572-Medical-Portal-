/*
 * scripts/Script.js
 * The main script.
 * Runs on page load to initialize the database engine.
 * The MedicalDB.init() function handles the one-time seeding.
 * M00851824
 */

// --- Main DOMContentLoaded Listener ---
// Initializes the database when the page is loaded.
document.addEventListener('DOMContentLoaded', () => {
    console.log('[App] Initializing Medical Portal DB...');
    
    if (window.MedicalDB && typeof window.MedicalDB.init === 'function') {
        window.MedicalDB.init()
            .then(() => {
                console.log('[App] Database is ready.');
            })
            .catch(error => {
                console.error('[App] Database initialization failed:', error);
                // Optionally show a user-facing error message
                alert('FATAL ERROR: Could not load application database. ' + error);
            });
    } else {
        console.error('[App] MedicalDB library not found. Check script load order.');
        alert('FATAL ERROR: Core application files are missing.');
    }
});