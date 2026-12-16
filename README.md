# FixAgain AI

A campus maintenance tracker with a bilingual text matcher, a complaint assistant and student-verified repairs. A new fault can link to a verified repair from the last 30 days. The full version runs locally with Python and SQLite. The self-contained browser edition runs on GitHub Pages.

## Ask FixAgain

Click the bottom-right chat button. Try these messages.

- `#1022 ka status kya hai?` reads the latest status visible to your current profile.
- `Hostel A room 205 fan kharab hai` prepares a draft. Review the location, category and description before submission.
- `स्टेटस #१०२२` checks the report in Hindi.
- `Repeat issues` lists linked cases. `Verify repair` lists cases ready to review.

The assistant uses local rules and live report data. It needs no API key. It does not generate general answers or submit, close or delete reports by itself. The complaint classifier is separate from the chatbot. Code is in web/chat.js. If Node.js is available run `node tests/chat.test.cjs` for 12 chatbot checks.

## Share a working demo on GitHub Pages

1. Extract the archive first. Open [GitHub's new repository form](https://github.com/new), name the repository **FixAgain-AI** and select the intended visibility. GitHub Free supports Pages from public repositories. Do not upload real student records.
2. From the empty repository choose **uploading an existing file**, or use **Add file → Upload files**. Drag the files and folders *inside* FixAgain-AI into the upload area. Confirm docs/index.html and README.md are at the top level of the repository as docs/index.html and README.md. Commit the changes.
3. Under **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then **main**, **/docs**, **Save**. Use the published URL that GitHub displays. The format is https://YOUR-USERNAME.github.io/FixAgain-AI/.
4. The GitHub Pages demo stores separate practice data per browser. For shared student and staff state on one laptop use the Python server. An independent private hosted copy uses its own account and database.
5. After editing the source run `python build_demo.py` and commit docs/index.html again.

Reference links: [GitHub file uploads](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) and [Pages configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Quick start in Hinglish

1. ZIP ko pehle **Extract All** karo. Folder ke andar **Quick-Demo.html** ko Chrome ya Edge mein open karo. Is demo ko Python ya internet ki zarurat nahi hai. Browser storage aur Python database alag hain.
2. Full project ke liye Windows par Python 3.10+ (SQLite ke saath) install hona chahiye. **Start-Windows.bat** double-click karo. Agar Python nahi mila, launcher practice demo kholega.
3. Terminal se bhi chala sakte ho. Windows par `py -3 run.py`, Mac/Linux par `python3 run.py`. No pip install, API key, Node or MySQL required. Browser automatic khulega. Nahi khule to terminal ka address kholo. Default http://127.0.0.1:8765/ hai. Terminal open rakho. Stop karne ke liye Ctrl+C.
4. Python app mein Student ya Admin sample button choose karo. Apna student account banane ke liye **Create student account** use karo. Registered student ko admin view ke liye avatar se sign out karna hai. Practice accounts demo mode mein khule hain. Real details mat daalna.

## Two-minute demo

- As Aman, notice the cooler report in Hostel A. Click the initials in the header, switch to Riya and click Report an issue. Enter "No cold water", Hostel A, Ground floor, Water cooler and "thanda paani nahi aa raha".
- Check for matches. Join #1022. A second work order is avoided. The prior repair is #1001.
- Choose Admin. Open the cooler, click Start work, enter "Replaced thermostat and checked cooling", then Send for verification.
- Switch to Student (Aman). Open the same report and click Verify repair. If the problem remains, choose Still broken and give a reason to reopen.
- After verification, submit the same issue again. The new report links to #1022. Check Insights, then Admin for CSV export.
- Optional dictation depends on browser support, microphone permission and sometimes an internet connection. Text entry and the classifier work offline. The photo picker compresses one JPEG, PNG or WebP image to a JPEG. Use only non-sensitive equipment photos.

## Data and access

The quick demo uses fictional profiles and IndexedDB in this browser. Use Account > Restore sample data for a fresh practice run. Browser data may be cleared, restricted or isolated for local HTML files. Use the Python edition for reliable local persistence.

The Python app stores demo records under data/demo.sqlite3. It binds to 127.0.0.1 for classroom use. To start a separate, blank local database with no demo switching, set the environment variable FIXAGAIN_ADMIN_PASSWORD to a private value of 10+ characters before launching run.py. Use admin@campus.local and that password. The first launch creates data/campus.sqlite3. Further launches with the variable set reuse this database and its original password. Unsetting the variable selects the sample database. Register students through the sign-in screen. Use a separate browser profile for simultaneous accounts and refresh to sync. Never publish the demo server or include data/ when sharing code.

## Source guide

- run.py handles HTTP, sessions and static files. service.py validates permissions and workflow changes.
- schema.sql defines users, reports, history and follows. Reports carry a nullable link to a verified prior repair.
- ml/examples.json holds 108 handwritten examples. ml/matcher.py implements word and character trigram TF-IDF with one-nearest-neighbour classification. The score is cosine similarity to an example, not a probability. Under 0.23, the system abstains. Location, equipment and the confirmed category control matching.
- web/app.js supplies the interface. web/demo.js implements local practice mode. Edit web/data.json for buildings and equipment. Run python build_demo.py after source edits to refresh the single-file demo.
- Run `python -m unittest discover -s tests -v` from this directory for the 18 checks. Run `python -X utf8 -m ml.evaluate` for a small language check. See evidence/ for captured results. Use python3 in place of python if necessary.

The 22 reports and all profiles are illustrative. The 30-day policy is a design choice. The app flags observed recurrence and does not predict future hardware failures. It has no institutional login or production hosting. For a campus pilot, use unique unit IDs, approved authentication, access review and a data retention plan.

DM Sans and Lucide license notices are provided in web/fonts/OFL.txt and web/LUCIDE-LICENSE.txt.
