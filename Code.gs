const SCRIPT_VERSION = "3.1";
const RECORDS_SHEET = "MedicalRecords";
const USERS_SHEET = "SystemUsers";

var debugLogs = [];
function debugLog(msg) {
  debugLogs.push(msg);
  console.log(msg);
}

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
    "ECG", "Xray", "VisionLeftEye", "VisionRightEye", "ColorBlindness", "Vaccine", "Height", "Weight", "BP", "Pulse", "DoctorConsultation", "Timestamp", "SlNo", "Department", "Age", "Gender", "EDTA", "Clotted"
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
    const missingHeaders = headers.filter(h => !currentHeaders.includes(h));
    if (missingHeaders.length > 0) {
      sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
      sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setFontWeight("bold");
    }
  }
}

// Generates a stable and unique version key representing sheet contents
function getSheetVersion(sheet) {
  const cache = CacheService.getScriptCache();
  const cachedVer = cache.get("last_modified_" + sheet.getName());
  if (cachedVer) return cachedVer;
  
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return "empty-1";
  
  const lastRowData = sheet.getRange(lastRow, 1, 1, Math.min(sheet.getLastColumn(), 30)).getValues()[0];
  const verString = lastRow + "-" + (lastRowData.join("|").substring(0, 100).replace(/\s+/g, ""));
  return verString;
}

// Inverted index for O(1) row lookups cached in CacheService
function getEmployeeIndex(sheet) {
  const sheetName = sheet.getName();
  const cache = CacheService.getScriptCache();
  const cacheKey = "index_" + sheetName;
  const cached = cache.get(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch(e) {}
  }
  
  const indexMap = {};
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const dataRange = sheet.getDataRange().getValues();
    const headers = dataRange[0] || [];
    const normalizeString = function(str) { return String(str || "").trim().toLowerCase(); };
    const normalizeHeader = function(h) { return normalizeString(h).replace(/\s+/g, ""); };
    const empIdColIdx = headers.map(normalizeHeader).indexOf("employeeid");
    
    if (empIdColIdx > -1) {
      for (let i = 1; i < dataRange.length; i++) {
        const empId = normalizeString(dataRange[i][empIdColIdx]);
        if (empId) {
          indexMap[empId] = i + 1;
        }
      }
    }
  }
  
  try {
    cache.put(cacheKey, JSON.stringify(indexMap), 600);
  } catch(e) {
    console.warn("Index cache limit exceeded:", e.message);
  }
  return indexMap;
}

// Efficient row lookups using CacheService index and targeted columns
function findRowIndex(sheet, employeeId, slNo, headers, normalizedHeaders) {
  const normalizeString = function(str) { return String(str || "").trim().toLowerCase(); };
  const empIdColIdx = normalizedHeaders.indexOf("employeeid");
  const slNoColIdx = normalizedHeaders.indexOf("slno");
  
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    debugLog("Sheet has no data rows.");
    return -1;
  }

  debugLog("findRowIndex targetEmployeeId: '" + employeeId + "', targetSlNo: '" + slNo + "'");

  const indexMap = getEmployeeIndex(sheet);
  const normalizedEmpId = employeeId ? normalizeString(employeeId) : "";

  if (normalizedEmpId && indexMap[normalizedEmpId] !== undefined) {
    const cachedIdx = indexMap[normalizedEmpId];
    debugLog("Found EmployeeID '" + employeeId + "' in indexMap pointing to row " + cachedIdx);
    
    // Verify cached row index is correct
    if (cachedIdx >= 2 && cachedIdx <= lastRow && empIdColIdx > -1) {
      const checkVal = sheet.getRange(cachedIdx, empIdColIdx + 1).getValue();
      if (normalizeString(checkVal) === normalizedEmpId) {
        debugLog("Verified cached row " + cachedIdx + " contains EmployeeID '" + checkVal + "'");
        return cachedIdx;
      } else {
        debugLog("Cache STALE! Row " + cachedIdx + " actually contains EmployeeID '" + checkVal + "'. Invalidating cache.");
        const cache = CacheService.getScriptCache();
        cache.remove("index_" + sheet.getName());
      }
    }
  }

  // Fallback 1: Column-scan for EmployeeID
  if (empIdColIdx > -1 && employeeId) {
    debugLog("Performing column scan for EmployeeID '" + employeeId + "'...");
    const empIds = sheet.getRange(2, empIdColIdx + 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < empIds.length; i++) {
      if (normalizeString(empIds[i][0]) === normalizedEmpId) {
        const foundRow = i + 2;
        debugLog("Found EmployeeID match in column scan at row " + foundRow);
        return foundRow;
      }
    }
  }

  // Fallback 2: Column-scan for SlNo
  if (slNoColIdx > -1 && slNo) {
    debugLog("Performing column scan for SlNo '" + slNo + "'...");
    const slNoNorm = normalizeString(slNo);
    const slNos = sheet.getRange(2, slNoColIdx + 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < slNos.length; i++) {
      if (normalizeString(slNos[i][0]) === slNoNorm) {
        const foundRow = i + 2;
        debugLog("Found SlNo match in column scan at row " + foundRow);
        return foundRow;
      }
    }
  }

  debugLog("No row found matching EmployeeID '" + employeeId + "' or SlNo '" + slNo + "'");
  return -1;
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
    return buildResponse({ error: error.message, logs: debugLogs }, 500);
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
    } else if (action === "fetchMetadata") {
      const total = Math.max(0, sheet.getLastRow() - 1);
      const lastModified = getSheetVersion(sheet);
      return buildResponse({ data: { lastModified: lastModified, total: total } }, 200);
    } else if (action === "fetchRecord") {
      const employeeId = e.parameter.employeeId;
      if (!employeeId) return buildResponse({ error: "Missing employeeId" }, 400);
      
      const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0] || [];
      const normalizeString = function(str) { return String(str || "").trim().toLowerCase(); };
      const normalizeHeader = function(h) { return normalizeString(h).replace(/\s+/g, ""); };
      const normalizedHeaders = headers.map(normalizeHeader);
      
      const rowIndex = findRowIndex(sheet, employeeId, "", headers, normalizedHeaders);
      if (rowIndex > -1) {
        const row = sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0];
        const obj = {};
        headers.forEach((header, index) => {
          obj[header] = row[index] !== undefined ? row[index] : "";
        });
        return buildResponse({ data: obj }, 200);
      } else {
        return buildResponse({ data: null }, 200);
      }
    } else {
      return buildResponse({ error: "Invalid GET action" }, 400);
    }
  } catch (error) {
    return buildResponse({ error: error.message }, 500);
  }
}

function handleSaveRow(sheet, payload) {
  debugLog("=== handleSaveRow Start ===");
  debugLog("Payload received: " + JSON.stringify(payload));

  const lock = LockService.getDocumentLock();
  try {
    lock.waitLock(10000);

    const lastCol = Math.max(sheet.getLastColumn(), 1);
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0] || [];
    
    const normalizeString = str => String(str || "").trim().toLowerCase();
    const normalizeHeader = h => normalizeString(h).replace(/\s+/g, "");
    
    const normalizedHeaders = headers.map(normalizeHeader);
    
    const normalizedPayload = {};
    for (let key in payload) {
      if (payload.hasOwnProperty(key)) {
        normalizedPayload[normalizeHeader(key)] = payload[key];
      }
    }
    
    // Dynamically append any missing headers
    const missingKeys = Object.keys(normalizedPayload).filter(key => 
      key !== "timestamp" && !normalizedHeaders.includes(key)
    );

    if (missingKeys.length > 0) {
      const headerMap = {};
      for (let originalKey in payload) {
        headerMap[normalizeHeader(originalKey)] = originalKey;
      }
      
      const newHeaderNames = missingKeys.map(k => headerMap[k] || k);
      debugLog("Appending missing headers: " + JSON.stringify(newHeaderNames));
      sheet.getRange(1, lastCol + 1, 1, newHeaderNames.length).setValues([newHeaderNames]);
      sheet.getRange(1, lastCol + 1, 1, newHeaderNames.length).setFontWeight("bold");
      
      newHeaderNames.forEach(h => {
        headers.push(h);
        normalizedHeaders.push(normalizeHeader(h));
      });
    }
    
    const targetEmployeeId = normalizedPayload["employeeid"] ? normalizeString(normalizedPayload["employeeid"]) : "";
    const targetSlNo = normalizedPayload["slno"] ? normalizeString(normalizedPayload["slno"]) : "";

    debugLog("targetEmployeeId: '" + targetEmployeeId + "', targetSlNo: '" + targetSlNo + "'");

    const rowIndexToUpdate = findRowIndex(sheet, targetEmployeeId, targetSlNo, headers, normalizedHeaders);
    debugLog("Result rowIndexToUpdate: " + rowIndexToUpdate);
    
    normalizedPayload["timestamp"] = new Date().toISOString();
    
    const cache = CacheService.getScriptCache();
    cache.remove("index_" + sheet.getName());
    const newVersion = new Date().getTime().toString(36) + "-" + Math.random().toString(36).substring(2, 5);
    cache.put("last_modified_" + sheet.getName(), newVersion, 21600);

    if (rowIndexToUpdate > -1) {
      const existingRow = sheet.getRange(rowIndexToUpdate, 1, 1, headers.length).getValues()[0] || [];
      debugLog("Existing row data: " + JSON.stringify(existingRow));

      const newRow = existingRow.map((existingVal, index) => {
        const headerNorm = normalizedHeaders[index];
        if (normalizedPayload.hasOwnProperty(headerNorm)) {
          return normalizedPayload[headerNorm];
        }
        return existingVal;
      });
      
      while (newRow.length < headers.length) {
        newRow.push("");
      }
      
      debugLog("Updated row data to write: " + JSON.stringify(newRow));
      sheet.getRange(rowIndexToUpdate, 1, 1, newRow.length).setValues([newRow]);
      
      debugLog("=== handleSaveRow Success (Update) ===");
      return buildResponse({ success: true, message: "Row updated partially", logs: debugLogs }, 200);
    } else {
      const rowData = headers.map((_, index) => {
        const headerNorm = normalizedHeaders[index];
        return normalizedPayload.hasOwnProperty(headerNorm) ? normalizedPayload[headerNorm] : "";
      });
      debugLog("Adding new row: " + JSON.stringify(rowData));
      sheet.appendRow(rowData);
      
      debugLog("=== handleSaveRow Success (Add) ===");
      return buildResponse({ success: true, message: "Row added", logs: debugLogs }, 200);
    }
  } catch (error) {
    debugLog("Error in handleSaveRow: " + error.message);
    return buildResponse({ error: error.message, logs: debugLogs }, 500);
  } finally {
    lock.releaseLock();
  }
}

function buildResponse(content, code) {
  const output = ContentService.createTextOutput(JSON.stringify(content));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}
