import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Globe, ChevronDown } from "lucide-react";

const languages = { uz: "O‘zbekcha", ru: "Русский", en: "English" };
type Lang = keyof typeof languages;
const index = { uz: 0, ru: 1, en: 2 };
const storageKey = "exam-atmos-language";

const messages = {
  personalCabinet: ["Shaxsiy kabinet", "Личный кабинет", "Personal account"],
  passwordLogin: ["Kirish", "Войти", "Sign in"],
  createAccount: ["Akkaunt yaratish", "Создать аккаунт", "Create account"],
  passwordWelcome: ["Xush kelibsiz!", "Добро пожаловать!", "Welcome!"],
  passwordLoginHint: [
    "Login va parolingizni kiriting.",
    "Введите логин и пароль.",
    "Enter your username and password.",
  ],
  registerHint: [
    "Shaxsiy kabinetingiz uchun ma’lumotlarni kiriting.",
    "Введите данные для личного кабинета.",
    "Enter your account details.",
  ],
  fullName: ["Ism va familiya", "Имя и фамилия", "Full name"],
  username: ["Login", "Логин", "Username"],
  usernameHint: [
    "3–32 ta lotin harfi, raqam yoki pastki chiziq.",
    "3–32 латинские буквы, цифры или подчёркивания.",
    "3–32 Latin letters, digits or underscores.",
  ],
  passwordLabel: ["Parol", "Пароль", "Password"],
  newPassword: ["Yangi parol", "Новый пароль", "New password"],
  confirmPassword: [
    "Parolni tasdiqlash",
    "Подтвердите пароль",
    "Confirm password",
  ],
  passwordHint: [
    "Kamida 6 belgi. 12 yoki undan ko‘p belgi tavsiya etiladi.",
    "Не менее 6 символов. Рекомендуется 12 и более.",
    "At least 6 characters. 12 or more recommended.",
  ],
  passwordMismatch: [
    "Parollar bir xil bo‘lishi kerak.",
    "Пароли должны совпадать.",
    "Passwords must match.",
  ],
  credentialsInvalid: [
    "Login yoki parol noto‘g‘ri. Ko‘p urinishdan keyin bir daqiqa kuting.",
    "Неверный логин или пароль. После нескольких попыток подождите минуту.",
    "Incorrect username or password. After several attempts, wait one minute.",
  ],
  loginTaken: [
    "Bu login band. Boshqasini tanlang.",
    "Этот логин занят. Выберите другой.",
    "This username is taken. Choose another.",
  ],
  registrationInvalid: [
    "Ma’lumotlarni tekshiring. Oddiy, keng tarqalgan parollardan foydalanmang.",
    "Проверьте данные. Не используйте распространённые пароли.",
    "Check your details. Avoid common passwords.",
  ],
  forgotCredentials: [
    "Login yoki parolni unutdingizmi?",
    "Забыли логин или пароль?",
    "Forgot username or password?",
  ],
  resetPassword: [
    "Akkauntni tiklash",
    "Восстановить аккаунт",
    "Recover account",
  ],
  recoverHint: [
    "Saqlangan tiklash kodingiz va yangi parolingizni kiriting. Kod bo‘lmasa, hozircha avtomatik tiklash imkoni yo‘q.",
    "Введите сохранённый код восстановления и новый пароль. Без кода автоматическое восстановление пока недоступно.",
    "Enter your saved recovery code and new password. Automatic recovery is unavailable without the code.",
  ],
  recoveryCode: ["Tiklash kodi", "Код восстановления", "Recovery code"],
  recoveryInvalid: [
    "Tiklash kodi noto‘g‘ri yoki ishlatilgan.",
    "Код восстановления неверен или уже использован.",
    "Recovery code is invalid or has already been used.",
  ],
  saveRecovery: [
    "Tiklash kodini saqlang",
    "Сохраните код восстановления",
    "Save your recovery code",
  ],
  saveRecoveryHint: [
    "Bu maxfiy kod faqat hozir ko‘rsatiladi. Uni xavfsiz joyda saqlang. Login yoki parolni unutganda kerak bo‘ladi. Hech kimga yubormang.",
    "Этот секретный код показывается только сейчас. Храните его в безопасном месте. Он нужен для восстановления аккаунта. Никому не передавайте.",
    "This secret code is shown only now. Store it securely. You will need it to recover your account. Never share it.",
  ],
  copyCode: ["Kodni nusxalash", "Скопировать код", "Copy code"],
  codeCopied: ["Nusxalandi", "Скопировано", "Copied"],
  codeSaved: [
    "Login va tiklash kodini xavfsiz saqladim.",
    "Я сохранил(а) логин и код в безопасном месте.",
    "I saved my username and recovery code securely.",
  ],
  continueCabinet: [
    "Kabinetga o‘tish",
    "Перейти в кабинет",
    "Continue to account",
  ],
  showPassword: ["Parolni ko‘rsatish", "Показать пароль", "Show password"],
  hidePassword: ["Parolni yashirish", "Скрыть пароль", "Hide password"],
  registerTerms: [
    "Akkaunt yaratish orqali foydalanish shartlari va maxfiylik siyosatiga rozilik bildirasiz.",
    "Создавая аккаунт, вы соглашаетесь с условиями использования и политикой конфиденциальности.",
    "By creating an account, you agree to the terms and privacy policy.",
  ],

  adminPanel: ["Admin panel", "Панель администратора", "Admin panel"],
  adminOverview: ["Umumiy statistika", "Общая статистика", "Overview"],
  adminExams: [
    "Imtihonlar va mashqlar",
    "Экзамены и тренировки",
    "Exams & practice",
  ],
  contentManager: [
    "Kontent boshqaruvi",
    "Управление контентом",
    "Content management",
  ],
  adminRegistered: ["Ro‘yxatdan o‘tgan", "Дата регистрации", "Registered"],
  adminNewUsers: ["Yangi foydalanuvchilar", "Новые пользователи", "New users"],
  adminActiveUsers: [
    "Faol foydalanuvchilar",
    "Активные пользователи",
    "Active users",
  ],
  adminActiveHint: [
    "7 kunda sinov boshlaganlar",
    "Начали тест за 7 дней",
    "Started a test in 7 days",
  ],
  admin7Days: ["Oxirgi 7 kun", "Последние 7 дней", "Last 7 days"],
  adminAllTime: ["Barcha vaqt", "За всё время", "All time"],
  adminCurrent: ["Hozirgi holat", "Текущее состояние", "Current status"],
  adminOngoing: ["Jarayonda", "В процессе", "In progress"],
  adminQuestions: [
    "Mavjud savollar",
    "Доступные вопросы",
    "Available questions",
  ],
  adminApprovedHint: [
    "Tasdiqlangan savollar bazasi",
    "Одобренный банк вопросов",
    "Approved question pool",
  ],
  adminAccuracyHint: [
    "Yakunlangan sinovlarda",
    "По завершённым тестам",
    "Across completed tests",
  ],
  adminRefresh: ["Yangilash", "Обновить", "Refresh"],
  adminTashkent: ["Toshkent vaqti", "Время Ташкента", "Tashkent time"],
  adminActivity: [
    "Platforma faolligi",
    "Активность платформы",
    "Platform activity",
  ],
  admin14Days: ["Oxirgi 14 kun", "Последние 14 дней", "Last 14 days"],
  adminModes: ["Sinov turlari", "Типы тестов", "Test modes"],
  adminLegacy: ["Avvalgi sinov", "Ранний тест", "Legacy test"],
  adminExpired: ["Vaqti tugagan", "Время истекло", "Expired"],
  adminPopular: [
    "Eng ko‘p tanlangan fanlar",
    "Популярные предметы",
    "Most popular subjects",
  ],
  adminNoRecords: ["Ma’lumot topilmadi.", "Нет данных.", "No records found."],
  adminAllUsers: ["Barcha foydalanuvchilar", "Все пользователи", "All users"],
  adminAllExams: ["Barcha sinovlar", "Все тесты", "All tests"],
  adminUserHint: [
    "Imtihon boshlamagan hisoblar ham shu yerda.",
    "Включая аккаунты без тестов.",
    "Includes accounts without test attempts.",
  ],
  adminExamHint: [
    "Imtihonlar, mashqlar va avvalgi sinovlar.",
    "Экзамены, тренировки и ранние тесты.",
    "Exams, practice and legacy tests.",
  ],
  adminSearch: ["Qidirish", "Поиск", "Search"],
  adminSearchUsers: ["Ism yoki email", "Имя или email", "Name or email"],
  adminSearchExams: [
    "Ism, email yoki fan",
    "Имя, email или предмет",
    "Name, email or subject",
  ],
  adminStatus: ["Holati", "Статус", "Status"],
  adminAllStatuses: ["Barcha holatlar", "Все статусы", "All statuses"],
  adminFound: ["Topildi", "Найдено", "Found"],
  adminUser: ["Foydalanuvchi", "Пользователь", "User"],
  adminRole: ["Rol", "Роль", "Role"],
  adminStudent: ["Talaba", "Студент", "Student"],
  adminLastExam: ["Oxirgi sinov", "Последний тест", "Last test"],
  adminStarted: ["Boshlangan vaqt", "Начало", "Started"],
  adminResult: [
    "Natija (test bali)",
    "Результат (баллы)",
    "Result (test points)",
  ],
  contact: ["Bog‘lanish", "Контакты", "Contact"],
  contactText: [
    "Exam Atmos bo‘yicha fikr, taklif, savol yoki shikoyatingizni rasmiy emailga yuboring. DATA TEEM jamoasi bilan Instagram orqali ham bog‘lanishingiz mumkin.",
    "Отправляйте отзывы, предложения, вопросы и жалобы по Exam Atmos на официальный email. Также можно связаться с командой DATA TEEM в Instagram.",
    "Send feedback, suggestions, questions or complaints about Exam Atmos to our official email. You can also contact the DATA TEEM team on Instagram.",
  ],
  contactEmail: ["Rasmiy email", "Официальная почта", "Official email"],
  contactInstagram: [
    "Instagram orqali bog‘lanish",
    "Связаться в Instagram",
    "Contact on Instagram",
  ],
  createdBy: [
    "DATA TEEM jamoasi loyihasi",
    "Проект команды DATA TEEM",
    "A project by DATA TEEM",
  ],
  adminPrivacy: [
    "Vakolatli administratorlar xizmatni yuritish uchun foydalanuvchilar ro‘yxati, ro‘yxatdan o‘tish sanalari va sinov natijalarini ko‘rishi mumkin.",
    "Уполномоченные администраторы могут просматривать список пользователей, даты регистрации и результаты тестов для работы сервиса.",
    "Authorised administrators can view user lists, registration dates and test results to operate the service.",
  ],
  contactSafety: [
    "Parol, tasdiqlash kodi yoki kirish cookie’larini yubormang.",
    "Не отправляйте пароли, коды подтверждения или cookie сеанса.",
    "Do not send passwords, verification codes or session cookies.",
  ],

  exam: ["Imtihon", "Экзамен", "Real exam"],
  practice: ["Erkin mashq", "Тренировка", "Practice"],
  realHint: [
    "Vaqt cheklangan. Izohlar yakunida ochiladi.",
    "Время ограничено. Разбор после завершения.",
    "Timed test. Explanations appear at the end.",
  ],
  practiceHint: [
    "Birinchi javob saqlanadi. Izohni darhol ko‘rasiz.",
    "Сохраняется первый ответ. Пояснение видно сразу.",
    "Your first answer counts. Feedback is immediate.",
  ],
  timed: ["Vaqtni cheklash", "Ограничить время", "Set a time limit"],
  unlimited: ["Vaqt cheklanmagan", "Без таймера", "Untimed"],
  allTopics: ["Barcha mavzular", "Все темы", "All topics"],
  split: [
    "Joriy va yakuniy ball taqsimoti",
    "Распределение баллов",
    "Coursework and exam weights",
  ],
  custom: ["Boshqa", "Свой вариант", "Custom"],
  currentMax: [
    "Joriy maksimal ball",
    "Максимум за семестр",
    "Coursework maximum",
  ],
  current: ["Joriy ball", "Баллы за семестр", "Coursework score"],
  final: ["Yakuniy ball", "Баллы за экзамен", "Exam score"],
  minimum: [
    "Yakuniy imtihon uchun minimal ball",
    "Минимум за экзамен",
    "Minimum exam score",
  ],
  optionalMin: [
    "Qo‘shimcha talab bo‘lmasa, 0 qoldiring.",
    "Оставьте 0, если порога нет.",
    "Leave at 0 if there is no minimum.",
  ],
  target: ["Maqsadli baho", "Целевая оценка", "Target grade"],
  toPass: ["O‘tish uchun", "Для зачёта", "To pass"],
  need: [
    "Kerakli to‘g‘ri javoblar",
    "Нужно верных ответов",
    "Correct answers needed",
  ],
  unreachable: [
    "Ball yetmaydi",
    "Недостижимо при этих условиях",
    "Not attainable with these scores",
  ],
  grade: ["Baho", "Оценка", "Grade"],
  maximum: [
    "Eng yuqori mumkin bo‘lgan ball",
    "Возможный максимум",
    "Maximum possible score",
  ],
  rules: ["Baholar", "Шкала оценок", "Grade thresholds"],
  pass: ["O‘tdingiz", "Зачёт", "Passed"],
  fail: ["O‘tish talabi bajarilmadi", "Условия не выполнены", "Not passed"],
  finished: ["Imtihon yakunlandi", "Экзамен завершён", "Exam completed"],
  practised: ["Mashq yakunlandi", "Тренировка завершена", "Practice completed"],
  minFailed: [
    "Yakuniy imtihonning minimal bali yetmadi.",
    "Не достигнут минимум за экзамен.",
    "Minimum exam score not reached.",
  ],
  outOf: ["100 balldan", "из 100", "out of 100"],
  grade2: ["Qoniqarsiz", "Неудовлетворительно", "Unsatisfactory"],
  grade3: ["Qoniqarli", "Удовлетворительно", "Satisfactory"],
  grade4: ["Yaxshi", "Хорошо", "Good"],
  grade5: ["A’lo", "Отлично", "Excellent"],
  accuracy: ["Aniqlik", "Точность", "Accuracy"],
  mistakes: [
    "Xatolar va javobsizlar",
    "Ошибки и пропуски",
    "Mistakes and omissions",
  ],
  share: ["Natijani ulashish", "Поделиться", "Share result"],
  download: ["Natijani yuklash", "Скачать результат", "Download result"],
  topicReview: [
    "Mavzular bo‘yicha natija",
    "Итоги по темам",
    "Results by topic",
  ],
  fullscreen: ["To‘liq ekran", "На весь экран", "Full screen"],
  exitScreen: ["Ekranni kichraytirish", "Свернуть", "Exit full screen"],
  switched: [
    "Boshqa oynaga o‘tganingizda ham vaqt davom etadi.",
    "При смене вкладки таймер продолжает идти.",
    "The clock keeps running when you switch tabs.",
  ],
  setupProfile: [
    "Profilni sozlang",
    "Настройте профиль",
    "Set up your profile",
  ],
  welcome: ["Xush kelibsiz!", "Добро пожаловать!", "Welcome!"],
  optionalEdu: [
    "Ta’lim ma’lumotlarini keyin ham kiritishingiz mumkin.",
    "Сведения об учёбе можно добавить позже.",
    "You can add your education details later.",
  ],
  skip: ["Hozircha o‘tkazish", "Пропустить", "Skip for now"],
  display: ["Ism va familiya", "Имя и фамилия", "Full name"],
  program: [
    "Fakultet yoki yo‘nalish",
    "Факультет или направление",
    "Faculty or programme",
  ],
  year: ["Kurs", "Курс", "Year of study"],
  notSet: ["Tanlanmagan", "Не выбрано", "Not set"],
  theme: ["Ko‘rinish", "Оформление", "Appearance"],
  light: ["Yorug‘", "Светлая", "Light"],
  dark: ["Tungi", "Тёмная", "Dark"],
  system: ["Qurilmaga mos", "Системная", "System"],
  photoUpload: ["Profil rasmi", "Фото профиля", "Profile photo"],
  resetPhoto: ["Standart rasm", "Вернуть исходное фото", "Use default photo"],
  removeAccount: ["Hisobni o‘chirish", "Удалить аккаунт", "Delete account"],
  removeHint: [
    "Profil, mashqlar va natijalar o‘chadi. Tasdiqlash uchun DELETE deb yozing.",
    "Профиль, тренировки и результаты будут удалены. Для подтверждения введите DELETE.",
    "Your profile, attempts and results will be deleted. Type DELETE to confirm.",
  ],
  average: ["O‘rtacha ball", "Средний балл", "Average score"],
  best: ["Eng yuqori ball", "Лучший балл", "Best score"],
  passRate: ["O‘tish ulushi", "Доля успешных", "Pass rate"],
  trend: ["Oxirgi 7 imtihon", "Последние 7 экзаменов", "Last 7 exams"],
  noStats: [
    "100 ballik imtihon natijalari shu yerda ko‘rinadi.",
    "Здесь появятся результаты экзаменов по 100-балльной шкале.",
    "Your scored exams will appear here.",
  ],
  examStats: [
    "Imtihonlar statistikasi",
    "Статистика экзаменов",
    "Exam statistics",
  ],
  statsHint: [
    "O‘rtacha ball va o‘tish ulushiga erkin mashqlar kirmaydi.",
    "Тренировки не влияют на средний балл и долю успешных экзаменов.",
    "Practice does not affect your exam average or pass rate.",
  ],
  allAttempts: ["Yakunlangan sinovlar", "Завершено тестов", "Completed tests"],
  privacyTitle: ["Maxfiylik siyosati", "Конфиденциальность", "Privacy policy"],
  terms: ["Foydalanish shartlari", "Условия использования", "Terms of use"],
  rights: ["Foydalanuvchi huquqlari", "Права пользователя", "User rights"],
  security: ["Ma’lumotlar xavfsizligi", "Безопасность данных", "Data security"],
  privacyText: [
    "Google orqali kirishda ism, email, profil rasmi va hisob identifikatorini olamiz. Shaxsiy kabinet uchun ism, login, parol va tiklash kodining xeshlari saqlanadi. Profil sozlamalari, test javoblari va natijalar xizmatni ko‘rsatish uchun Neon bazasida saqlanadi. Sayt Cloudflare’da ishlaydi. Kirish seansi uchun cookie, til uchun brauzer xotirasidan foydalaniladi.",
    "При входе через Google мы получаем имя, адрес почты, фото и идентификатор. Для личного кабинета сохраняются имя, логин, хеши пароля и кода восстановления. Настройки, ответы и результаты хранятся в Neon для работы сервиса. Сайт работает на Cloudflare. Для сеанса используется cookie, для языка — хранилище браузера.",
    "Google sign-in provides your name, email, picture and account ID. Personal accounts store your name, username, password hash and recovery code hash. We store preferences, answers and results in Neon to run the service. The site runs on Cloudflare. We use a session cookie and store language in your browser.",
  ],
  rightsText: [
    "Profilingizda ma’lumotlaringiz va natijalaringizni ko‘ring, sozlamalarda ularni yangilang. Talaba hisobini o‘chirish barcha seanslarni tugatadi va faol bazadan profil va test tarixini o‘chiradi. Google hisobingiz saqlanadi.",
    "В профиле можно посмотреть данные и результаты, а в настройках изменить профиль. При удалении студенческого аккаунта все сеансы завершаются, профиль и история удаляются из рабочей базы. Аккаунт Google сохраняется.",
    "View your details and results in your profile and edit your profile in settings. Deleting a student account ends all sessions and removes the profile and history from the active database. Your Google account remains intact.",
  ],
  securityText: [
    "Google hisobingiz uchun ikki bosqichli tasdiqlashni yoqing. Shaxsiy kabinet parolini va tiklash kodini xavfsiz saqlang. Umumiy qurilmada ishlagach, hisobdan chiqing. Kirish havolalari, cookie va tasdiqlash kodlarini ulashmang. Shubhali faollikni sezsangiz, Google seanslaringizni tekshiring.",
    "Включите двухэтапную проверку Google. Храните пароль личного кабинета и код восстановления в безопасности. Выходите из аккаунта на общих устройствах. Не передавайте ссылки входа, cookie и коды. При подозрительной активности проверьте сеансы Google.",
    "Enable two-step verification on Google. Keep your local password and recovery code secure, and sign out on shared devices. Keep login links, cookies and verification codes private. If you spot unusual activity, review your Google sessions.",
  ],
  termsText: [
    "Shaxsiy hisobingizdan foydalaning. Boshqa foydalanuvchilar ma’lumotlariga kirishga urinmang. Savollarni ruxsatsiz tarqatmang. Ballar kiritgan parametrlaringiz asosida hisoblanadi. Rasmiy talablarni universitetingizdan tekshiring.",
    "Используйте свой аккаунт. Не пытайтесь получить доступ к чужим данным. Не распространяйте вопросы без разрешения. Баллы зависят от ваших настроек. Уточняйте официальные требования в вузе.",
    "Use your own account. Do not try to access other users’ data or redistribute questions without permission. Scores depend on your settings. Check official requirements with your university.",
  ],

  title: ["Imtihonga tayyorgarlik", "Подготовка к экзаменам", "Exam practice"],
  language: ["Til", "Язык", "Language"],
  guide: ["Qanday ishlaydi?", "Как это работает?", "How it works"],
  close: ["Yopish", "Закрыть", "Close"],
  heading: ["Imtihon muhitida", "Тренируйтесь", "Practise under"],
  accent: ["mashq qiling.", "как на экзамене.", "exam conditions."],
  lead: [
    "Imtihon kunidan oldin o‘zingizni sinang. Vaqtni taqsimlashni mashq qiling va xatolaringizni izohlar yordamida tahlil qiling.",
    "Проверьте себя заранее. Научитесь распределять время и разбирайте ошибки с помощью пояснений к ответам.",
    "Test yourself before exam day. Practise managing your time and use the answer explanations to learn from your mistakes.",
  ],
  photo: [
    "Kutubxonada birga imtihonga tayyorlanayotgan talabalar (illyustratsiya)",
    "Студенты готовятся к экзамену в библиотеке (иллюстрация)",
    "Students preparing for an exam in a library (illustration)",
  ],
  signIn: ["Google orqali kirish", "Войти через Google", "Sign in with Google"],
  demo: ["DEMO sifatida kirish", "Войти в деморежим", "Try student demo"],
  demoAdmin: ["Demo admin", "Демо для администратора", "Admin demo"],
  features: ["Imkoniyatlar", "Возможности", "Features"],
  setup: ["Sinov sozlamalari", "Настройка теста", "Custom tests"],
  setupHint: [
    "Fanni tanlang va savollar sonini belgilang.",
    "Выберите предмет и количество вопросов.",
    "Choose a subject and the number of questions.",
  ],
  timing: ["Vaqt nazorati", "Контроль времени", "Timed practice"],
  timingHint: [
    "Taymer bilan har bir savolga qancha vaqt ajratishni o‘rganing.",
    "Следите за таймером и распределяйте время между вопросами.",
    "Use the timer to pace yourself as you go.",
  ],
  analysis: ["Natijalar tahlili", "Разбор результатов", "Detailed results"],
  analysisHint: [
    "To‘g‘ri javoblarni izohlari bilan ko‘rib chiqing.",
    "Сверьте ответы и прочитайте пояснения.",
    "Review the correct answers and their explanations.",
  ],
  policy: [
    "Exam Atmos — imtihonlarga tayyorgarlik platformasi. Mashq natijalari rasmiy imtihon ballari hisoblanmaydi.",
    "Exam Atmos — платформа для подготовки к экзаменам. Результаты тренировок не являются официальными оценками.",
    "Exam Atmos is a practice platform. Practice scores do not count as official exam results.",
  ],
  guideLogin: [
    "Google orqali yoki shaxsiy kabinetingizga kiring.",
    "Войдите через Google или в личный кабинет.",
    "Sign in with Google or your personal account.",
  ],
  guideDemo: ["Demo hisobga kiring.", "Войдите в деморежим.", "Open the demo."],
  guideChoose: [
    "Imtihon turi va fanni tanlang.",
    "Выберите тип экзамена и предмет.",
    "Choose your exam type and subject.",
  ],
  guideStart: [
    "Imtihon yoki erkin mashqni tanlang. Imtihon uchun joriy ball va taqsimotni kiriting. Savollar soni va vaqtni belgilang, so‘ng «Boshlash»ni bosing.",
    "Выберите экзамен или тренировку. Для экзамена укажите распределение и баллы за семестр. Затем выберите количество вопросов и время. Проверьте настройки и нажмите «Начать».",
    "Choose exam or practice. For an exam, set your coursework score and weights. Choose the number of questions and time limit. Review the settings and select Start.",
  ],
  guideFlag: [
    "Qiyin savollarni bayroqcha bilan belgilang. Vaqt tugaguncha ularga qaytishingiz mumkin.",
    "Отметьте сложные вопросы флажком, чтобы вернуться к ним до конца экзамена.",
    "Flag difficult questions to revisit before time runs out.",
  ],
  guideEnd: [
    "«Yakunlash» tugmasini bosing. Natijalar va izohlarni profilingizdan ham ko‘ra olasiz.",
    "Нажмите «Завершить». Результаты и пояснения также доступны в профиле.",
    "Select Finish. You can also find your results and explanations in your profile.",
  ],
  loading: ["Yuklanmoqda…", "Загрузка…", "Loading…"],
  home: ["Bosh sahifa", "Главная", "Home"],
  admin: ["Admin", "Админ", "Admin"],
  profile: ["Profil", "Профиль", "Profile"],
  logout: ["Chiqish", "Выйти", "Sign out"],
  hello: ["Salom", "Здравствуйте", "Hello"],
  choose: [
    "Bugun qaysi fandan mashq qilamiz?",
    "Какой предмет выберем сегодня?",
    "What would you like to practise today?",
  ],
  continueSetup: [
    "Tanlovingizni davom ettiring.",
    "Продолжите настройку теста.",
    "Continue setting up your test.",
  ],
  newTest: ["Yangi mashq", "Новый тест", "New practice test"],
  steps: ["Imtihon bosqichlari", "Этапы подготовки", "Test setup steps"],
  type: ["Tur", "Тип", "Type"],
  uni: ["Universitet", "Вуз", "University"],
  faculty: ["Fakultet", "Факультет", "Faculty"],
  subject: ["Fan", "Предмет", "Subject"],
  settings: ["Sozlamalar", "Настройки", "Settings"],
  pickType: [
    "Imtihon turini tanlang",
    "Выберите тип экзамена",
    "Choose an exam type",
  ],
  pickUni: ["Universitetni tanlang", "Выберите вуз", "Choose a university"],
  pickFaculty: ["Fakultetni tanlang", "Выберите факультет", "Choose a faculty"],
  pickSubject: ["Fanni tanlang", "Выберите предмет", "Choose a subject"],
  configure: ["Imtihon sozlamalari", "Настройки экзамена", "Exam settings"],
  review: [
    "Sozlamalarni tekshiring",
    "Проверьте настройки",
    "Review your settings",
  ],
  back: ["Orqaga", "Назад", "Back"],
  searchUniversity: [
    "OTM nomini qidiring",
    "Поиск университета",
    "Search universities",
  ],
  searchFaculty: [
    "Fakultet nomini qidiring",
    "Поиск факультета",
    "Search faculties",
  ],
  searchSubject: ["Fan nomini qidiring", "Поиск предмета", "Search subjects"],
  clearCatalogSearch: ["Qidiruvni tozalash", "Очистить поиск", "Clear search"],
  catalogNoMatches: [
    "Mos natija topilmadi. Boshqa so‘z bilan qidiring.",
    "Ничего не найдено. Попробуйте другой запрос.",
    "No matches found. Try another search.",
  ],
  comingSoon: ["Tez kunda", "Скоро", "Coming soon"],
  noSubjects: [
    "Faol fanlar yo‘q.",
    "Нет доступных предметов.",
    "No subjects are available.",
  ],
  noQuestions: [
    "Hozircha tasdiqlangan savollar yo‘q.",
    "Пока нет утверждённых вопросов.",
    "No questions have been approved yet.",
  ],
  count: ["Savollar soni", "Количество вопросов", "Number of questions"],
  time: ["Vaqt", "Время", "Time"],
  mins: ["daqiqa", "мин", "min"],
  perAnswer: ["Har bir to‘g‘ri javob", "За верный ответ", "Per correct answer"],
  points: ["ball", "балл.", "pts"],
  start: ["Boshlash", "Начать", "Start"],
  check: ["Tekshirish", "Проверить", "Review"],
  history: ["Imtihonlar tarixi", "История экзаменов", "Exam history"],
  recent: ["Oxirgi mashqlar", "Последние тесты", "Recent tests"],
  empty: [
    "Hali mashq boshlamadingiz.",
    "Вы ещё не проходили тесты.",
    "You haven’t started a test yet.",
  ],
  emptyHint: [
    "Natijalaringiz shu yerda ko‘rinadi.",
    "Результаты появятся здесь.",
    "Your results will appear here.",
  ],
  resume: ["Davom etish", "Продолжить", "Resume"],
  prev: ["Oldingi", "Назад", "Previous"],
  next: ["Keyingi", "Далее", "Next"],
  all: ["Barcha natijalar", "Все результаты", "All results"],
  saved: ["Saqlandi", "Сохранено", "Saved"],
  saving: ["Saqlanmoqda…", "Сохранение…", "Saving…"],
  retrySave: [
    "Saqlanmadi. Qayta urinilmoqda…",
    "Не сохранено. Повторная попытка…",
    "Not saved. Retrying…",
  ],
  offline: [
    "Aloqa yo‘q. Qayta urinilmoqda…",
    "Нет связи. Повторная попытка…",
    "Offline. Reconnecting…",
  ],
  expired: [
    "Vaqt tugadi. Natija tekshirilmoqda…",
    "Время вышло. Проверка ответов…",
    "Time is up. Checking answers…",
  ],
  result: ["Natija", "Результат", "Result"],
  right: ["To‘g‘ri", "Верно", "Correct"],
  wrong: ["Xato", "Неверно", "Incorrect"],
  blank: ["Javobsiz", "Без ответа", "Unanswered"],
  again: ["Qayta urinish", "Пройти ещё раз", "Try again"],
  breakdown: ["Javoblar tahlili", "Разбор ответов", "Answer review"],
  mine: ["Sizning javobingiz", "Ваш ответ", "Your answer"],
  correct: ["To‘g‘ri javob", "Правильный ответ", "Correct answer"],
  confirm: ["Yakunlaysizmi?", "Завершить экзамен?", "Finish the test?"],
  remaining: ["Qolgan vaqt", "Осталось времени", "Time left"],
  flag: ["Belgilash", "Отметить", "Flag"],
  flagged: ["Belgilandi", "Отмечено", "Flagged"],
  answered: [
    "Javob berilgan savollar",
    "Вопросы с ответами",
    "Answered questions",
  ],
  done: ["javob berildi", "отвечено", "answered"],
  finish: ["Yakunlash", "Завершить", "Finish"],
  badInput: [
    "Ma’lumotlarni tekshiring.",
    "Проверьте данные.",
    "Check your input.",
  ],
  loginAgain: ["Qayta kiring.", "Войдите снова.", "Please sign in again."],
  forbidden: [
    "Bu amal uchun ruxsat yo‘q.",
    "Нет доступа к этому действию.",
    "You do not have access to this action.",
  ],
  missing: [
    "Ma’lumot topilmadi.",
    "Данные не найдены.",
    "Could not find this item.",
  ],
  changed: [
    "Holat o‘zgardi. Sahifani yangilang.",
    "Данные изменились. Обновите страницу.",
    "The data changed. Refresh the page.",
  ],
  slow: [
    "So‘rovlar ko‘p. Biroz kuting.",
    "Слишком много запросов. Немного подождите.",
    "Too many requests. Please wait.",
  ],
  unavailable: [
    "Xizmat vaqtincha ishlamayapti.",
    "Сервис временно недоступен.",
    "Service temporarily unavailable.",
  ],
  manage: ["Boshqaruv", "Управление", "Administration"],
  users: ["Foydalanuvchilar", "Пользователи", "Users"],
  attempts: ["Urinishlar", "Попытки", "Attempts"],
  completed: ["Yakunlangan", "Завершено", "Completed"],
  exam_types: ["Imtihon turlari", "Типы экзаменов", "Exam types"],
  universities: ["Universitetlar", "Вузы", "Universities"],
  faculties: ["Fakultetlar", "Факультеты", "Faculties"],
  faculty_links: [
    "OTM–fakultet bog‘lash",
    "Связать вуз и факультет",
    "Assign faculties to universities",
  ],
  subject_links: [
    "Fakultet–fan bog‘lash",
    "Связать факультет и предмет",
    "Assign subjects to faculties",
  ],
  definitionNames: [
    "Nomlar (har qatorda bittadan)",
    "Названия (по одному на строке)",
    "Names (one per line)",
  ],
  sharedDefinitions: [
    "Umumiy ro‘yxat: bir marta kiriting, keyin bog‘lang.",
    "Общий список: добавьте один раз, затем привяжите.",
    "Shared list: add once, then assign.",
  ],
  sharedBank: [
    "Savollar banki barcha biriktirilgan OTMlar uchun umumiy.",
    "Банк вопросов общий для всех связанных вузов.",
    "The question bank is shared across assigned universities.",
  ],
  subjects: ["Fanlar", "Предметы", "Subjects"],
  sources: ["Manbalar", "Источники", "Sources"],
  questions: ["Savollar", "Вопросы", "Questions"],
  batch: ["Import", "Импорт", "Import"],
  name: ["Nomi", "Название", "Name"],
  category: ["Manba turi", "Тип источника", "Source type"],
  citation: [
    "Bibliografiya yoki URL",
    "Библиография или URL",
    "Citation or URL",
  ],
  topic: ["Mavzu", "Тема", "Topic"],
  body: ["Savol", "Вопрос", "Question"],
  explanation: ["Izoh", "Пояснение", "Explanation"],
  locator: ["Sahifa yoki bo‘lim", "Страница или раздел", "Page or section"],
  difficulty: ["Qiyinlik", "Сложность", "Difficulty"],
  options: [
    "Variantlar (har qatorda bitta)",
    "Варианты (по одному на строку)",
    "Options (one per line)",
  ],
  answerIndex: [
    "To‘g‘ri variant raqami (1 dan)",
    "Номер верного ответа (с 1)",
    "Correct option number (starting at 1)",
  ],
  edit: ["Tahrirlash", "Изменить", "Edit"],
  create: ["Yangi", "Создать", "New"],
  format: ["Format", "Формат", "Format"],
  importText: [
    "JSON yoki CSV matni (100 qatorgacha)",
    "Текст JSON или CSV (до 100 строк)",
    "JSON or CSV text (up to 100 rows)",
  ],
  shuffle: [
    "Variantlar tartibini aralashtirish mumkin",
    "Варианты можно перемешивать",
    "Options can be shuffled",
  ],
  active: ["Faol", "Активно", "Active"],
  inactive: ["Nofaol", "Неактивно", "Inactive"],
  importDraft: [
    "Qoralamaga import qilish",
    "Импортировать в черновики",
    "Import as drafts",
  ],
  saveDraft: ["Qoralamani saqlash", "Сохранить черновик", "Save draft"],
  save: ["Saqlash", "Сохранить", "Save"],
  cancel: ["Bekor qilish", "Отмена", "Cancel"],
  approved: ["Tasdiqlangan", "Утверждено", "Approved"],
  draft: ["Qoralama", "Черновик", "Draft"],
  archived: ["Arxivda", "В архиве", "Archived"],
  approve: ["Tasdiqlash", "Утвердить", "Approve"],
  archive: ["Arxivlash", "В архив", "Archive"],
  badOptions: [
    "Variantlar yoki javob xato",
    "Проверьте варианты и верный ответ",
    "Check the options and the correct answer",
  ],
  badSource: [
    "Fan yoki manba topilmadi",
    "Предмет или источник не найден",
    "Subject or source not found",
  ],
  badRow: [
    "Qator formati xato",
    "Неверный формат строки",
    "Invalid row format",
  ],
} as const;
export type Key = keyof typeof messages;

// Match only the original seeded catalog. Custom names and exam content stay intact.
const catalog = new Map<string, string[]>([
  [
    "University Session Exam",
    ["Sessiya imtihoni", "Сессионный экзамен", "University session exam"],
  ],
  [
    "TATU — Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti",
    [
      "TATU — Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti",
      "ТУИТ — Ташкентский университет информационных технологий имени Мухаммада аль-Хорезми",
      "TUIT — Tashkent University of Information Technologies named after Muhammad al-Khwarizmi",
    ],
  ],
  [
    "AKT sohasi Iqtisodiyot va Menejment",
    [
      "AKT sohasida iqtisodiyot va menejment",
      "Экономика и менеджмент в сфере ИКТ",
      "Economics and management in ICT",
    ],
  ],
  [
    "Amaliy matematika",
    ["Amaliy matematika", "Прикладная математика", "Applied mathematics"],
  ],
  ["Falsafa", ["Falsafa", "Философия", "Philosophy"]],
  ["Ingliz tili", ["Ingliz tili", "Английский язык", "English"]],
  ["Dinshunoslik", ["Dinshunoslik", "Религиоведение", "Religious studies"]],
  [
    "Iqtisodiy ta'limotlar tarixi",
    [
      "Iqtisodiy ta’limotlar tarixi",
      "История экономических учений",
      "History of economic thought",
    ],
  ],
]);
export function languageChosen() {
  try {
    return !!localStorage.getItem(storageKey);
  } catch {
    return false;
  }
}
export function initialLanguage(): Lang {
  try {
    const value = localStorage.getItem(storageKey);
    if (value === "en" || value === "ru") return value;
  } catch {
    /* Private browsing can disable storage. */
  }
  return "uz";
}
const Language = createContext<{ lang: Lang; change: (l: Lang) => void }>({
  lang: "uz",
  change: () => {},
});
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, change] = useState<Lang>(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = "Exam Atmos · " + messages.title[index[lang]];
    try {
      localStorage.setItem(storageKey, lang);
    } catch {
      /* Session-only selection. */
    }
  }, [lang]);
  return (
    <Language.Provider value={{ lang, change }}>{children}</Language.Provider>
  );
}
export function useLanguage() {
  const { lang, change } = useContext(Language);
  const i = index[lang];
  const t = (key: Key) => messages[key][i];
  const name = (v: string) => catalog.get(v)?.[i] ?? v;
  const question = (n: number) =>
    lang === "uz" ? n + "-savol" : t("body") + " " + n;
  const count = (n: number) => {
    if (lang === "uz") return n + " savol";
    if (lang === "en") return n + (n === 1 ? " question" : " questions");
    const form = new Intl.PluralRules("ru").select(n);
    return (
      n +
      " " +
      (form === "one" ? "вопрос" : form === "few" ? "вопроса" : "вопросов")
    );
  };
  return { t, name, lang, change, question, count };
}
export function LanguagePicker() {
  const { lang, change, t } = useLanguage();
  return (
    <div className="language">
      <Globe />
      <span>{lang.toUpperCase()}</span>
      <ChevronDown />
      <select
        aria-label={t("language")}
        value={lang}
        onChange={(event) => change(event.target.value as Lang)}
      >
        {Object.entries(languages).map(([id, label]) => (
          <option key={id} lang={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
