const SCRIPT_VERSION = "2.0";
const RECORDS_SHEET = "MedicalRecords";
const USERS_SHEET = "SystemUsers";

function initSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. Initialize Medical Records
  let recordsSheet = ss.getSheetByName(RECORDS_SHEET);
  if (!recordsSheet) {
    recordsSheet = ss.insertSheet(RECORDS_SHEET);
  }
  const recordsHeaders = [
    "EmployeeID", "FullName", "Email", "UpdatedBy", 
    "BloodTest", "UrineTest", "SputumTest", "StoolTest", "AudiometryRightEar", "AudiometryLeftEar", "Deaf", "Spirometry", 
    "ECG", "Xray", "VisionLeftEye", "VisionRightEye", "ColorBlindness", "Vaccine", "Height", "Weight", "BP", "Pulse", "DoctorConsultation", "Timestamp", "SlNo", "Department", "Age", "Gender"
  ];
  setupHeaders(recordsSheet, recordsHeaders);

  // 2. Initialize System Users
  let usersSheet = ss.getSheetByName(USERS_SHEET);
  if (!usersSheet) {
    usersSheet = ss.insertSheet(USERS_SHEET);
  }
  const usersHeaders = [
    "EmployeeID", "FullName", "Email", "Role", "Timestamp"
  ];
  setupHeaders(usersSheet, usersHeaders);
}

function setupHeaders(sheet, headers) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  
  if (currentHeaders.length === 0 || currentHeaders[0] === "") {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  } else {
    // Automatically append any missing headers (like Pulse)
    const missingHeaders = headers.filter(h => !currentHeaders.includes(h));
    if (missingHeaders.length > 0) {
      sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
      sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setFontWeight("bold");
    }
  }
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action;
    const targetSheetName = data.sheetName || RECORDS_SHEET;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(targetSheetName);

    if (!sheet) {
      initSheets();
      sheet = ss.getSheetByName(targetSheetName);
      if (!sheet) {
        return buildResponse({ error: "Sheet not found" }, 400);
      }
    }

    if (action === "addRow" || action === "updateRow") {
      return handleSaveRow(sheet, data.payload);
    } else {
      return buildResponse({ error: "Invalid action" }, 400);
    }
  } catch (error) {
    return buildResponse({ error: error.message }, 500);
  }
}

function doGet(e) {
  try {
    const action = e.parameter.action;
    const targetSheetName = e.parameter.sheetName || RECORDS_SHEET;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(targetSheetName);
    
    if (!sheet) {
      initSheets();
      sheet = ss.getSheetByName(targetSheetName);
      if (!sheet) {
        return buildResponse({ error: "Sheet not found" }, 400);
      }
    }

    if (action === "fetchData") {
      const data = sheet.getDataRange().getValues();
      const headers = data[0] || [];
      const rows = data.slice(1);
      
      const json = rows.map(row => {
        const obj = {};
        headers.forEach((header, index) => {
          obj[header] = row[index] !== undefined ? row[index] : "";
        });
        return obj;
      });
      
      return buildResponse({ data: json }, 200);
    } else {
      return buildResponse({ error: "Invalid GET action" }, 400);
    }
  } catch (error) {
    return buildResponse({ error: error.message }, 500);
  }
}

function handleSaveRow(sheet, payload) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const dataRange = sheet.getDataRange().getValues();
    const headers = dataRange[0] || [];
    
    const normalizeString = str => String(str || "").trim().toLowerCase();
    const normalizeHeader = h => normalizeString(h).replace(/\s+/g, "");
    
    const normalizedHeaders = headers.map(normalizeHeader);
    const employeeIdIndex = normalizedHeaders.indexOf("employeeid");
    const slNoIndex = normalizedHeaders.indexOf("slno");
    
    let rowIndexToUpdate = -1;
    
    const normalizedPayload = {};
    for (let key in payload) {
      if (payload.hasOwnProperty(key)) {
        normalizedPayload[normalizeHeader(key)] = payload[key];
      }
    }
    
    // Check and dynamically add missing headers
    const missingKeys = Object.keys(normalizedPayload).filter(key => 
      key !== "timestamp" && !normalizedHeaders.includes(key)
    );

    if (missingKeys.length > 0) {
      const lastCol = headers.length;
      const headerMap = {};
      for (let originalKey in payload) {
        headerMap[normalizeHeader(originalKey)] = originalKey;
      }
      
      const newHeaderNames = missingKeys.map(k => headerMap[k] || k);
      sheet.getRange(1, lastCol + 1, 1, newHeaderNames.length).setValues([newHeaderNames]);
      sheet.getRange(1, lastCol + 1, 1, newHeaderNames.length).setFontWeight("bold");
      
      newHeaderNames.forEach(h => {
        headers.push(h);
        normalizedHeaders.push(normalizeHeader(h));
      });
    }
    
    const targetEmployeeId = normalizedPayload["employeeid"] ? normalizeString(normalizedPayload["employeeid"]) : "";
    const targetSlNo = normalizedPayload["slno"] ? normalizeString(normalizedPayload["slno"]) : "";

    // 1. Primary Lookup: Search by unique EmployeeID
    if (employeeIdIndex > -1 && targetEmployeeId) {
      for (let i = 1; i < dataRange.length; i++) {
        if (normalizeString(dataRange[i][employeeIdIndex]) === targetEmployeeId) {
          rowIndexToUpdate = i + 1;
          break;
        }
      }
    }

    // 2. Secondary Lookup Fallback: Search by SlNo (only if not found by EmployeeID)
    if (rowIndexToUpdate === -1 && slNoIndex > -1 && targetSlNo) {
      for (let i = 1; i < dataRange.length; i++) {
        const rowEmployeeId = employeeIdIndex > -1 ? normalizeString(dataRange[i][employeeIdIndex]) : "";
        // Only match by SlNo if the row has no EmployeeID or it matches our target ID
        if (normalizeString(dataRange[i][slNoIndex]) === targetSlNo) {
          if (!rowEmployeeId || rowEmployeeId === targetEmployeeId) {
            rowIndexToUpdate = i + 1;
            break;
          }
        }
      }
    }

    // Log exact payload reaching backend and selected row
    console.log("handleSaveRow payload reaching backend:", JSON.stringify(payload));
    if (rowIndexToUpdate > -1) {
      console.log("Row selected for update:", rowIndexToUpdate, "for EmployeeID:", targetEmployeeId);
    } else {
      console.log("No matching row found. Appending new record.");
    }
    
    normalizedPayload["timestamp"] = new Date().toISOString();
    
    if (rowIndexToUpdate > -1) {
      const existingRow = dataRange[rowIndexToUpdate - 1];
      const newRow = existingRow.map((existingVal, index) => {
        const headerNorm = normalizedHeaders[index];
        if (normalizedPayload.hasOwnProperty(headerNorm)) {
          return normalizedPayload[headerNorm];
        }
        return existingVal;
      });
      
      // If header count increased, pad the row with empty strings
      while (newRow.length < headers.length) {
        newRow.push("");
      }
      
      sheet.getRange(rowIndexToUpdate, 1, 1, newRow.length).setValues([newRow]);
      return buildResponse({ success: true, message: "Row updated partially" }, 200);
    } else {
      const rowData = headers.map((_, index) => {
        const headerNorm = normalizedHeaders[index];
        return normalizedPayload.hasOwnProperty(headerNorm) ? normalizedPayload[headerNorm] : "";
      });
      sheet.appendRow(rowData);
      return buildResponse({ success: true, message: "Row added" }, 200);
    }
  } finally {
    lock.releaseLock();
  }
}

function buildResponse(content, code) {
  const output = ContentService.createTextOutput(JSON.stringify(content));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}
