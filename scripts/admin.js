(function() {
  "use strict"; // Enforce strict mode

  // --- Configuration & Constants ---
  var STORES = window.MedicalDB ? window.MedicalDB.STORES : { patients: 'patients', doctors: 'doctors' };
  var CURRENT_STORE = 'patients';

  var PATIENT_FIELDS = [
    { db: 'FirstName', label: 'First Name', type: 'text' },
    { db: 'LastName', label: 'Last Name', type: 'text' },
    { db: 'Email', label: 'Email', type: 'email' },
    { db: 'Password', label: 'Password (Plain)', type: 'text' }, // Admin requirement
    { db: 'Address', label: 'Address', type: 'text' },
    { db: 'Telephone', label: 'Telephone', type: 'tel' },
    { db: 'DOB', label: 'DOB', type: 'date' }, // *** ADDED ***
    { db: 'NHS', label: 'NHS Number', type: 'text' }, // *** ADDED ***
    { db: 'Gender', label: 'Gender', type: 'text' }
  ];

  var DOCTOR_FIELDS = [
    { db: 'FirstName', label: 'First Name', type: 'text' },
    { db: 'LastName', label: 'Last Name', type: 'text' },
    { db: 'Email', label: 'Email', type: 'email' },
    { db: 'Password', label: 'Password (Plain)', type: 'text' },
    { db: 'Specialty', label: 'Specialty', type: 'text' },
    { db: 'Title', label: 'Title', type: 'text' },
    { db: 'Address', label: 'Address', type: 'text' },
    { db: 'Telephone', label: 'Telephone', type: 'tel' }
  ];

  // --- Utility Functions ---

  function sanitize(input) {
    if (typeof input !== 'string') return '';
    return input.trim().replace(/[<>"]/g, '');
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = String(s || '');
    return div.innerHTML;
  }
  
  function getFirstName(fullName) {
      if (!fullName) return '';
      var parts = fullName.split(' ');
      return parts[0] || '';
  }

  function getLastName(fullName) {
      if (!fullName) return '';
      var parts = fullName.split(' ');
      // Handle multi-word names: concatenate all parts after the first one
      if (parts.length > 1) {
          return parts.slice(1).join(' ');
      }
      return '';
  }

  // --- UI/Navigation Functions ---

  window.switchSection = function(storeName) {
    var navButtons = document.querySelectorAll('.tab-btn');
    var i;

    CURRENT_STORE = storeName;
    document.getElementById('active-store').value = storeName;

    // Update navigation buttons 
    for (i = 0; i < navButtons.length; i++) {
        if (navButtons[i].getAttribute('data-store') === storeName) {
            navButtons[i].classList.add('active');
        } else {
            navButtons[i].classList.remove('active');
        }
    }

    // Hide/show panels
    if (storeName === 'patients') {
        document.getElementById('patients-panel').style.display = 'block';
        document.getElementById('doctors-panel').style.display = 'none';
        renderRecords(STORES.patients);
    } else if (storeName === 'doctors') {
        document.getElementById('patients-panel').style.display = 'none';
        document.getElementById('doctors-panel').style.display = 'block';
        renderRecords(STORES.doctors);
    }
  };
  
  //  Password Generator Function 
  function generateAndDisplayPassword(e) {
    e.preventDefault();
    var isPatient = (e.target.id === 'p-gen-pass-btn');
    var inputId = isPatient ? 'p-password' : 'd-password';
    
    // Check if MedicalDB and the function are available
    if (window.MedicalDB && typeof window.MedicalDB.generatePassword === 'function') {
        var plainPassword = window.MedicalDB.generatePassword();
        document.getElementById(inputId).value = plainPassword;
    } else {
        alert('Error: Password generator not found.');
    }
  }

  // --- CRUD Logic (Using Promises and For Loops) ---

  function createNewUser(e) {
    e.preventDefault();
    var formId = e.target.id;
    var isPatient = (formId === 'add-patient-form');
    var storeName = isPatient ? STORES.patients : STORES.doctors;
    
    var plainPassword = sanitize(document.getElementById(isPatient ? 'p-password' : 'd-password').value);
    var name, email;
    var userData = {};

    if (!plainPassword) {
        return alert('Please generate a password for the new user.');
    }

    if (isPatient) {
        name = sanitize(document.getElementById('p-name').value);
        email = sanitize(document.getElementById('p-email').value);

        if (!name || !email) {
             return alert('Name and Email are required.');
        }

        // Mapping to IndexedDB.js structure 
        userData = { 
            Email: email,
            FirstName: getFirstName(name),
            LastName: getLastName(name),
            Password: plainPassword, // Pass the plain password 
            Address: sanitize(document.getElementById('p-address').value),
            Telephone: sanitize(document.getElementById('p-telephone').value),
            DOB: document.getElementById('p-dob').value,
            NHS: sanitize(document.getElementById('p-nhs').value)
        };
        
        if (!userData.FirstName || !userData.Email) {
             return alert('Please fill in all required fields.');
        }

    } else { // Doctor
        name = sanitize(document.getElementById('d-name').value);
        email = sanitize(document.getElementById('d-email').value);

        if (!name || !email) {
             return alert('Name and Email are required.');
        }
        
        // Mapping to IndexedDB.js structure 
        userData = { 
            Email: email,
            FirstName: getFirstName(name),
            LastName: getLastName(name),
            Password: plainPassword, // *** Pass the plain password ***
            Specialty: sanitize(document.getElementById('d-specialty').value),
            Title: sanitize(document.getElementById('d-title').value),
            Address: sanitize(document.getElementById('d-address').value),
            Telephone: sanitize(document.getElementById('d-telephone').value)
        };
        
        if (!userData.FirstName || !userData.Specialty) {
             return alert('Please fill in all required fields.');
        }
    }
    
    // Add operation (returns a Promise)
    // MedicalDB.add will handle the encryption
    window.MedicalDB.add(storeName, userData)
    .then(function() {
        e.target.reset(); // Clear form
        return renderRecords(storeName);
    })
    .catch(function(error) {
        // Check for unique constraint error
        if (error.name === 'ConstraintError') {
            alert('Failed to add record: An account with this email address ( ' + userData.Email + ' ) already exists.');
        } else {
            alert('Failed to add record: ' + (error.message || 'Check console.'));
        }
        console.error("Error adding record:", error);
    });
  }

  function deleteRecord(id, storeName) {
    if (!window.confirm('Delete record ' + id + ' from ' + storeName + '? This cannot be undone.')) {
        return;
    }
    
    // Cascade delete related data
    var cascadeDeletes = [];
    
    if (storeName === STORES.patients) {
        // Delete patient's appointments, prescriptions, and medical notes
        cascadeDeletes = [
            window.MedicalDB.getAll(window.MedicalDB.STORES.appointments),
            window.MedicalDB.getAll(window.MedicalDB.STORES.prescriptions),
            window.MedicalDB.getAll(window.MedicalDB.STORES.medical_notes)
        ];
    } else if (storeName === STORES.doctors) {
        // Delete doctor's appointments and medical notes
        cascadeDeletes = [
            window.MedicalDB.getAll(window.MedicalDB.STORES.appointments),
            window.MedicalDB.getAll(window.MedicalDB.STORES.medical_notes)
        ];
    }
    
    Promise.all(cascadeDeletes)
    .then(function(results) {
        var deletePromises = [];
        
        if (storeName === STORES.patients) {
            var appointments = results[0] || [];
            var prescriptions = results[1] || [];
            var notes = results[2] || [];
            
            // Delete related appointments
            appointments.forEach(function(appt) {
                if (appt.patientID === id) {
                    deletePromises.push(window.MedicalDB.delete(window.MedicalDB.STORES.appointments, appt.appointmentID));
                }
            });
            
            // Delete related prescriptions
            prescriptions.forEach(function(pres) {
                if (pres.patientID === id) {
                    deletePromises.push(window.MedicalDB.delete(window.MedicalDB.STORES.prescriptions, pres.requestID));
                }
            });
            
            // Delete related medical notes
            notes.forEach(function(note) {
                if (note.patientID === id) {
                    deletePromises.push(window.MedicalDB.delete(window.MedicalDB.STORES.medical_notes, note.noteID));
                }
            });
        } else if (storeName === STORES.doctors) {
            var appointments = results[0] || [];
            var notes = results[1] || [];
            
            // Delete related appointments
            appointments.forEach(function(appt) {
                if (appt.doctorID === id) {
                    deletePromises.push(window.MedicalDB.delete(window.MedicalDB.STORES.appointments, appt.appointmentID));
                }
            });
            
            // Delete related medical notes
            notes.forEach(function(note) {
                if (note.doctorID === id) {
                    deletePromises.push(window.MedicalDB.delete(window.MedicalDB.STORES.medical_notes, note.noteID));
                }
            });
        }
        
        return Promise.all(deletePromises);
    })
    .then(function() {
        // Finally delete the user record
        return window.MedicalDB.delete(storeName, id);
    })
    .then(function() {
        alert('User and all related data deleted successfully.');
        return renderRecords(storeName);
    })
    .catch(function(error) {
        alert('Failed to delete record: ' + (error.message || 'Check console.'));
        console.error("Error deleting record:", error);
    });
  }

  function renderRecords(storeName) {
    var listEl = document.getElementById(storeName + '-list');
    var fields = (storeName === STORES.patients) ? PATIENT_FIELDS : DOCTOR_FIELDS;
    var i, j;
    
    if (!listEl) return Promise.resolve();

    listEl.innerHTML = '<div style="text-align:center; padding: 20px;">Loading ' + storeName + '...</div>';

    return window.MedicalDB.getAll(storeName)
    .then(function(records) {
        listEl.innerHTML = ''; // Clear loading state
        
        // 1. Render Header Row 
        var headerHtml = '<div class="patient-item header">';
        // Loop through the first 5 fields for the column view
        var displayFields = ['FirstName', 'LastName', 'Email', 'Telephone', 'Address'];
        
        headerHtml += '<div>First Name</div>';
        headerHtml += '<div>Last Name</div>';
        headerHtml += '<div>Email</div>';
        headerHtml += '<div>Telephone</div>';
        headerHtml += '<div>Address</div>';
        
        headerHtml += '<div>Actions</div></div>'; // Add Actions column
        listEl.innerHTML += headerHtml;

        if (records.length === 0) {
            listEl.innerHTML += '<div style="padding: 10px; text-align: center; color: var(--muted);">No records found in the database.</div>';
            return;
        }

        // 2. Render Data Rows
        for (i = 0; i < records.length; i++) {
            var p = records[i];
            var row = document.createElement('div');
            var rowHtml = '';
            
            row.className = 'patient-item';
            
            // Loop through the display fields
            for (j = 0; j < displayFields.length; j++) {
                var fieldName = displayFields[j];
                var displayValue = p[fieldName] || 'N/A';
                rowHtml += '<div>' + escapeHtml(displayValue) + '</div>';
            }
            
            // Action Buttons
            rowHtml += '<div class="patient-actions">';
            rowHtml += '<button data-id="' + p.id + '" class="btn btn-sm btn-edit">Edit</button>';
            rowHtml += '<button data-id="' + p.id + '" class="btn btn-sm btn-delete">Delete</button>';
            rowHtml += '</div>';
            
            row.innerHTML = rowHtml;
            listEl.appendChild(row);
        }
        
        // 3. Attach Event Listeners to New Buttons
        var editButtons = listEl.getElementsByClassName('btn-edit');
        var deleteButtons = listEl.getElementsByClassName('btn-delete');
        
        for (i = 0; i < editButtons.length; i++) {
            editButtons[i].addEventListener('click', onEditClick);
        }
        for (i = 0; i < deleteButtons.length; i++) {
            deleteButtons[i].addEventListener('click', onDeleteClick);
        }
    })
    .catch(function(error) {
        listEl.innerHTML = '<div style="color: red; padding: 20px;">Error loading data. Check console.</div>';
        console.error("Error loading records:", error);
    });
  }

  // Event Handlers for Buttons

  function onEditClick(e) {
    var id = Number(e.currentTarget.getAttribute('data-id'));
    var storeName = document.getElementById('active-store').value;
    
    // Fetch the specific record
    window.MedicalDB.get(storeName, id)
    .then(function(record) {
        if (!record) {
            return alert('Record not found.');
        }
        
        // Decrypt password before handing it to the mock UI
        var decryptedPassword = window.MedicalDB.decryptAES(record.Password);
        
        // Show mock modal for editing
        showEditModal(record, decryptedPassword, storeName);
    })
    .catch(function(error) {
        alert('Failed to fetch record for editing: ' + (error.message || 'Check console.'));
        console.error("Error fetching record:", error);
    });
  }

  function onDeleteClick(e) {
    var id = Number(e.currentTarget.getAttribute('data-id'));
    var storeName = document.getElementById('active-store').value;
    deleteRecord(id, storeName);
  }

  // Edit Modal Functions

  function showEditModal(record, decryptedPassword, storeName) {
      var modal = document.getElementById('editModal');
      var fieldsContainer = document.getElementById('edit-fields-container');
      var fields = (storeName === STORES.patients) ? PATIENT_FIELDS : DOCTOR_FIELDS;
      var i;

      fieldsContainer.innerHTML = '';
      
      // Set hidden fields
      document.getElementById('edit-id').value = record.id;
      document.getElementById('edit-store').value = storeName;
      
      // Build form inputs dynamically
      for (i = 0; i < fields.length; i++) {
          var f = fields[i];
          var value = record[f.db] || '';
          
          if (f.db === 'Password') {
              value = decryptedPassword; // Show decrypted password for admin edit 
          }

          var inputHtml = 
            '<div class="form-row">' +
              '<label for="edit-' + f.db + '">' + f.label + '</label>' +
              '<input id="edit-' + f.db + '" name="' + f.db + '" type="' + f.type + '" value="' + escapeHtml(value) + '" ' + 
              (f.db === 'Email' ? 'readonly' : '') + // Prevent changing email
              '>' +
            '</div>';
          
          fieldsContainer.innerHTML += inputHtml;
      }

      modal.style.display = 'flex';
  }

  window.submitEdit = function() {
      var modal = document.getElementById('editModal');
      var storeName = document.getElementById('edit-store').value;
      var id = Number(document.getElementById('edit-id').value);
      var fields = (storeName === STORES.patients) ? PATIENT_FIELDS : DOCTOR_FIELDS;
      var i;
      var updatedRecord = { id: id }; // Start with the ID

      // Collect all edited fields 
      for (i = 0; i < fields.length; i++) {
          var f = fields[i];
          var inputEl = document.getElementById('edit-' + f.db);
          if (inputEl) {
              updatedRecord[f.db] = inputEl.value; // Get the plain text value
          }
      }
      
      // *** UPDATED: Get the original record to preserve encrypted pass if unchanged ***
      window.MedicalDB.get(storeName, id)
      .then(function(originalRecord) {
            var plainPasswordFromForm = document.getElementById('edit-Password').value;
            var originalDecryptedPassword = window.MedicalDB.decryptAES(originalRecord.Password);

            // If the password in the form is different from the original, use the new one.
            // Otherwise, put the original ENCRYPTED password back to avoid re-encrypting.
            if (plainPasswordFromForm !== originalDecryptedPassword) {
                updatedRecord.Password = plainPasswordFromForm; // Pass plain text to be encrypted by update()
            } else {
                updatedRecord.Password = originalRecord.Password; // Pass original encrypted pass
            }
            
            // Now call update
            return window.MedicalDB.update(storeName, updatedRecord);
      })
      .then(function() {
          alert('Record updated successfully!');
          modal.style.display = 'none';
          return renderRecords(storeName);
      })
      .catch(function(error) {
          alert('Failed to update record: ' + (error.message || 'Check console.'));
          console.error("Error updating record:", error);
      });
  };



  // --- AUTHENTICATION & SESSION ---
  
  let currentSession = null;
  let currentAdminData = null;

  function validateSessionAndLoadData() {
    if (!window.AppUtils || typeof window.AppUtils.getEncryptedSession !== 'function') {
      return redirectToLogin('Session utilities not found.');
    }
    
    currentSession = AppUtils.getEncryptedSession();

    if (!currentSession || currentSession.role !== 'admin' || !currentSession.id) {
      return redirectToLogin('No valid admin session found.');
    }

    if (!window.MedicalDB || typeof window.MedicalDB.init !== 'function') {
      return redirectToLogin('Database library not found.');
    }

    MedicalDB.init()
      .then(function() {
        return MedicalDB.get(MedicalDB.STORES.admins, currentSession.id);
      })
      .then(function(admin) {
        if (!admin) {
          return redirectToLogin('Session user (ID: ' + currentSession.id + ') not found in DB.');
        }
        
        currentAdminData = admin;
        console.log('Admin session validated:', currentSession);
        
        // Initial load - render patients by default
        renderRecords(STORES.patients);
      })
      .catch(function(err) {
        redirectToLogin('Database validation failed.', err);
      });
  }

  function redirectToLogin(message, error) {
    console.warn(message, error || '');
    if (window.AppUtils) AppUtils.clearSession();
    window.location.href = 'login.html';
  }

  // --- Initialization ---
  function init() {
    
    if (!window.MedicalDB) {
        console.error('MedicalDB not found. Please check script dependencies.');
        alert('Database core (MedicalDB) not loaded. Cannot start admin panel.');
        return;
    }
    
    // Validate session and load data
    validateSessionAndLoadData();

    // Bind forms (sync operation)
    document.getElementById('add-patient-form').addEventListener('submit', createNewUser);
    document.getElementById('add-doctor-form').addEventListener('submit', createNewUser);
    
    // Bind password generator buttons
    document.getElementById('p-gen-pass-btn').addEventListener('click', generateAndDisplayPassword);
    document.getElementById('d-gen-pass-btn').addEventListener('click', generateAndDisplayPassword);
  }

  document.addEventListener('DOMContentLoaded', init);
})();