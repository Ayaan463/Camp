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
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const dataRange = sheet.getDataRange().getValues();
  
  const employeeIdIndex = headers.indexOf("EmployeeID");
  const slNoIndex = headers.indexOf("SlNo");
  let rowIndexToUpdate = -1;
  
  // Find if record already exists (for deduplication / updating)
  for (let i = 1; i < dataRange.length; i++) {
    let match = false;
    
    if (employeeIdIndex > -1 && payload.EmployeeID && String(dataRange[i][employeeIdIndex] || "").trim().toLowerCase() === String(payload.EmployeeID || "").trim().toLowerCase()) {
      match = true;
    } else if (slNoIndex > -1 && payload.SlNo && String(dataRange[i][slNoIndex] || "").trim().toLowerCase() === String(payload.SlNo || "").trim().toLowerCase()) {
      match = true;
    }
    
    if (match) {
      rowIndexToUpdate = i + 1; // +1 because rows are 1-indexed in GAS
      break;
    }
  }
  
  payload.Timestamp = new Date().toISOString();
  
  if (rowIndexToUpdate > -1) {
    // Smart merge for updating existing row
    const existingRow = dataRange[rowIndexToUpdate - 1]; // dataRange is 0-indexed
    const newRow = existingRow.map((existingVal, index) => {
      const header = headers[index];
      if (payload.hasOwnProperty(header)) {
        return payload[header];
      }
      return existingVal;
    });
    
    sheet.getRange(rowIndexToUpdate, 1, 1, newRow.length).setValues([newRow]);
    return buildResponse({ success: true, message: "Row updated partially" }, 200);
  } else {
    // Add new row
    const rowData = headers.map(header => {
      return payload.hasOwnProperty(header) ? payload[header] : "";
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
