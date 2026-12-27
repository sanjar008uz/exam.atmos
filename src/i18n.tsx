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
    "Talabalar auditoriyada imtihon topshirmoqda",
    "Студенты сдают экзамен в аудитории",
    "Students sitting an exam in a classroom",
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
  privacy: [
    "Maxfiylik va foydalanish",
    "Конфиденциальность и условия",
    "Privacy and terms",
  ],
  policy: [
    "Exam Atmos — imtihonlarga tayyorgarlik platformasi. Mashq natijalari rasmiy imtihon ballari hisoblanmaydi.",
    "Exam Atmos — платформа для подготовки к экзаменам. Результаты тренировок не являются официальными оценками.",
    "Exam Atmos is a practice platform. Practice scores do not count as official exam results.",
  ],
  data: [
    "Profil va mashq tarixi hisobingizda saqlanadi. Ma’lumotlaringizni o‘chirish uchun platforma boshqaruvchisiga murojaat qiling.",
    "В вашем аккаунте хранятся профиль и история тренировок. Для удаления данных обратитесь к администратору.",
    "Your profile and practice history are saved in your account. Contact the administrator to delete your data.",
  ],
  guideLogin: [
    "Google hisobingiz orqali kiring.",
    "Войдите через аккаунт Google.",
    "Sign in with your Google account.",
  ],
  guideDemo: ["Demo hisobga kiring.", "Войдите в деморежим.", "Open the demo."],
  guideChoose: [
    "Imtihon turi va fanni tanlang.",
    "Выберите тип экзамена и предмет.",
    "Choose your exam type and subject.",
  ],
  guideStart: [
    "Savollar soni va vaqtni belgilang. Sozlamalarni tekshirib, «Boshlash» tugmasini bosing.",
    "Укажите количество вопросов и время. Проверьте настройки и нажмите «Начать».",
    "Set the number of questions and time limit. Review the settings and select Start.",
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
