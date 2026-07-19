# MRIN Healthcare Portal - Setup Guide

## Project Overview

A secure web-based medical portal system with three role-based interfaces (Patient, Doctor, Admin) using IndexedDB for client-side data management with AES-256 encryption.

## Prerequisites

- Modern web browser (Chrome, Firefox, Edge)
- Local web server (Live Server extension for VS Code recommended)
- Internet connection (for CryptoJS CDN and JSON data sources)

## Initial Setup

### 1. File Structure

Ensure all files maintain their relative paths:

```
project/
├── *.html (all pages)
├── styles/ (CSS files)
└── scripts/ (JS files)
```

### 2. First Launch - Critical Steps

**IMPORTANT: On first load of `login.html` or `index.html`:**

1. **Open Browser Console** (F12 → Console tab)
2. **Hard Refresh** the page (Ctrl+Shift+R or Cmd+Shift+R on Mac)
3. **Wait for seeding** - Console will display:

   ```
   Database upgrade needed (v5)...
   Seeding database from JSON sources...
   GENERATED [patients]: email@example.com / RandomPass123
   GENERATED [doctors]: doctor@example.com / AnotherPass456
   GENERATED [admins]: admin@example.com / AdminPass789
   Database seeding complete.
   ```
4. **Copy all credentials** from console immediately - format:

   ```
   Email: user@example.com
   Password: GeneratedPass123
   Role: patient/doctor/admin
   ```
5. **Store credentials externally** in a text file (credentials.txt) for later use

### 3. Verification Steps

#### Check Encryption:

1. Open Developer Tools → Application/Storage tab
2. Navigate to IndexedDB → MedicalPortalDB
3. Open any user store (patients/doctors/admins)
4. Verify `Password` field shows encrypted strings (e.g., `U2FsdGVkX1...`)

#### Check Validation:

- Login form accepts only valid email formats
- Special characters (`<>/'";`) are stripped from inputs
- Password field requires minimum input

## Common Issues & Solutions

### Issue 1: "Database not initialized" error

**Solution:** Refresh the page (Ctrl+R) - IndexedDB initialization is asynchronous

### Issue 2: Generated passwords not visible

**Solution:**

- Clear browser cache completely
- Delete IndexedDB: DevTools → Application → IndexedDB → Delete "MedicalPortalDB"
- Refresh page with Ctrl+Shift+R
- Re-check console for credentials

### Issue 3: Login fails with correct credentials

**Solutions:**

- Verify role selection matches stored user type
- Check browser console for decryption errors
- Ensure CryptoJS library loaded (check Network tab)

### Issue 4: File path errors (404s)

**Common causes:**

- Incorrect relative paths in HTML
- Missing `/styles/` or `/scripts/` folders
- Case-sensitive file systems (Linux/Mac)

**Fix:** Update all HTML files to use correct paths:

```html
<link rel="stylesheet" href="styles/main.css">
<script src="scripts/IndexedDB.js"></script>
```

### Issue 5: Images not loading

- Check image paths in CSS files
- Verify image files exist in `/images/` directory
- Use browser DevTools Network tab to identify 404 errors

### Issue 6: CryptoJS not loading

**Solution:**

- Check internet connection (CDN dependency)
- Verify script tag order - CryptoJS must load BEFORE IndexedDB.js:

```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.1.1/crypto-js.min.js"></script>
<script src="scripts/IndexedDB.js" defer></script>
```

## Security Features

### Implemented:

- **AES-256 Encryption** (passwords stored encrypted in IndexedDB)
- **Input Sanitization** (removes dangerous characters: `<>/'";`)
- **Email Validation** (regex pattern matching)
- **Session Encryption** (sessionStorage tokens encrypted)
- **HTTPS Recommended** (for production deployment)

### Testing Security:

1. Try injecting `<script>alert('xss')</script>` in login fields → Sanitized
2. Check IndexedDB for plaintext passwords → Should be encrypted
3. Verify session tokens in sessionStorage → Should be encrypted

## Data Management

### IndexedDB Stores:

- `patients` - Patient records with medical info
- `doctors` - Doctor profiles and specialties
- `admins` - Admin user accounts
- `medicines` - Medicine catalog
- `appointments` - Booking records
- `medical_notes` - Doctor notes for patients
- `prescriptions` - Prescription requests

### Reset Database:

1. DevTools → Application → IndexedDB
2. Right-click "MedicalPortalDB" → Delete
3. Refresh page to re-seed
4. **Important:** Save new credentials from console

## Running Locally

### Method 1: VS Code Live Server

1. Install "Live Server" extension
2. Right-click `index.html` → "Open with Live Server"
3. Navigate to login page
4. Follow first launch steps above

### Method 2: Python HTTP Server

```bash
python -m http.server 8000
# Visit: http://localhost:8000/login.html
```

### Method 3: Node.js http-server

```bash
npx http-server -p 8000
# Visit: http://localhost:8000/login.html
```

## Quick Start Login (After Setup)

**Default Test Credentials** (if using provided JSON sources):

- Check browser console on first load for actual generated passwords
- Emails follow pattern from external JSON files
- Passwords are randomly generated (10 characters, alphanumeric + special chars)

**Login Flow:**

1. Select role tab (Patient/Doctor/Admin)
2. Enter email from saved credentials
3. Enter password from saved credentials
4. Click "Login"
5. Redirected to appropriate dashboard

## Support & Troubleshooting

- Check browser console (F12) for detailed error messages
- Ensure all script files load successfully (Network tab)
- Verify database version matches (check SEED_FLAG in localStorage)
- Review IndexedDB structure in Application tab

## Important Notes

- Store generated passwords externally on first load
- Database resets between major version changes
- CryptoJS requires internet connection (CDN)
- Always use HTTPS in production environments
- GDPR compliance requires secure data handling practices
