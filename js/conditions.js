/* Common conditions per joint (shown in the «التشخيص» tab of each joint).
   The exercises for each condition are chosen by the therapist in the app. */
window.SUPPORT_CONDITIONS = {
  neck: [
    ['mechanical-neck-pain', 'Mechanical neck pain', 'ألم رقبة ميكانيكي'],
    ['cervicogenic-headache', 'Cervicogenic headache', 'صداع منشأه الرقبة'],
    ['cervical-disc-herniation', 'Cervical disc herniation', 'انزلاق غضروفي رقبي'],
    ['cervical-radiculopathy', 'Cervical radiculopathy', 'ضغط على عصب رقبي (تنميل باليد)'],
    ['cervical-spondylosis', 'Cervical spondylosis', 'خشونة الفقرات الرقبية'],
    ['whiplash', 'Whiplash-associated disorder', 'إصابة الرقبة الارتدادية (حوادث)'],
    ['forward-head-posture', 'Forward head posture (Text neck)', 'تقدّم الرأس للأمام'],
    ['acute-torticollis', 'Acute torticollis', 'تشنج الرقبة الحاد']
  ],
  shoulder: [
    ['rotator-cuff-tendinopathy', 'Rotator cuff tendinopathy', 'التهاب أوتار الكتف'],
    ['subacromial-pain', 'Subacromial pain syndrome (Impingement)', 'انحشار الكتف'],
    ['frozen-shoulder', 'Frozen shoulder (Adhesive capsulitis)', 'تجمّد الكتف'],
    ['rotator-cuff-tear', 'Rotator cuff tear', 'تمزق أوتار الكتف'],
    ['shoulder-instability', 'Shoulder instability / dislocation', 'عدم ثبات أو خلع الكتف'],
    ['calcific-tendinitis', 'Calcific tendinitis', 'تكلّس أوتار الكتف'],
    ['biceps-tendinopathy', 'Long head of biceps tendinopathy', 'التهاب وتر العضلة ذات الرأسين'],
    ['ac-joint-sprain', 'AC joint sprain', 'إصابة مفصل الترقوة']
  ],
  elbow: [
    ['tennis-elbow', 'Lateral epicondylalgia (Tennis elbow)', 'كوع لاعب التنس'],
    ['golfers-elbow', "Medial epicondylalgia (Golfer's elbow)", 'كوع لاعب الغولف'],
    ['cubital-tunnel', 'Cubital tunnel syndrome', 'ضغط العصب الزندي عند الكوع'],
    ['olecranon-bursitis', 'Olecranon bursitis', 'التهاب كيس الكوع'],
    ['elbow-stiffness', 'Elbow stiffness after fracture', 'تيبّس الكوع بعد كسر'],
    ['distal-biceps', 'Distal biceps tendinopathy', 'التهاب وتر الباي عند الكوع']
  ],
  wrist: [
    ['carpal-tunnel', 'Carpal tunnel syndrome', 'متلازمة النفق الرسغي'],
    ['de-quervain', "De Quervain's tenosynovitis", 'التهاب أوتار الإبهام'],
    ['trigger-finger', 'Trigger finger', 'الإصبع الزنادي'],
    ['wrist-sprain', 'Wrist sprain', 'التواء الرسغ'],
    ['distal-radius-fracture', 'Distal radius fracture rehab', 'تأهيل كسر نهاية الكعبرة'],
    ['thumb-cmc-oa', 'Thumb CMC osteoarthritis', 'خشونة قاعدة الإبهام'],
    ['ganglion-cyst', 'Ganglion cyst', 'كيس عقدي بالرسغ']
  ],
  lowback: [
    ['nonspecific-lbp', 'Non-specific low back pain', 'ألم أسفل الظهر العام'],
    ['lumbar-disc-herniation', 'Lumbar disc herniation', 'انزلاق غضروفي قطني (ديسك)'],
    ['sciatica', 'Lumbar radiculopathy (Sciatica)', 'عرق النسا'],
    ['lumbar-stenosis', 'Lumbar spinal stenosis', 'تضيّق القناة الشوكية'],
    ['spondylolisthesis', 'Spondylolisthesis', 'انزلاق الفقرات'],
    ['facet-joint', 'Facet joint syndrome', 'التهاب المفاصل الفقرية الصغيرة'],
    ['lumbar-strain', 'Lumbar muscle strain', 'شد عضلات أسفل الظهر'],
    ['postural-lbp', 'Postural low back pain', 'ألم ظهر من القعدة الغلط']
  ],
  pelvis: [
    ['hip-oa', 'Hip osteoarthritis', 'خشونة الورك'],
    ['gtps', 'Greater trochanteric pain syndrome', 'ألم جانب الورك'],
    ['fai', 'Femoroacetabular impingement (FAI)', 'انحشار مفصل الورك'],
    ['hip-labral-tear', 'Hip labral tear', 'تمزق غضروف الورك'],
    ['sij-dysfunction', 'Sacroiliac joint dysfunction', 'خلل المفصل العجزي الحرقفي'],
    ['piriformis', 'Piriformis syndrome', 'متلازمة العضلة الكمثرية'],
    ['adductor-strain', 'Adductor strain (Groin pain)', 'شد عضلات الفخذ الداخلية'],
    ['thr-rehab', 'Total hip replacement rehab', 'تأهيل بعد تبديل الورك']
  ],
  knee: [
    ['knee-oa', 'Knee osteoarthritis', 'خشونة الركبة'],
    ['pfps', 'Patellofemoral pain syndrome', 'ألم مقدمة الركبة (الرضفة)'],
    ['acl', 'ACL injury / reconstruction', 'قطع أو ترميم الرباط الصليبي'],
    ['meniscus-tear', 'Meniscus tear', 'تمزق الغضروف الهلالي'],
    ['mcl-sprain', 'MCL sprain', 'إصابة الرباط الجانبي الداخلي'],
    ['patellar-tendinopathy', "Patellar tendinopathy (Jumper's knee)", 'التهاب وتر الرضفة'],
    ['itbs', 'IT band syndrome', 'متلازمة الرباط الحرقفي'],
    ['tkr-rehab', 'Total knee replacement rehab', 'تأهيل بعد تبديل الركبة']
  ],
  ankle: [
    ['lateral-ankle-sprain', 'Lateral ankle sprain', 'التواء الكاحل'],
    ['achilles-tendinopathy', 'Achilles tendinopathy', 'التهاب وتر أخيل'],
    ['plantar-fasciitis', 'Plantar fasciitis', 'التهاب اللفافة الأخمصية (شوكة القدم)'],
    ['chronic-ankle-instability', 'Chronic ankle instability', 'عدم ثبات الكاحل المزمن'],
    ['ankle-fracture', 'Ankle fracture rehab', 'تأهيل بعد كسر الكاحل'],
    ['pttd', 'Posterior tibial tendon dysfunction (Flat foot)', 'خلل الوتر الظنبوبي الخلفي (فلات فوت)'],
    ['achilles-rupture', 'Achilles tendon rupture rehab', 'تأهيل بعد قطع وتر أخيل']
  ]
};
