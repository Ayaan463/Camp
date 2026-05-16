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
    initSheets();
    const data = JSON.parse(e.postData.contents);
    const action = data.action;
    const targetSheetName = data.sheetName || RECORDS_SHEET;
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(targetSheetName);

    if (!sheet) {
       return buildResponse({ error: "Sheet not found" }, 400);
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
    initSheets();
    const action = e.parameter.action;
    const targetSheetName = e.parameter.sheetName || RECORDS_SHEET;
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(targetSheetName);
    
    if (!sheet) {
       return buildResponse({ error: "Sheet not found" }, 400);
    }

    if (action === "fetchData") {
      const data = sheet.getDataRange().getValues();
      const headers = data[0];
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
  // Use getLastRow and getLastColumn to be robust against empty columns on the left
  const lastRow = Math.max(sheet.getLastRow(), 1);
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const dataRange = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = dataRange[0] || [];
  
  const normalizeString = str => String(str || "").trim().toLowerCase();
  const normalizeHeader = h => normalizeString(h).replace(/\s+/g, "");
  
  const normalizedHeaders = headers.map(normalizeHeader);
  const employeeIdIndex = normalizedHeaders.indexOf("employeeid");
  const slNoIndex = normalizedHeaders.indexOf("slno");
  const fullNameIndex = normalizedHeaders.indexOf("fullname");
  
  let rowIndexToUpdate = -1;
  
  // Create a normalized payload for easier property matching
  const normalizedPayload = {};
  for (let key in payload) {
    if (payload.hasOwnProperty(key)) {
      normalizedPayload[normalizeHeader(key)] = payload[key];
    }
  }
  
  // 1. Try to find by SlNo (Highest Priority)
  if (slNoIndex > -1 && normalizedPayload["slno"]) {
    const targetSlNo = normalizeString(normalizedPayload["slno"]);
    for (let i = 1; i < dataRange.length; i++) {
      if (normalizeString(dataRange[i][slNoIndex]) === targetSlNo) {
        rowIndexToUpdate = i + 1;
        break;
      }
    }
  }

  // 2. If not found, try EmployeeID
  if (rowIndexToUpdate === -1 && employeeIdIndex > -1 && normalizedPayload["employeeid"]) {
    const targetId = normalizeString(normalizedPayload["employeeid"]);
    for (let i = 1; i < dataRange.length; i++) {
      if (normalizeString(dataRange[i][employeeIdIndex]) === targetId) {
        rowIndexToUpdate = i + 1;
        break;
      }
    }
  }

  // 3. If not found, try FullName
  if (rowIndexToUpdate === -1 && fullNameIndex > -1 && normalizedPayload["fullname"]) {
    const targetName = normalizeString(normalizedPayload["fullname"]);
    for (let i = 1; i < dataRange.length; i++) {
      if (normalizeString(dataRange[i][fullNameIndex]) === targetName) {
        rowIndexToUpdate = i + 1;
        break;
      }
    }
  }
  
  normalizedPayload["timestamp"] = new Date().toISOString();
  
  if (rowIndexToUpdate > -1) {
    // Smart merge for updating existing row
    const existingRow = dataRange[rowIndexToUpdate - 1]; // dataRange is 0-indexed
    const newRow = existingRow.map((existingVal, index) => {
      const headerNorm = normalizedHeaders[index];
      if (normalizedPayload.hasOwnProperty(headerNorm)) {
        return normalizedPayload[headerNorm];
      }
      return existingVal;
    });
    
    sheet.getRange(rowIndexToUpdate, 1, 1, newRow.length).setValues([newRow]);
    return buildResponse({ success: true, message: "Row updated partially" }, 200);
  } else {
    // Add new row
    const rowData = headers.map((_, index) => {
      const headerNorm = normalizedHeaders[index];
      return normalizedPayload.hasOwnProperty(headerNorm) ? normalizedPayload[headerNorm] : "";
    });
    sheet.appendRow(rowData);
    return buildResponse({ success: true, message: "Row added" }, 200);
  }
}

function buildResponse(content, code) {
  const output = ContentService.createTextOutput(JSON.stringify(content));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}
