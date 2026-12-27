import type { LegalContent } from './legal';

/**
 * Describes what the code does. When stored data, cookies or the 30 and 14 day periods change
 * (privacy.service.ts, deploy/backup), change this text in the three languages.
 */
export const privacy: LegalContent = {
  fr: [
    {
      heading: 'En bref',
      text: [
        "Dowr garde le minimum nécessaire pour gérer une file d'attente. Les informations des clients sont effacées 30 jours après leur visite. Nous ne vendons aucune donnée et n'affichons aucune publicité.",
      ],
    },
    {
      heading: "Si vous prenez un numéro dans une file d'attente",
      text: [
        "L'établissement où vous attendez décide des informations demandées. Dowr les conserve pour lui. Nous gardons :",
      ],
      list: [
        "votre numéro, le service choisi et les heures d'arrivée, d'appel et de fin ;",
        "votre nom, votre téléphone et votre réponse à la question de l'établissement, si vous les donnez ;",
        'les notes que le personnel écrit sur votre passage ;',
        'le type de téléphone (iPhone, Android ou autre) ;',
        "l'adresse technique qui permet de vous envoyer une notification, si vous l'acceptez ;",
        "votre note et votre message, si vous écrivez à l'établissement après la visite.",
      ],
    },
    {
      heading: 'Qui les voit',
      text: [
        "Seule l'équipe de l'établissement voit votre nom, votre téléphone, votre réponse et les notes. L'écran de la salle d'attente et les pages publiques n'affichent que des numéros.",
        "Si l'établissement envoie des alertes par SMS, notre prestataire SMS reçoit votre numéro de téléphone et le texte du message, uniquement pour l'envoyer. Pour une alerte WhatsApp, c'est Meta qui les reçoit.",
        "Si l'établissement vérifie que vous êtes sur place, la position de votre téléphone est comparée une fois à la sienne, puis oubliée. Elle n'est jamais enregistrée.",
        "Ne donnez pas d'informations médicales : elles ne sont pas nécessaires pour prendre un numéro.",
      ],
    },
    {
      heading: 'Combien de temps',
      text: [
        "30 jours après la date de votre visite, votre nom, votre téléphone, votre réponse, les notes, l'identifiant de votre appareil et l'adresse de notification sont effacés automatiquement. Le message que vous avez écrit après la visite est effacé 30 jours après son envoi. Il reste des chiffres anonymes, comme la durée d'attente.",
        'Nos sauvegardes sont supprimées après 14 jours.',
      ],
    },
    {
      heading: 'Si vous avez un compte',
      text: [
        "Nous gardons votre nom, votre email, votre langue, votre mot de passe sous une forme illisible, ainsi que les informations de votre entreprise, l'historique de votre formule et un journal des actions importantes. Ces informations sont conservées tant que le compte existe.",
        "Si vous vous connectez avec Google, nous recevons votre nom, votre email et un identifiant de compte, rien d'autre. Si vous ajoutez un téléphone pour vous connecter, notre prestataire SMS le reçoit pour envoyer le code.",
        'Les paiements en ligne se font sur la page de notre prestataire de paiement. Nous ne voyons jamais votre carte ; nous gardons le montant, la date et la référence.',
      ],
    },
    {
      heading: 'Cookies',
      text: [
        "Uniquement des cookies nécessaires au service, sans publicité ni mesure d'audience :",
      ],
      list: [
        'la preuve que vous avez scanné le code (15 minutes) ;',
        'un identifiant aléatoire qui retrouve votre numéro sur cet appareil (1 an) ;',
        'votre connexion, si vous avez un compte ;',
        'votre langue ;',
        "l'autorisation d'un écran de salle d'attente (1 an).",
      ],
    },
    {
      heading: 'Services extérieurs',
      text: [
        "Les notifications passent par le service de votre navigateur (Google, Apple, Mozilla ou Microsoft). Notre hébergeur et notre service d'envoi d'emails traitent des données pour notre compte. Si vous ouvrez un lien vers Google ou WhatsApp, leurs propres règles s'appliquent.",
      ],
    },
    {
      heading: 'Vos droits',
      text: [
        "Vous pouvez demander à voir, corriger ou effacer vos données, ou vous opposer à leur utilisation. Écrivez-nous à l'adresse en haut de cette page, ou adressez-vous à l'établissement. En Tunisie, la loi organique n° 2004-63 protège vos données ; vous pouvez saisir l'Instance nationale de protection des données à caractère personnel (INPDP).",
      ],
    },
  ],
  ar: [
    {
      heading: 'باختصار',
      text: [
        'يحتفظ Dowr بأقل ما يلزم لإدارة صف الانتظار. تُمحى معلومات الزبائن بعد 30 يومًا من زيارتهم. لا نبيع أي بيانات ولا نعرض أي إعلانات.',
      ],
    },
    {
      heading: 'إذا أخذت رقمًا في صف انتظار',
      text: [
        'المؤسسة التي تنتظر فيها هي التي تحدد المعلومات المطلوبة، ويحفظها Dowr لحسابها. نحتفظ بما يلي:',
      ],
      list: [
        'رقمك والخدمة المختارة وأوقات الوصول والنداء والانتهاء؛',
        'اسمك وهاتفك وجوابك عن سؤال المؤسسة، إذا قدمتها؛',
        'الملاحظات التي يكتبها الفريق عن زيارتك؛',
        'نوع الهاتف (آيفون أو أندرويد أو غيرهما)؛',
        'العنوان التقني الذي يسمح بإرسال إشعار إليك، إذا وافقت؛',
        'تقييمك ورسالتك، إذا كتبت للمؤسسة بعد الزيارة.',
      ],
    },
    {
      heading: 'من يراها',
      text: [
        'فريق المؤسسة وحده يرى اسمك وهاتفك وجوابك والملاحظات. لا تعرض شاشة قاعة الانتظار والصفحات العامة إلا الأرقام.',
        'إذا كانت المؤسسة ترسل تنبيهات SMS، يتلقى مزوّد خدمة الرسائل رقم هاتفك ونص الرسالة لإرسالها فقط. أما تنبيهات واتساب فتتلقاها شركة Meta.',
        'إذا كانت المؤسسة تتحقق من وجودك في المكان، نقارن موقع هاتفك بموقعها مرة واحدة ثم ننساه. لا نحفظه أبدًا.',
        'لا تكتب معلومات طبية: فهي غير لازمة لأخذ رقم.',
      ],
    },
    {
      heading: 'مدة الحفظ',
      text: [
        'بعد 30 يومًا من تاريخ زيارتك يُمحى آليًا اسمك وهاتفك وجوابك والملاحظات ومعرّف جهازك وعنوان الإشعارات. وتُمحى الرسالة التي كتبتها بعد الزيارة بعد 30 يومًا من إرسالها. وتبقى أرقام مجهولة الهوية مثل مدة الانتظار.',
        'تُحذف نسخنا الاحتياطية بعد 14 يومًا.',
      ],
    },
    {
      heading: 'إذا كان لديك حساب',
      text: [
        'نحتفظ باسمك وبريدك الإلكتروني ولغتك وكلمة المرور في صيغة غير مقروءة، وبمعلومات مؤسستك وسجل اشتراكك وسجل للعمليات المهمة. تُحفظ هذه المعلومات ما دام الحساب موجودًا.',
        'إذا سجلت الدخول عبر Google، نتلقى اسمك وبريدك الإلكتروني ومعرّف حسابك فقط. وإذا أضفت رقم هاتف لتسجيل الدخول، يتلقاه مزوّد خدمة الرسائل لإرسال الرمز.',
        'يتم الدفع على الإنترنت في صفحة مزوّد خدمة الدفع. لا نرى بطاقتك أبدًا، ونحتفظ بالمبلغ والتاريخ والمرجع.',
      ],
    },
    {
      heading: 'ملفات تعريف الارتباط',
      text: ['نستعمل فقط ما يلزم لعمل الخدمة، دون إعلانات أو قياس للزيارات:'],
      list: [
        'إثبات أنك مسحت الرمز (15 دقيقة)؛',
        'معرّف عشوائي يجد رقمك على هذا الجهاز (سنة واحدة)؛',
        'تسجيل دخولك، إذا كان لديك حساب؛',
        'لغتك؛',
        'ترخيص شاشة قاعة الانتظار (سنة واحدة).',
      ],
    },
    {
      heading: 'خدمات خارجية',
      text: [
        'تمر الإشعارات عبر خدمة متصفحك (Google أو Apple أو Mozilla أو Microsoft). ويعالج مزود الاستضافة وخدمة إرسال البريد بيانات لحسابنا. إذا فتحت رابطًا إلى Google أو واتساب فإن قواعدهما هي التي تنطبق.',
      ],
    },
    {
      heading: 'حقوقك',
      text: [
        'يمكنك طلب الاطلاع على بياناتك أو تصحيحها أو محوها أو الاعتراض على استعمالها. راسلنا على العنوان الموجود أعلى هذه الصفحة أو توجه إلى المؤسسة. في تونس يحمي القانون الأساسي عدد 63 لسنة 2004 بياناتك، ويمكنك اللجوء إلى الهيئة الوطنية لحماية المعطيات الشخصية.',
      ],
    },
  ],
  en: [
    {
      heading: 'In short',
      text: [
        'Dowr keeps the minimum needed to run a queue. Customer information is erased 30 days after the visit. We sell no data and show no advertising.',
      ],
    },
    {
      heading: 'If you take a number in a queue',
      text: [
        'The business where you are waiting decides what to ask. Dowr stores it on its behalf. We keep:',
      ],
      list: [
        'your number, the service you chose, and when you arrived, were called and finished;',
        "your name, phone and answer to the business's question, if you give them;",
        'notes the staff write about your visit;',
        'the kind of phone (iPhone, Android or other);',
        'the technical address used to send you a notification, if you agree;',
        'your rating and message, if you write to the business after the visit.',
      ],
    },
    {
      heading: 'Who sees it',
      text: [
        "Only the business's team sees your name, phone, answer and the notes. The waiting-room screen and the public pages only show numbers.",
        'If the business sends SMS alerts, our SMS provider receives your phone number and the text of the message, only to deliver it. For a WhatsApp alert, Meta receives them.',
        "If the business checks that you are there, your phone's location is compared once with its own, then forgotten. It is never stored.",
        'Do not give medical information: it is not needed to take a number.',
      ],
    },
    {
      heading: 'How long',
      text: [
        '30 days after the date of your visit, your name, phone, answer, the notes, your device identifier and the notification address are erased automatically. A message written after the visit is erased 30 days after it was sent. Anonymous figures remain, such as how long you waited.',
        'Our backups are deleted after 14 days.',
      ],
    },
    {
      heading: 'If you have an account',
      text: [
        'We keep your name, email, language, your password in an unreadable form, the details of your business, the history of your plan and a log of important actions. We keep these for as long as the account exists.',
        'If you log in with Google, we receive your name, email and an account identifier, nothing else. If you add a phone to log in, our SMS provider receives it to send the code.',
        'Online payments happen on the page of our payment provider. We never see your card; we keep the amount, the date and the reference.',
      ],
    },
    {
      heading: 'Cookies',
      text: ['Only cookies the service needs, with no advertising and no audience tracking:'],
      list: [
        'proof that you scanned the code (15 minutes);',
        'a random identifier that finds your number on this device (1 year);',
        'your login, if you have an account;',
        'your language;',
        'permission for a waiting-room screen (1 year).',
      ],
    },
    {
      heading: 'Outside services',
      text: [
        "Notifications go through your browser's service (Google, Apple, Mozilla or Microsoft). Our hosting and email providers process data on our behalf. If you open a link to Google or WhatsApp, their own rules apply.",
      ],
    },
    {
      heading: 'Your rights',
      text: [
        'You can ask to see, correct or erase your data, or object to its use. Write to us at the address at the top of this page, or ask the business. In Tunisia, Organic Law 2004-63 protects your data, and you can turn to the national data protection authority (INPDP).',
      ],
    },
  ],
};
