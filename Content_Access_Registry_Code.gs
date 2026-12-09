// Google Apps Script backend for Content_Access_Registry & Access Requests
const ACCESS_SHEET_NAME = "Content_Access_Registry";

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(ACCESS_SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(ACCESS_SHEET_NAME);
      sheet.appendRow(["Timestamp", "Name", "Phone", "Content Name", "Slug", "Status", "PIN"]);
    }

    if (data.type === "content_access") {
      sheet.appendRow([
        new Date(),
        data.name || "",
        String(data.phone || ""),
        data.contentName || "",
        data.slug || "",
        "Pending",
        ""
      ]);
      return ContentService.createTextOutput(JSON.stringify({ ok: true, status: "Pending" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const phone = String(params.phone || "").trim();
    const pin = String(params.pin || "").trim();
    const slug = String(params.slug || "").trim();

    if (params.action === "verify_pin") {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sheet = ss.getSheetByName(ACCESS_SHEET_NAME);
      if (!sheet) {
        return ContentService.createTextOutput(JSON.stringify({ valid: false, message: "Registry not found." }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      const rows = sheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const rowPhone = String(rows[i][2] || "").replace(/\D/g, "");
        const rowSlug = String(rows[i][4] || "").trim();
        const rowStatus = String(rows[i][5] || "").trim().toLowerCase();
        const rowPin = String(rows[i][6] || "").trim();

        const cleanPhone = phone.replace(/\D/g, "");
        if (rowPhone === cleanPhone && rowPin === pin && rowStatus === "approved" && (!slug || !rowSlug || rowSlug === slug)) {
          return ContentService.createTextOutput(JSON.stringify({ valid: true }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }

      return ContentService.createTextOutput(JSON.stringify({ valid: false, message: "Invalid Phone, PIN, or access not approved yet." }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ valid: false, message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
