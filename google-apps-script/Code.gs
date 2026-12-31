var ATTEMPTS_SHEET = "Attempts";
var ANSWERS_SHEET = "Answers";
var TOPICS_SHEET = "Topic Analysis";
var COMPARISONS_SHEET = "Comparisons";
var DASHBOARD_SHEET = "Dashboard";
var TRACKER_ID_PROPERTY = "UNLOCK_QUIZ_TRACKER_SPREADSHEET_ID";
var MAX_REQUEST_LENGTH = 180000;

function setupTracker() {
  var properties = PropertiesService.getScriptProperties();
  var spreadsheetId = properties.getProperty(TRACKER_ID_PROPERTY);
  var spreadsheet = spreadsheetId
    ? SpreadsheetApp.openById(spreadsheetId)
    : SpreadsheetApp.create("English Adventure — Private Student Progress");

  if (!spreadsheetId) {
    properties.setProperty(TRACKER_ID_PROPERTY, spreadsheet.getId());
  }

  var attempts = createDataSheet(spreadsheet, ATTEMPTS_SHEET, [
    "Submitted at", "Student number", "Student name", "Question set",
    "Score", "Total", "Percentage", "Attempt ID"
  ]);
  var answers = createDataSheet(spreadsheet, ANSWERS_SHEET, [
    "Submitted at", "Student number", "Student name", "Question set",
    "Question number", "Unit", "Skill", "Topic", "Question",
    "Student answer", "Correct answer", "Incorrect (1 = yes)", "Learning note"
  ]);
  var comparisons = createDataSheet(spreadsheet, COMPARISONS_SHEET, [
    "Submitted at", "Student number", "Student name", "Previous set",
    "Previous score", "Previous percentage", "New set", "New score",
    "New percentage", "Change (percentage points)"
  ]);
  attempts.getRange("B:B").setNumberFormat("@");
  answers.getRange("B:B").setNumberFormat("@");
  comparisons.getRange("B:B").setNumberFormat("@");
  createAnalysisSheet(spreadsheet);
  createDashboardSheet(spreadsheet);

  Logger.log("Private progress spreadsheet: " + spreadsheet.getUrl());
  return spreadsheet.getUrl();
}

function doPost(event) {
  var lock;
  try {
    if (!event || !event.postData || !event.postData.contents) {
      throw new Error("A progress report is required.");
    }
    if (event.postData.contents.length > MAX_REQUEST_LENGTH) {
      throw new Error("The progress report is too large.");
    }

    var report = JSON.parse(event.postData.contents);
    validateReport(report);
    var spreadsheetId = PropertiesService.getScriptProperties().getProperty(TRACKER_ID_PROPERTY);
    if (!spreadsheetId) {
      throw new Error("Run setupTracker before accepting reports.");
    }

    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    var spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    var attempts = spreadsheet.getSheetByName(ATTEMPTS_SHEET);
    var answers = spreadsheet.getSheetByName(ANSWERS_SHEET);
    var comparisons = spreadsheet.getSheetByName(COMPARISONS_SHEET);
    if (!attempts || !answers || !comparisons) {
      throw new Error("The progress sheets are incomplete. Run setupTracker again.");
    }

    var previous = findPreviousAttempt(attempts, report.student.id, report.attemptId);
    var submittedAt = new Date(report.submittedAt);
    var percentage = report.score / report.total;

    attempts.appendRow([
      submittedAt,
      safeCell(report.student.id, 40),
      safeCell(report.student.name, 60),
      safeCell(report.quizSet, 100),
      report.score,
      report.total,
      percentage,
      safeCell(report.attemptId, 100)
    ]);

    var answerRows = report.answers.map(function(answer) {
      return [
        submittedAt,
        safeCell(report.student.id, 40),
        safeCell(report.student.name, 60),
        safeCell(report.quizSet, 100),
        answer.number,
        safeCell(answer.unit, 40),
        safeCell(answer.skill, 40),
        safeCell(answer.topic, 120),
        safeCell(answer.question, 600),
        safeCell(answer.selectedAnswer, 250),
        safeCell(answer.correctAnswer, 250),
        answer.correct ? 0 : 1,
        safeCell(answer.explanation, 600)
      ];
    });
    answers.getRange(answers.getLastRow() + 1, 1, answerRows.length, answerRows[0].length)
      .setValues(answerRows);

    if (previous) {
      comparisons.appendRow([
        submittedAt,
        safeCell(report.student.id, 40),
        safeCell(report.student.name, 60),
        previous[3],
        previous[4],
        previous[6],
        safeCell(report.quizSet, 100),
        report.score,
        percentage,
        percentage - previous[6]
      ]);
    }

    return jsonResponse({ ok: true, attemptId: report.attemptId });
  } catch (error) {
    console.error(error);
    return jsonResponse({ ok: false, message: error.message });
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}

function validateReport(report) {
  if (!report || typeof report !== "object") throw new Error("Invalid report.");
  if (!report.attemptId || String(report.attemptId).length > 100) throw new Error("Invalid attempt ID.");
  if (!report.student || !report.student.name || !report.student.id) throw new Error("Student name and number are required.");
  if (String(report.student.name).trim().length > 60 || String(report.student.id).trim().length > 40) {
    throw new Error("Student details are too long.");
  }
  if (!report.quizSet || String(report.quizSet).length > 100) throw new Error("Invalid question set.");
  if (!Number.isInteger(report.total) || report.total < 1 || report.total > 200) throw new Error("Invalid question total.");
  if (!Number.isInteger(report.score) || report.score < 0 || report.score > report.total) throw new Error("Invalid score.");
  if (!Array.isArray(report.answers) || report.answers.length !== report.total) {
    throw new Error("Every question response is required.");
  }
  report.answers.forEach(function(answer, index) {
    if (!answer || answer.number !== index + 1 || typeof answer.correct !== "boolean") {
      throw new Error("Invalid answer record.");
    }
    ["unit", "skill", "topic", "question", "selectedAnswer", "correctAnswer", "explanation"].forEach(function(field) {
      if (typeof answer[field] !== "string") throw new Error("Invalid answer details.");
    });
  });
  if (!report.submittedAt || isNaN(Date.parse(report.submittedAt))) throw new Error("Invalid submission time.");
}

function findPreviousAttempt(sheet, studentId, attemptId) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var records = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  var safeStudentId = safeCell(studentId, 40);
  for (var index = records.length - 1; index >= 0; index--) {
    if (String(records[index][7]) === String(attemptId)) {
      throw new Error("This attempt was already recorded.");
    }
    if (String(records[index][1]) === safeStudentId) return records[index];
  }
  return null;
}

function createDataSheet(spreadsheet, name, headers) {
  var sheet = spreadsheet.getSheetByName(name);
  if (!sheet && name === ATTEMPTS_SHEET && spreadsheet.getSheets().length === 1 &&
      spreadsheet.getSheets()[0].getName() === "Sheet1") {
    sheet = spreadsheet.getSheets()[0];
    sheet.setName(name);
  }
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight("bold")
    .setBackground("#174f5b")
    .setFontColor("#ffffff");
  return sheet;
}

function createAnalysisSheet(spreadsheet) {
  var sheet = createDataSheet(spreadsheet, TOPICS_SHEET, [
    "Unit", "Skill", "Topic", "Responses", "Incorrect", "Error rate"
  ]);
  sheet.getRange("A2").setFormula(
    `=IFERROR(QUERY(Answers!F2:M,"select F,G,H,count(I),sum(L),sum(L)/count(I) where F is not null group by F,G,H order by sum(L) desc label F 'Unit', G 'Skill', H 'Topic', count(I) 'Responses', sum(L) 'Incorrect', sum(L)/count(I) 'Error rate'",0),"")`
  );
  sheet.getRange("F:F").setNumberFormat("0.0%");
}

function createDashboardSheet(spreadsheet) {
  var sheet = createDataSheet(spreadsheet, DASHBOARD_SHEET, ["Progress overview", "Value"]);
  sheet.getRange("A2:B5").setValues([
    ["Completed quiz attempts", ""],
    ["Unique students", ""],
    ["Incorrect answers recorded", ""],
    ["How to find class-wide problem topics", "Open Topic Analysis and sort by Error rate."]
  ]);
  sheet.getRange("B2").setFormula("=COUNTA(Attempts!A2:A)");
  sheet.getRange("B3").setFormula('=IFERROR(COUNTA(UNIQUE(FILTER(Attempts!B2:B,Attempts!B2:B<>""))),0)');
  sheet.getRange("B4").setFormula("=SUM(Answers!L2:L)");
  sheet.setColumnWidth(1, 270);
  sheet.setColumnWidth(2, 360);
}

function safeCell(value, maxLength) {
  var text = String(value == null ? "" : value).trim().slice(0, maxLength);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
