/*
 * Language switch for the therapist app (Arabic by default, English optional).
 * Only index.html opts in (<html data-i18n>). The patient page, the PDF and WhatsApp messages stay Arabic.
 * T(text) returns the English text when English is on; anything not in the list stays as written.
 */
(function () {
  'use strict';
  const KEY = 'support.lang';
  const active = document.documentElement.hasAttribute('data-i18n');
  let lang = 'ar';
  try { if (active && localStorage.getItem(KEY) === 'en') lang = 'en'; } catch (e) { /* ignore */ }
  let suspended = 0;

  const PAIRS = [
    ['عرض التفاصيل', 'View details'], ['مسودة', 'Draft'], ['فيديو', 'Video'], ['التفاصيل', 'Details'], ['مضاف', 'Added'],
    ['إضافة', 'Add'], ['ما في تمارين', 'No exercises'], ['تمرين واحد', '1 exercise'], ['تمرينين', '2 exercises'],
    ['تمارين', 'exercises'], ['تمرين', 'exercises'],
    ['إضافة تمرين جديد لـ', 'Add a new exercise for'], ['إضافة تمرين جديد', 'Add a new exercise'],
    ['لسا ما في تمارين لـ', 'No exercises yet for'], ['لسا ما ضفت تمارين', 'You haven\'t added exercises yet'],
    ['ضيف تمارينك بأسمائك، واختار صورة أو فيديو من جهازك.', 'Add your own exercises and pick a photo or video from your device.'],
    ['إضافة تمرين', 'Add exercise'], ['نتائج البحث', 'Search results'], ['تمرين يطابق «', 'exercises match “'],
    ['ما لقينا تمرين بهالاسم', 'No exercise with that name'], ['جرّب كلمة ثانية، أو بالإنجليزي.', 'Try another word, or in Arabic.'],
    ['كل التمارين', 'All exercises'], ['مقسمة حسب المفصل', 'Grouped by joint'], ['مكتبتك فاضية', 'Your library is empty'],
    ['انضاف:', 'Added:'], ['ما اخترت تمارين', 'No exercises selected'], ['تم اختيار تمرين واحد', '1 exercise selected'],
    ['تم اختيار تمرينين', '2 exercises selected'], ['تم اختيار', 'Selected'], ['اختار تمارين من الشارت', 'Pick exercises from the chart'],
    ['،', ','],
    ['طريقة العمل مكتوبة تلقائياً من الفيديو (مسودة). راجعها، وعدّل إذا لزم، واضغط «تعديل» ← «حفظ» عشان تعتمدها.', 'The steps were written automatically from the video (draft). Review them, edit if needed, then tap “Edit” → “Save” to approve.'],
    ['هاي القيم الافتراضية، وبتقدر تعدلها بعد ما تضيف التمرين.', 'These are the default values; you can change them after adding the exercise.'],
    ['تعديل', 'Edit'], ['شيل من البرنامج', 'Remove from program'], ['إضافة للبرنامج', 'Add to program'],
    ['زيادة', 'Increase'], ['إنقاص', 'Decrease'], ['لفوق', 'Move up'], ['لتحت', 'Move down'], ['حذف', 'Delete'],
    ['الجولات', 'Sets'], ['التكرارات', 'Reps'], ['التثبيت (ث)', 'Hold (s)'], ['الراحة (ث)', 'Rest (s)'],
    ['كم مرة باليوم', 'Times per day'], ['الجهة', 'Side'],
    ['ملاحظة خاصة بالتمرين (اختياري)، مثلاً: بدون ألم', 'Note for this exercise (optional), e.g. pain-free range'],
    ['اكتب الإرشاد', 'Write the instruction'], ['شيل الإرشاد', 'Remove instruction'],
    ['إرشاد خاص لهاد المريض', 'Custom instruction for this patient'], ['تعديل القائمة', 'Edit list'],
    ['مثلاً: ثلج لمدة 10 دقايق', 'e.g. Ice for 10 minutes'], ['قائمة الإرشادات', 'Instructions list'],
    ['القائمة فاضية.', 'The list is empty.'], ['إرشاد جديد', 'New instruction'],
    ['هاي الخيارات اللي بتطلعلك بكل برنامج.', 'These options appear in every program.'],
    ['بتنحفظ على الموقع وبتطلع بكل أجهزتك.', 'They are saved to the website and show on all your devices.'],
    ['بتنحفظ على هاد الجهاز (اربط «نشر على الموقع» عشان تطلع بكل الأجهزة).', 'Saved on this device (connect “Publish to website” to see them on all devices).'],
    ['إلغاء', 'Cancel'], ['حفظ', 'Save'],
    ['انحفظت القائمة على هاد الجهاز', 'List saved on this device'], ['جاري حفظ الإرشادات على الموقع…', 'Saving instructions to the website…'],
    ['انحفظت الإرشادات على الموقع ✓', 'Instructions saved to the website ✓'],
    ['انحفظت على هاد الجهاز، بس ما قدرنا ننشرها هلأ. جرّب بعدين', 'Saved on this device, but couldn\'t publish now. Try later'],
    ['لسا ما اخترت تمارين', 'No exercises selected yet'], ['ارجع للشارت واختار تمارين للمريض.', 'Go back to the chart and pick exercises for the patient.'],
    ['اختيار تمارين', 'Pick exercises'], ['استخدام', 'Use'], ['حذف القالب', 'Delete template'],
    ['«استخدام» بيضيف تمارين القالب مع إعداداتها للبرنامج الحالي. القوالب محفوظة على هاد الجهاز بس.', '“Use” adds the template\'s exercises with their settings to the current program. Templates are saved on this device only.'],
    ['ما في قوالب محفوظة', 'No saved templates'],
    ['اختار تمارين، وبعدين من شاشة المراجعة اكبس «حفظ كقالب».', 'Pick exercises, then tap “Save as template” on the review screen.'],
    ['القوالب المحفوظة', 'Saved templates'], ['اختار تمارين أول', 'Pick exercises first'], ['حفظ كقالب', 'Save as template'],
    ['اسم القالب', 'Template name'], ['مثلاً: برنامج ركبة بعد العملية', 'e.g. Post-op knee program'], ['رح ينحفظ', 'This will save'],
    ['تمارين مع إعداداتها (بدون اسم المريض).', 'exercises with their settings (without the patient\'s name).'],
    ['كل تمارينك منشورة على الموقع ✓', 'All your exercises are on the website ✓'], ['جاري النشر على الموقع…', 'Publishing to the website…'],
    ['انتشر، بس في فيديو كبير', 'Published, but one video is too big'], ['الفيديو تبع «', 'The video of “'], ['» أكبر من', '” is larger than'],
    ['MB، فما انرفع (باقي التمرين انتشر). صغّره بسكربت الشعار، أو ارفعه على يوتيوب Unlisted وحط الرابط بالتمرين.', 'MB, so it wasn\'t uploaded (the rest of the exercise was). Compress it, or upload it to YouTube as Unlisted and add the link to the exercise.'],
    ['تمام', 'OK'], ['انتشر على الموقع ✓ بيظهر بكل الأجهزة خلال دقيقة أو دقيقتين', 'Published ✓ It will show on all devices within a minute or two'],
    ['مفتاح GitHub منتهي أو غلط. افتح «نشر على الموقع» وحط مفتاح جديد', 'The GitHub token is expired or wrong. Open “Publish to website” and add a new token'],
    ['المفتاح ما إله صلاحية على المستودع. شوف خطوات المفتاح', 'The token has no access to the repository. See the token steps'],
    ['ما زبط النشر (تأكد من الإنترنت). التمارين محفوظة على جهازك وبتقدر تنشرها بعدين', 'Publishing failed (check the internet). Your exercises are saved on this device and you can publish later'],
    ['من الكمبيوتر أو الموبايل افتح', 'On a computer or phone open'], ['(وانت داخل على حسابك).', '(signed in to your account).'],
    [': اكتب أي اسم، مثلاً', ': type any name, e.g.'], [': اختار أطول مدة (مثلاً سنة).', ': choose the longest period (e.g. a year).'],
    [': اختار', ': choose'], ['وبعدين اختار', 'then choose'], ['انزل لتحت واضغط', 'Scroll down and tap'],
    ['، وانسخ المفتاح (بيبلش بـ', ', and copy the token (it starts with'], [') وحطه هون.', ') and paste it here.'],
    ['نشر على الموقع', 'Publish to website'], ['النشر بيشتغل لما تفتح البرنامج من موقعك على GitHub.', 'Publishing works when you open the app from your GitHub website.'],
    ['لما تنشر تمارينك على الموقع، بتطلع', 'When you publish your exercises, they appear'], ['بكل أجهزتك', 'on all your devices'],
    ['(موبايل، كمبيوتر…) وللمرضى مع الصور والفيديوهات، وبتصير روابط المرضى', '(phone, computer…) and for patients with photos and videos, and patient links become'],
    ['أقصر', 'shorter'],
    ['بتحتاج «مفتاح» من GitHub مرة وحدة بس، عشان البرنامج يقدر يحفظ على موقعك:', 'You need a GitHub “token” once, so the app can save to your website:'],
    ['المفتاح', 'Token'],
    ['المفتاح بينحفظ على هاد الجهاز بس، وما بينكتب بالموقع. على كل جهاز بدك تنشر منه، حط نفس المفتاح.', 'The token is kept on this device only and is never written to the website. Add the same token on each device you publish from.'],
    ['ربط البرنامج بموقعك', 'Connect the app to your website'], ['حفظ وتجربة', 'Save and test'], ['حذف تمرين', 'Delete exercise'],
    ['في', 'There are'], ['تغييرات على هاد الجهاز لسا مش على الموقع:', 'changes on this device not yet on the website:'],
    ['كل تمارينك منشورة على الموقع ✓ وبتطلع بكل الأجهزة.', 'All your exercises are on the website ✓ and show on all devices.'],
    ['مربوط مع', 'Connected to'], ['. لما تحفظ تمرين، بينشر تلقائياً. بعد النشر الموقع بيتحدث خلال دقيقة أو دقيقتين.', '. Saving an exercise publishes it automatically; the website updates within a minute or two.'],
    ['تغيير أو شيل المفتاح من هاد الجهاز', 'Change or remove the token on this device'], ['إغلاق', 'Close'], ['نشر الآن', 'Publish now'],
    ['اكتب اسم المريض أول', 'Enter the patient\'s name first'], ['جاري تجهيز ملف الـ PDF…', 'Preparing the PDF…'],
    ['صفحة', 'page'], ['صفحتين', 'pages'], ['صفحات', 'pages'], ['مشاركة على واتساب', 'Share on WhatsApp'],
    ['تنزيل الملف', 'Download file'], ['تنزيل الملف وفتح واتساب', 'Download file and open WhatsApp'], ['معاينة الملف', 'Preview file'],
    ['بتفتح قائمة المشاركة، اختار واتساب وبعدين المريض.', 'The share menu opens; choose WhatsApp, then the patient.'],
    ['على الكمبيوتر: بينزل الملف وبيفتح واتساب برسالة جاهزة، وبعدين اسحب الملف للمحادثة.', 'On a computer: the file downloads and WhatsApp opens with a ready message; then drag the file into the chat.'],
    ['ملف الـ PDF جاهز', 'PDF ready'], ['صار خطأ بتجهيز الملف، جرّب مرة ثانية', 'Something went wrong preparing the file, try again'],
    ['الرابط أطول لأن فيه', 'The link is longer because it has'], ['مش مثبتة على الموقع.', 'not on the website.'],
    ['انشرها على الموقع', 'Publish them'], ['صفحة تمارين', 'Exercise page for'], ['تمارين · الرابط فيه البرنامج كامل', 'exercises · the link holds the whole program'],
    ['إرسال على واتساب', 'Send on WhatsApp'], ['نسخ الرابط', 'Copy link'], ['معاينة صفحة المريض', 'Preview patient page'],
    ['رح تنفتح محادثة المريض مباشرة.', 'The patient\'s chat opens directly.'], ['بيفتح واتساب برسالة جاهزة، واختار المريض.', 'WhatsApp opens with a ready message; choose the patient.'],
    ['رابط المريض جاهز', 'Patient link ready'], ['برنامج جديد', 'New program'],
    ['رح تنمسح كل التمارين المختارة وبيانات المريض. متأكد؟', 'All selected exercises and patient details will be cleared. Are you sure?'],
    ['نعم، ابدأ من جديد', 'Yes, start over'],
    ['المتصفح ما بيسمح بالحفظ (جرّب تطلع من وضع التصفح الخفي)', 'The browser doesn\'t allow saving (try leaving private mode)'],
    ['جاري تحميل التمرين…', 'Loading exercise…'], ['ما لقينا التمرين', 'Exercise not found'], ['المفصل *', 'Joint *'],
    ['اسم التمرين بالعربي *', 'Exercise name in Arabic *'], ['مثلاً: رفع الرجل وهي مستقيمة', 'e.g. رفع الرجل وهي مستقيمة'],
    ['الاسم بالإنجليزي', 'English name'], ['(اختياري)', '(optional)'], ['طريقة العمل', 'How to do it'],
    ['(كل خطوة بسطر، اختياري)', '(one step per line, optional)'], ['الفيديو والصورة', 'Video and photo'], ['أو رابط يوتيوب', 'or a YouTube link'],
    ['فيديو يوتيوب (Unlisted) بيطلع للمريض جوّا صفحة الرابط. الفيديو المرفوع من جهازك بتبعته للمريض على واتساب مع البرنامج.', 'A YouTube (Unlisted) video plays inside the patient\'s link page. A video from your device is sent to the patient on WhatsApp with the program.'],
    ['القيم الافتراضية', 'Default values'], ['حفظ التعديلات', 'Save changes'], ['حفظ التمرين', 'Save exercise'],
    ['تعديل التمرين', 'Edit exercise'], ['تمرين جديد', 'New exercise'], ['تغيير', 'Change'], ['شيل', 'Remove'],
    ['فيديو ·', 'Video ·'], ['كبير، الأفضل تضغطه', 'large, better compress it'], ['فيديو التمرين', 'Exercise video'],
    ['صوّر أو اختار من المعرض', 'Record or pick from gallery'], ['صورة مأخوذة من الفيديو', 'Photo taken from the video'],
    ['صورة', 'Photo'], ['صورة التمرين', 'Exercise photo'], ['إذا ما اخترت، بناخد صورة من الفيديو', 'If none, we take a frame from the video'],
    ['بتطلع بالـ PDF', 'Shown in the PDF'], ['اختار المفصل', 'Choose the joint'], ['اكتب اسم التمرين', 'Enter the exercise name'],
    ['رابط يوتيوب مش صحيح', 'Invalid YouTube link'], ['جاري حفظ التمرين…', 'Saving exercise…'], ['انحفظت التعديلات', 'Changes saved'],
    ['انضاف التمرين', 'Exercise added'], ['على هاد الجهاز. انشره على الموقع عشان يطلع بكل الأجهزة', 'on this device. Publish it to see it on all devices'],
    ['ما في مساحة كافية على الجهاز', 'Not enough space on the device'], ['ما قدرنا نحفظ التمرين، جرّب مرة ثانية', 'Couldn\'t save the exercise, try again'],
    ['· مستخدم', '· used'], ['اسم، خطوات، صورة وفيديو', 'Name, steps, photo and video'], ['رابط الموقع للمرضى', 'Website link for patients'],
    ['لسا مش محدد', 'Not set yet'], ['عشان تمارينك تطلع بكل الأجهزة', 'So your exercises show on all devices'],
    ['تغييرات لسا مش منشورة', 'changes not published yet'], ['كل تمارينك منشورة ✓', 'All your exercises are published ✓'],
    ['ملفات المرضى', 'Patient files'], ['ملفات · على هاد الجهاز بس', 'files · on this device only'],
    ['بيانات المرضى وبرامجهم', 'Patient details and their programs'], ['قوالب', 'templates'], ['ما في قوالب لسا', 'No templates yet'],
    ['نسخة احتياطية لمكتبتك', 'Back up your library'], ['تمارينك (', 'Your exercises ('],
    [') محفوظة على هاد الجهاز وهاد المتصفح بس. نزّل نسخة احتياطية كل فترة، وبتقدر ترجّعها على أي جهاز ثاني.', ') are saved on this device and browser only. Download a backup now and then; you can restore it on any device.'],
    ['تنزيل نسخة احتياطية', 'Download backup'], ['استرجاع من نسخة', 'Restore from backup'], ['مكتبتي', 'My library'],
    ['فيديو واحد', '1 video'], ['فيديوهات', 'videos'], ['من جهازك', 'from your device'],
    ['الفيديو المرفوع من جهازك ما بيدخل بالرابط. ابعته للمريض بنفس المحادثة:', 'Videos from your device can\'t go in the link. Send them in the same chat:'],
    ['ابعت فيديوهات التمارين للمريض بنفس المحادثة:', 'Send the exercise videos in the same chat:'], ['إرسال الفيديوهات', 'Send videos'],
    ['ما زبطت المشاركة. جرّب ترسلهم واحد واحد', 'Sharing failed. Try sending them one by one'],
    ['نزلوا الفيديوهات. اسحبهم لمحادثة واتساب', 'Videos downloaded. Drag them into the WhatsApp chat'],
    ['حذف التمرين', 'Delete exercise'], ['رح ينحذف «', 'This will delete “'],
    ['» من مكتبتك ومن الموقع مع الصورة والفيديو. الروابط اللي بعتّها للمرضى قبل بتضل تفتح، بس بدون هاد التمرين إذا كان منشور.', '” from your library and the website, with its photo and video. Links already sent still open, but without this exercise if it was published.'],
    ['نعم، احذف', 'Yes, delete'], ['انحذف التمرين', 'Exercise deleted'],
    ['اكتب رابط موقعك (مثلاً على GitHub Pages)', 'Enter your website link (e.g. on GitHub Pages)'], ['انحفظ رابط الموقع', 'Website link saved'],
    ['جاري تجربة المفتاح…', 'Testing the token…'], ['المفتاح غلط أو منتهي', 'The token is wrong or expired'],
    ['المفتاح ما إله صلاحية كتابة (Contents: Read and write)', 'The token has no write access (Contents: Read and write)'],
    ['المفتاح مش مربوط بمستودع الموقع. اختاره من Only select repositories', 'The token isn\'t linked to the website repository. Pick it under Only select repositories'],
    ['ما قدرنا نتصل، تأكد من الإنترنت', 'Couldn\'t connect, check the internet'], ['تم الربط ✓', 'Connected ✓'],
    ['جاري تجهيز النسخة الاحتياطية…', 'Preparing the backup…'], ['نزلت النسخة الاحتياطية', 'Backup downloaded'],
    ['ما زبط تجهيز النسخة', 'Couldn\'t prepare the backup'], ['رابط المريض لازم يفتح من موقعك العام', 'Patient links must open from your public website'],
    ['، مش من Claude. ارفع البرنامج على GitHub Pages مرة وحدة (خطوات بسيطة بالـ README)، وبعدين اكتب رابط الموقع هون.', ', not from Claude. Put the app on GitHub Pages once (simple steps in the README), then enter the website link here.'],
    ['رابط موقعك', 'Your website link'],
    ['المريض بيفتح صفحته من هاد الرابط بدون أي تسجيل، ويشوف تمارينه بس. واجهة المعالج ما بتنفتحله.', 'Patients open their page from this link without signing in and see only their exercises. The therapist screens stay closed to them.'],
    ['البرنامج مفتوح هلأ من موقع عام، فالرابط بيشتغل تلقائياً حتى لو تركت الخانة فاضية.', 'The app is open from a public website now, so links work even if you leave this empty.'],
    ['هاي نسخة تجريبية. عشان روابط المرضى تفتح عندهم بدون Claude، ارفع البرنامج على GitHub Pages و', 'This is a preview. For patient links to open without Claude, put the app on GitHub Pages and'],
    ['حط رابط الموقع', 'set the website link'], ['جاري الاسترجاع…', 'Restoring…'], ['ترجّع', 'Restored'],
    ['الملف مش نسخة احتياطية صحيحة', 'This file isn\'t a valid backup'],
    ['ذكر', 'Male'], ['أنثى', 'Female'], ['إرشاد واحد', '1 instruction'], ['إرشادات', 'instructions'], ['فاضي', 'Empty'], ['سنة', 'years'],
    ['ملف المريض:', 'Patient file:'], ['البرنامج بينحفظ بملفه تلقائياً', 'The program saves to their file automatically'],
    ['فتح الملف', 'Open file'], ['مريض مسجّل؟', 'Existing patient?'],
    ['اختاره من الملفات، أو بينفتحله ملف لحاله أول ما تبعت البرنامج', 'Pick them from the files, or a file is created when you send the program'],
    ['ما لقينا مريض بهاد الاسم', 'No patient found'], ['لسا ما في ملفات مرضى', 'No patient files yet'],
    ['اكبس «مريض جديد»، أو ابعت برنامج لمريض وبينفتحله ملف لحاله.', 'Tap “New patient”, or send a program and a file is created automatically.'],
    ['ما في برامج', 'No programs'], ['برنامج واحد', '1 program'], ['برنامجين', '2 programs'], ['برامج', 'programs'],
    ['ابحث بالاسم أو الرقم أو التشخيص', 'Search by name, phone or diagnosis'], ['مريض جديد', 'New patient'],
    ['وين بتنحفظ ملفات المرضى؟', 'Where are patient files kept?'],
    ['على هاد الجهاز وبهاد المتصفح بس، ورا رمز الدخول. ما بتنرفع على الموقع ولا بتوصل لحدا.', 'On this device and browser only, behind the PIN. They are never uploaded to the website or shared with anyone.'],
    ['إذا انمسحت بيانات المتصفح بتروح، فنزّل نسخة احتياطية كل فترة، وبتقدر ترجّعها على أي جهاز ثاني.', 'If the browser data is cleared they are lost, so download a backup now and then; you can restore it on any device.'],
    ['رقم التلفون', 'Phone'], ['الجنس', 'Gender'], ['العمر', 'Age'], ['التشخيص', 'Diagnosis'], ['مفتوح هلأ', 'Open now'],
    ['فتح وتعديل', 'Open & edit'], ['حذف البرنامج', 'Delete program'], ['ما في برامج محفوظة لهاد المريض لسا.', 'No saved programs for this patient yet.'],
    ['تعديل البيانات', 'Edit details'], ['برامج التمارين', 'Exercise programs'], ['حذف ملف المريض', 'Delete patient file'],
    ['كل المرضى', 'All patients'], ['اسم المريض', 'Patient name'], ['الاسم الكامل', 'Full name'],
    ['مثلاً: خشونة ركبة يمين، ألم أسفل الظهر', 'e.g. Right knee OA, low back pain'], ['تعديل بيانات المريض', 'Edit patient details'],
    ['انحفظ ملف', 'Saved file:'], ['في برنامج مفتوح', 'A program is open'],
    ['التمارين المختارة هلأ مش محفوظة بملف أي مريض، ورح تتبدل. متأكد؟', 'The selected exercises aren\'t saved in any patient file and will be replaced. Are you sure?'],
    ['نعم، كمّل', 'Yes, continue'], ['انفتح برنامج', 'Opened program:'], ['اختار تمارين لـ', 'Pick exercises for'], ['من الشارت', 'from the chart'],
    ['انحذف البرنامج', 'Program deleted'], ['حذف ملف', 'Delete file:'], ['رح ينحذف الملف وكل برامجه (', 'The file and all its programs ('],
    [') من هاد الجهاز. ما بترجع إلا من نسخة احتياطية. متأكد؟', ') will be deleted from this device. Only a backup can bring them back. Are you sure?'],
    ['انحذف الملف', 'File deleted'], ['نزلت النسخة الاحتياطية. خليها بمكان آمن، فيها بيانات المرضى', 'Backup downloaded. Keep it somewhere safe: it holds patient data'],
    ['ملفات', 'files'], ['كل الملفات موجودة أصلاً', 'All files already exist'], ['الملف مش نسخة احتياطية لملفات المرضى', 'This file isn\'t a patient files backup'],
    ['انحذف:', 'Removed:'], ['انحفظ القالب:', 'Template saved:'], ['انضاف', 'Added'], ['تمارين من «', 'exercises from “'],
    ['تمارين القالب موجودة أصلاً', 'The template\'s exercises are already added'], ['بلّشنا برنامج جديد', 'Started a new program'],
    ['انسخ الرابط', 'Link copied'], ['ما قدرنا ننسخ، جرّب مرة ثانية', 'Couldn\'t copy, try again'],
    ['ما زبطت المشاركة، نزّل الملف بدالها', 'Sharing failed, download the file instead'], ['نزل الملف. اسحبه لمحادثة واتساب', 'File downloaded. Drag it into the WhatsApp chat'],
    ['ما قدرنا نحمّل مكتبة التمارين', 'Couldn\'t load the exercise library'],
    ['الموقع لازم ينفتح من خلال الاستضافة (GitHub Pages) أو سيرفر محلي، مش بفتح الملف مباشرة. شوف README.', 'The site must be opened through hosting (GitHub Pages) or a local server, not as a file. See README.'],
    ['تأكد إن الملف data/exercises.json موجود وصيغته صحيحة.', 'Make sure data/exercises.json exists and is valid.'],
    ['الإسناد · وصف التمارين', 'SUPPORT · Exercise prescription'], ['واجهة المعالج', 'Therapist area'], ['أدخل الرمز للمتابعة', 'Enter the PIN to continue'],
    ['مسح', 'Clear'], ['مركز الإسناد للعلاج الطبيعي', 'SUPPORT Physiotherapy Center'], ['الإسناد', 'SUPPORT'], ['وصف التمارين', 'Exercise prescription'],
    ['بحث عن تمرين', 'Search exercises'], ['ابحث باسم التمرين (عربي أو English)', 'Search by exercise name (English or Arabic)'],
    ['مسح البحث', 'Clear search'], ['المرضى', 'Patients'], ['الوضع الليلي', 'Dark mode'], ['الوضع الصباحي', 'Light mode'],
    ['مكتبتي: القوالب والنسخة الاحتياطية', 'My library: templates and backup'], ['شارت الجسم', 'Body chart'], ['اتجاه الجسم', 'Body view'],
    ['من الأمام', 'Front'], ['من الخلف', 'Back'], ['قسم الأطفال', 'Kids section'], ['تمارين ممتعة للأبطال الصغار', 'Fun exercises for little heroes'],
    ['أهلاً بالأبطال الصغار!', 'Hello, little heroes!'], ['اختار القسم، وضيف تمارين ممتعة للطفل', 'Pick a section and add fun exercises for the child'],
    [' أقسام', ' sections'], ['جاهز تعبّيه بتمارينك', 'ready for your exercises'], ['فاضي، جاهز تعبّيه', 'Empty, ready to fill'], ['كل أقسام الأطفال', 'All kids sections'],
    ['لسا ما في تمارين بهاد القسم', 'No exercises in this section yet'], ['ضيف أول تمرين، وبيطلع هون للأطفال.', 'Add the first exercise and it shows here.'], ['الأطفال', 'Kids'], ['🎈 أو قسم الأطفال', '🎈 or kids section'], ['اكبس على المفصل لتشوف تمارينه', 'Tap a joint to see its exercises'],
    ['قائمة التمارين', 'Exercise list'], ['جاري تحميل التمارين…', 'Loading exercises…'], ['مراجعة البرنامج', 'Review program'],
    ['رجوع', 'Back'], ['إضافة تمارين', 'Add exercises'], ['بيانات المريض', 'Patient details'], ['الاسم الأول', 'First name'],
    ['التاريخ', 'Date'], ['رقم واتساب المريض', 'Patient\'s WhatsApp number'], ['(اختياري، ما بينحفظ بالرابط)', '(optional, not saved in the link)'],
    ['ملاحظة عامة من المعالج', 'General note from the therapist'],
    ['مثلاً: وقّف التمرين إذا صار في ألم، وراجعنا بعد أسبوعين.', 'e.g. Stop if it hurts, and come back in two weeks.'],
    ['التمارين المختارة', 'Selected exercises'], ['الإرشادات', 'Instructions'], ['(ثلج، حرارة… اختياري)', '(ice, heat… optional)'],
    ['القوالب', 'Templates'], ['إرسال PDF', 'Send PDF'], ['إرسال رابط', 'Send link'], ['جاري تجهيز الملف…', 'Preparing the file…'],
    ['حذف', 'Delete'], ['يمين', 'Right'], ['يسار', 'Left'], ['الجهتين', 'Both sides'], ['المصابة', 'Affected'], ['لا ينطبق', 'N/A'],
    ['الجهة اليمنى', 'Right side'], ['الجهة اليسرى', 'Left side'], ['الجهة المصابة', 'Affected side'],
    ['افتح الموقع من رابط https عشان يشتغل الرمز.', 'Open the site over https for the PIN to work.'], ['الرمز غلط، جرّب مرة ثانية', 'Wrong PIN, try again'],
    ['جاري الاتصال بالموقع…', 'Connecting to the website…'], ['جاري رفع «', 'Uploading “'], ['من', 'of'],
    ['جاري حفظ التغييرات على الموقع…', 'Saving changes to the website…'],
    ['استلقِ على ظهرك&#10;شدّ عضلة الفخذ&#10;ارفع الرجل وثبّت&#10;نزّلها ببطء', 'Lie on your back&#10;Tighten the thigh muscle&#10;Lift the leg and hold&#10;Lower it slowly'],
    ['بيانات الملف', 'File details'], ['مثلاً: خشونة ركبة يمين', 'e.g. right knee osteoarthritis'], ['مريض جديد؟', 'New patient?'],
    ['اختاره من الملفات، أو عبّي بياناته تحت واكبس «إضافة إلى ملفات المرضى»', 'Pick from patient files, or fill in the details below and tap “Add to patient files”'],
    ['إضافة إلى ملفات المرضى', 'Add to patient files'], ['انضاف ', 'Added '], ['انربط بملف ', 'Linked to '], [' لملفات المرضى ✓', ' in patient files ✓'],
    ['اختار المفصل،', 'Pick a joint,'], ['وابني برنامج المريض', 'and build the patient’s program'], ['مركز الإسناد للعلاج الطبيعي', 'SUPPORT Physiotherapy Center'],
    ['التشخيص', 'Diagnosis'], ['التمارين', 'Exercises'], ['كل التشخيصات', 'All diagnoses'], ['إضافة تمرين', 'Add exercise'], ['أضف الكل للبرنامج', 'Add all to program'],
    ['لسا ما في تمارين لهاد التشخيص', 'No exercises for this diagnosis yet'], ['اكبس «إضافة تمرين» واختار من التمارين الموجودة.', 'Tap “Add exercise” and pick from your library.'],
    ['فاضي', 'Empty'], ['انحفظت تمارين ', 'Saved exercises for '], ['انضافوا للبرنامج: ', 'Added to program: '], ['كلهم مضافين أصلاً', 'All already added'], ['حفظ', 'Save'],
    ['تعديل التشخيص', 'Edit diagnosis'], ['تشخيص جديد', 'New diagnosis'], ['اسم التشخيص بالإنجليزي', 'Diagnosis name (English)'], ['شرح بالعربي', 'Arabic description'],
    ['مثلاً: انزلاق غضروفي رقبي', 'e.g. short Arabic note'], ['انحفظ التشخيص ✓', 'Diagnosis saved ✓'], ['حذف التشخيص', 'Delete diagnosis'], ['متأكد بدك تحذف', 'Delete'],
    ['؟ التمارين نفسها ما بتنحذف من المكتبة.', '? The exercises stay in your library.'], ['انحذف ', 'Deleted '], ['إضافة تشخيص جديد', 'Add a new diagnosis'],
    ['اختار التشخيص أو اكتب جديد', 'Pick a diagnosis or type a new one'], ['ما لقينا هالتشخيص بالمحفوظات', 'Not in your saved diagnoses'], ['«', '“'],
    ['» تحت أي مفصل؟', '” — which joint?'], ['إضافة «', 'Add “'], ['» كتشخيص جديد', '” as a new diagnosis'], ['انحفظ «', 'Saved “'], ['» بتشخيصات ', '” in diagnoses of '],
    ['انحفظت التعديلات ✓', 'Changes saved ✓'], ['انضاف التمرين ✓', 'Exercise added ✓'],
    ['تمارين', 'exercises']
  ];
  const D = Object.create(null);
  PAIRS.forEach(([a, e]) => { if (!(a in D)) D[a] = e; });

  const AR_RUN = /[^<>"]*[؀-ۿ][^<>"]*/g;
  function look(s) {
    const k = s.trim();
    if (!k || !(k in D)) return null;
    return s.match(/^\s*/)[0] + D[k] + s.match(/\s*$/)[0];
  }
  function isEn() { return lang === 'en' && !suspended; }
  function T(s) {
    if (!isEn() || typeof s !== 'string') return s;
    const r = look(s);
    if (r != null) return r;
    return s.replace(AR_RUN, seg => { const x = look(seg); return x == null ? seg : x; });
  }

  /** Translate the static page (text and a few attributes). */
  function translateDom(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(n => { const x = look(n.nodeValue); if (x != null) n.nodeValue = x; });
    root.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(el => {
      ['placeholder', 'title', 'aria-label', 'alt'].forEach(a => {
        const v = el.getAttribute(a);
        if (v) { const x = look(v); if (x != null) el.setAttribute(a, x); }
      });
    });
  }

  function apply() {
    const btn = document.getElementById('langBtn');
    if (btn) {
      btn.textContent = lang === 'en' ? 'ع' : 'EN';
      btn.setAttribute('aria-label', lang === 'en' ? 'العربية' : 'English');
      btn.title = btn.getAttribute('aria-label');
    }
    if (lang !== 'en') return;
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    document.title = T(document.title);
    // Back/next chevrons point the other way in English.
    const back = document.querySelector('#i-back path'), next = document.querySelector('#i-next path');
    if (back && next) { const d = back.getAttribute('d'); back.setAttribute('d', next.getAttribute('d')); next.setAttribute('d', d); }
    translateDom(document.body);
  }

  function setLang(l) {
    try { localStorage.setItem(KEY, l); } catch (e) { /* ignore */ }
    location.reload();
  }
  document.addEventListener('click', e => {
    if (e.target.closest('#langBtn')) setLang(lang === 'en' ? 'ar' : 'en');
  });

  /** Run fn with Arabic forced (for the PDF, which the patient reads). */
  async function arabic(fn) {
    suspended++;
    try { return await fn(); } finally { suspended--; }
  }

  window.I18N = { lang, T, isEn, arabic, translateDom };
  if (active) apply();
})();
