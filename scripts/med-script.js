/*
 
  Main JavaScript for the Medicine browsing page (medicine.html).
  - Loads all medicines from IndexedDB
  - Renders the medicine grid
  - Handles live search/filtering
  - Allows logged-in patients to request prescriptions
  - M01031088
  - M01033352
 */

document.addEventListener('DOMContentLoaded', () => {
    
    const medicinesGrid = document.getElementById('medicinesGrid');
    const searchInput = document.getElementById('searchInput');
    let allMedicines = []; // Local cache for filtering
    let currentSession = null; // User session

    /*
     Check if user is logged in as a patient
     */
    function checkSession() {
        if (window.AppUtils && typeof window.AppUtils.getEncryptedSession === 'function') {
            currentSession = AppUtils.getEncryptedSession();
        }
        return currentSession && currentSession.role === 'patient';
    }

    /*
      Handle prescription request for a medicine
     */
    window.requestMedicine = function(medicineId, medicineName) {
        if (!checkSession()) {
            alert('Please log in as a patient to request prescriptions.');
            window.location.href = 'login.html';
            return;
        }

        const notes = prompt(`Request prescription for: ${medicineName}\n\nAdd any notes for the doctor (optional):`);
        
        if (notes === null) {
            // User cancelled
            return;
        }

        const newRequest = {
            patientID: currentSession.id,
            medicineID: medicineId,
            medicineName: medicineName,
            requestDate: new Date().toISOString(),
            notes: window.AppUtils ? AppUtils.sanitizeInput(notes) : notes.trim(),
            status: "pending"
        };

        MedicalDB.add(MedicalDB.STORES.prescriptions, newRequest)
            .then(function(newId) {
                console.log("Prescription requested with ID:", newId);
                alert(`✅ Request for ${medicineName} has been submitted.\n\nYour doctor will review this request.`);
            })
            .catch(function(err) {
                console.error('Failed to submit prescription request:', err);
                alert('❌ Failed to submit request. Please try again.');
            });
    };

    /*
      Renders the medicine cards on the page.
     */
    function displayMedicines(medicinesToDisplay) {
        if (!medicinesGrid) return;

        if (medicinesToDisplay.length === 0) {
            medicinesGrid.innerHTML = `
                <div class="no-results">
                    <h3>No medicines found</h3>
                    <p>Try adjusting your search terms or wait for the database to load.</p>
                </div>
            `;
            return;
        }

        const isPatient = checkSession();
        
        medicinesGrid.innerHTML = medicinesToDisplay.map(med => `
            <div class="medicine-card">
                <div class="medicine-id">#${med.id}</div>
                <div class="medicine-name">${med.Drug}</div>
                <div class="medicine-actions">
                    ${isPatient 
                        ? `<button class="btn-small btn-request" onclick="requestMedicine(${med.id}, '${med.Drug.replace(/'/g, "\\'")}')">Request</button>`
                        : `<button class="btn-small btn-login" onclick="window.location.href='login.html'">Login to Request</button>`
                    }
                </div>
            </div>
        `).join('');
    }

    /*
      Filters medicines based on the search input.
     */
    function filterMedicines() {
        const searchTerm = searchInput.value.toLowerCase();
        const filtered = allMedicines.filter(med => 
            med.Drug.toLowerCase().includes(searchTerm)
        );
        displayMedicines(filtered);
    }

    /*
      Main function to load data.
     */
    function loadMedicineData() {
        if (!window.MedicalDB || !window.MedicalDB.init) {
            console.warn('MedicalDB not ready, retrying in 100ms...');
            setTimeout(loadMedicineData, 100);
            return;
        }

        // First, init the DB (it will resolve quickly if already initted)
        MedicalDB.init()
            .then(() => {
                // DB is ready, now get all medicines
                return MedicalDB.getAll(MedicalDB.STORES.medicines);
            })
            .then(medicines => {
                allMedicines = medicines; // Cache the data
                displayMedicines(allMedicines); // Display all
            })
            .catch(err => {
                console.error('Failed to load medicines:', err);
                displayMedicines([]); // Display empty state
            });
    }

    // Attach event listeners
    if (searchInput) {
        searchInput.addEventListener('input', filterMedicines);
    }

    // Load the data
    loadMedicineData();
});