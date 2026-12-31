# English Adventure

Public ESL quiz for Mohamud Jama's students. Unlock 3 includes a mixed review,
full grammar question banks for Units 1–8, Unit 7 Fashion practice, and a
separate Unlock 3 B1 CEFR vocabulary library for Units 1–8. It contains 414
words with English and Arabic definitions and 80 supplied example sentences.
Before each vocabulary question, students see both definitions and a clue;
after answering, they see the correct word and full bilingual explanation.
Each practice
question shows a short learning tip in English and Arabic before the student
answers, then feedback and an explanation in both languages afterward.
The uploaded project contains vocabulary practice only; it does not include the
Reading, Writing, Listening, or Speaking question materials.

## Private progress tracker setup

The tracker stores quiz attempts, every selected answer, the unit/skill/topic,
and the previous-attempt comparison in a Google Sheet created in the teacher's
Google Drive. The spreadsheet is private by default. Only the owner and people
the owner deliberately shares it with can view the records.

The Apps Script web app accepts submissions only; it does not provide a way to
read the spreadsheet. Students do not need Google accounts. Because the quiz is
public, anyone can send submissions to the endpoint, so fabricated records are
possible; the endpoint cannot read or expose the spreadsheet. Do not share the
spreadsheet itself publicly.

1. Sign in to the Google account that should own the records and create a new
   Apps Script project at <https://script.google.com/>.
2. Replace the starter code with `google-apps-script/Code.gs`.
3. Select `setupTracker` in the function menu and click **Run**. Authorize the
   script. Open the execution log to find the newly created private spreadsheet.
   Running setup again reuses that spreadsheet.
4. Choose **Deploy → New deployment → Web app**. Set **Execute as** to your
   account and **Who has access** to **Anyone**, then deploy. This exposes only
   the submission endpoint, not the sheet's contents.
5. Copy the deployed web-app URL and provide it to the quiz maintainer so it can
   be added to the `progress-tracker-url` meta tag in `index.html`.

The spreadsheet creates five tabs:

- **Dashboard**: attempt, student, and incorrect-answer totals.
- **Attempts**: one row for each completed quiz set.
- **Answers**: one row per question, including selected/correct answers and the
  topic and skill, for finding student and class-wide gaps.
- **Topic Analysis**: response totals and error rates grouped by unit, skill,
  and topic.
- **Comparisons**: each student's score and percentage-point change from their
  previous completed quiz set.

Names, university numbers, answer choices, and scores are educational records.
Keep the spreadsheet private and share it only with authorized people.
