// ============================================================
// ami aamir bolchi — Content_Access_Registry Apps Script
// Columns:
// A: SL. No | B: Name | C: Phone No. | D: Timestamp
// E: Content Name | F: Reference No. | G: Status | H: PIN
// ============================================================

const REGISTRY_SHEET_NAME = "Content_Access_Registry";
const SPREADSHEET_ID = ""; // আলাদা Sheet হলে তার ID বসাও; একই ফাইলে ট্যাব হলে ফাঁকা রাখো

function getRegistrySheet() {
  const ss = SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();

  let sheet = ss.getSheetByName(REGISTRY_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(REGISTRY_SHEET_NAME);
    sheet.appendRow([
      "SL. No",
      "Name",
      "Phone No.",
      "Timestamp",
      "Content Name",
      "Reference No.",
      "Status",
      "PIN"
    ]);
  }
  return sheet;
}

function normalizePhone(val) {
  return String(val || "").replace(/\D+/g, "").trim();
}

function formatIstNow() {
  return Utilities.formatDate(new Date(), "Asia/Kolkata", "dd/MM/yyyy HH:mm:ss");
}

function sendJson(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// 1. Access Request সেভ করা (Name, Phone No., Content Name -> Pending)
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    if (data.type !== "content_access") {
      return sendJson({ ok: false, message: "Unsupported request type" });
    }

    const name = String(data.name || "").trim();
    const phone = String(data.phone || "").trim();
    const contentName = String(data.contentName || data.title || data.slug || "").trim();

    if (!name || !phone || !contentName) {
      return sendJson({
        ok: false,
        message: "Name, Phone No., and Content Name are required"
      });
    }

    const sheet = getRegistrySheet();
    const lastRow = sheet.getLastRow();
    const slNo = lastRow >= 2 ? lastRow : 1;

    sheet.appendRow([
      slNo,
      name,
      "'" + phone,
      formatIstNow(),
      contentName,
      "'" + phone,
      "Pending",
      ""
    ]);

    return sendJson({
      ok: true,
      slNo: slNo,
      referenceNo: phone,
      status: "Pending",
      contentName: contentName
    });
  } catch (err) {
    return sendJson({ ok: false, error: err.message });
  }
}

// 2. Phone No., PIN এবং Status ভেরিফাই করা
function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    const action = String(p.action || "").trim();

    if (action !== "verify_access") {
      return sendJson({ ok: true, service: "Content_Access_Registry API ready" });
    }

    const phone = normalizePhone(params.phone);
    const pin = String(p.pin || "").trim();
    const contentName = String(p.contentName || params.slug || "").trim().toLowerCase();

    if (!phone || !pin) {
      return sendJson({
        allowed: false,
        reason: "missing_input",
        message: "Phone No. and PIN are required"
      });
    }

    const sheet = getRegistrySheet();
    const values = sheet.getDataRange().getValues();

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const rowName = String(row[1] || "").trim();
      const rowPhone = normalizePhone(row[2]);
      const rowContent = String(row[4] || "").trim();
      const rowRef = normalizePhone(row[5]);
      const rowStatus = String(row[6] || "").trim().toLowerCase();
      const rowPin = String(row[7] || "").trim();

      const phoneMatched = (rowPhone === phone || rowRef === phone);
      const contentMatched =
        !contentName ||
        !rowContent ||
        rowContent.toLowerCase() === contentName ||
        rowContent.toLowerCase().includes(contentName);
      const isApproved = (rowStatus === "approved" || rowStatus === "yes");

      if (phoneMatched && contentMatched && isApproved && rowPin && rowPin === pin) {
        return sendJson({
          allowed: true,
          name: rowName,
          contentName: rowContent
        });
      }
    }

    return sendJson({
      allowed: false,
      reason: "denied",
      message: "Access is Pending approval or Phone No. / PIN does not match"
    });
  } catch (err) {
    return sendJson({ allowed: false, error: err.message });
  }
}
