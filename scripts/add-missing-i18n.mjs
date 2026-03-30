/**
 * Script to add all missing i18n translation keys.
 * Run once: node scripts/add-missing-i18n.mjs
 */
import fs from "fs";

const filePath = "src/lib/i18n.ts";
let content = fs.readFileSync(filePath, "utf-8");

// ===== DEFINE ALL MISSING KEYS PER SECTION =====
// Each section maps to { en, es, fr, ru, ar } values

const missingKeys = {
  // --- Keys to add to EXISTING sections ---

  academics: {
    resource_library: {
      en: "Academic Library",
      es: "Biblioteca Académica",
      fr: "Bibliothèque Académique",
      ru: "Академическая библиотека",
      ar: "المكتبة الأكاديمية",
    },
    resource_library_desc: {
      en: "Access academic journals, books, and research databases.",
      es: "Acceda a revistas académicas, libros y bases de datos.",
      fr: "Accédez aux revues académiques, livres et bases de données.",
      ru: "Доступ к академическим журналам, книгам и базам данных.",
      ar: "الوصول إلى المجلات الأكاديمية والكتب وقواعد البيانات.",
    },
    resource_materials: {
      en: "Course Materials",
      es: "Materiales del Curso",
      fr: "Matériel de Cours",
      ru: "Учебные материалы",
      ar: "مواد الدورة",
    },
    resource_materials_desc: {
      en: "Download lecture notes, slides, and supplementary materials.",
      es: "Descargue apuntes, diapositivas y materiales complementarios.",
      fr: "Téléchargez les notes de cours, diapositives et suppléments.",
      ru: "Скачайте конспекты лекций, слайды и дополнительные материалы.",
      ar: "تحميل ملاحظات المحاضرات والشرائح والمواد التكميلية.",
    },
    resource_online: {
      en: "Online Resources",
      es: "Recursos en Línea",
      fr: "Ressources en Ligne",
      ru: "Онлайн-ресурсы",
      ar: "الموارد عبر الإنترنت",
    },
    resource_online_desc: {
      en: "Access online learning platforms and digital tools.",
      es: "Acceda a plataformas de aprendizaje en línea y herramientas digitales.",
      fr: "Accédez aux plateformes d'apprentissage en ligne et outils numériques.",
      ru: "Доступ к онлайн-платформам обучения и цифровым инструментам.",
      ar: "الوصول إلى منصات التعلم عبر الإنترنت والأدوات الرقمية.",
    },
  },

  admin_ops: {
    access_control: {
      en: "Manage access control",
      es: "Gestionar control de acceso",
      fr: "Gérer le contrôle d'accès",
      ru: "Управление контролем доступа",
      ar: "إدارة التحكم في الوصول",
    },
    add_user: {
      en: "Add User",
      es: "Agregar Usuario",
      fr: "Ajouter un Utilisateur",
      ru: "Добавить пользователя",
      ar: "إضافة مستخدم",
    },
    announcements: {
      en: "Announcements",
      es: "Anuncios",
      fr: "Annonces",
      ru: "Объявления",
      ar: "الإعلانات",
    },
    create_user: {
      en: "Create User",
      es: "Crear Usuario",
      fr: "Créer un Utilisateur",
      ru: "Создать пользователя",
      ar: "إنشاء مستخدم",
    },
    delete_user: {
      en: "Delete User",
      es: "Eliminar Usuario",
      fr: "Supprimer l'Utilisateur",
      ru: "Удалить пользователя",
      ar: "حذف المستخدم",
    },
    edit_user: {
      en: "Edit User",
      es: "Editar Usuario",
      fr: "Modifier l'Utilisateur",
      ru: "Редактировать пользователя",
      ar: "تعديل المستخدم",
    },
    inventory: {
      en: "Inventory",
      es: "Inventario",
      fr: "Inventaire",
      ru: "Инвентарь",
      ar: "المخزون",
    },
    invitation_failed: {
      en: "Failed to send invitation",
      es: "Error al enviar la invitación",
      fr: "Échec de l'envoi de l'invitation",
      ru: "Не удалось отправить приглашение",
      ar: "فشل إرسال الدعوة",
    },
    invitation_sent: {
      en: "Invitation sent",
      es: "Invitación enviada",
      fr: "Invitation envoyée",
      ru: "Приглашение отправлено",
      ar: "تم إرسال الدعوة",
    },
    invitations: {
      en: "Invitations",
      es: "Invitaciones",
      fr: "Invitations",
      ru: "Приглашения",
      ar: "الدعوات",
    },
    invite: {
      en: "Invite",
      es: "Invitar",
      fr: "Inviter",
      ru: "Пригласить",
      ar: "دعوة",
    },
    no_users: {
      en: "No users found",
      es: "No se encontraron usuarios",
      fr: "Aucun utilisateur trouvé",
      ru: "Пользователи не найдены",
      ar: "لم يتم العثور على مستخدمين",
    },
    resend: {
      en: "Resend",
      es: "Reenviar",
      fr: "Renvoyer",
      ru: "Отправить повторно",
      ar: "إعادة الإرسال",
    },
    resent: {
      en: "Resent",
      es: "Reenviado",
      fr: "Renvoyé",
      ru: "Отправлено повторно",
      ar: "أُعيد الإرسال",
    },
    revoke: {
      en: "Revoke",
      es: "Revocar",
      fr: "Révoquer",
      ru: "Отозвать",
      ar: "إلغاء",
    },
    revoked: {
      en: "Revoked",
      es: "Revocado",
      fr: "Révoqué",
      ru: "Отозвано",
      ar: "تم الإلغاء",
    },
    roles_permissions: {
      en: "Roles & Permissions",
      es: "Roles y Permisos",
      fr: "Rôles et Permissions",
      ru: "Роли и разрешения",
      ar: "الأدوار والأذونات",
    },
    search_users: {
      en: "Search users...",
      es: "Buscar usuarios...",
      fr: "Rechercher des utilisateurs...",
      ru: "Поиск пользователей...",
      ar: "البحث عن مستخدمين...",
    },
    system_role: {
      en: "System role",
      es: "Rol del sistema",
      fr: "Rôle système",
      ru: "Системная роль",
      ar: "دور النظام",
    },
    total_users: {
      en: "users",
      es: "usuarios",
      fr: "utilisateurs",
      ru: "пользователей",
      ar: "مستخدمين",
    },
    transportation: {
      en: "Transportation",
      es: "Transporte",
      fr: "Transport",
      ru: "Транспорт",
      ar: "النقل",
    },
    user_details: {
      en: "User Details",
      es: "Detalles del Usuario",
      fr: "Détails de l'Utilisateur",
      ru: "Детали пользователя",
      ar: "تفاصيل المستخدم",
    },
    users: {
      en: "User Management",
      es: "Gestión de Usuarios",
      fr: "Gestion des Utilisateurs",
      ru: "Управление пользователями",
      ar: "إدارة المستخدمين",
    },
    view_permissions: {
      en: "View Permissions",
      es: "Ver Permisos",
      fr: "Voir les Permissions",
      ru: "Просмотреть разрешения",
      ar: "عرض الأذونات",
    },
  },

  admissions: {
    applications: {
      en: "Applications",
      es: "Solicitudes",
      fr: "Candidatures",
      ru: "Заявки",
      ar: "الطلبات",
    },
    documents: {
      en: "Documents",
      es: "Documentos",
      fr: "Documents",
      ru: "Документы",
      ar: "المستندات",
    },
    inquiries: {
      en: "Inquiries",
      es: "Consultas",
      fr: "Demandes",
      ru: "Запросы",
      ar: "الاستفسارات",
    },
  },

  common: {
    action: {
      en: "Action",
      es: "Acción",
      fr: "Action",
      ru: "Действие",
      ar: "إجراء",
    },
    close: {
      en: "Close",
      es: "Cerrar",
      fr: "Fermer",
      ru: "Закрыть",
      ar: "إغلاق",
    },
    create: {
      en: "Create",
      es: "Crear",
      fr: "Créer",
      ru: "Создать",
      ar: "إنشاء",
    },
    description: {
      en: "Description",
      es: "Descripción",
      fr: "Description",
      ru: "Описание",
      ar: "الوصف",
    },
    details: {
      en: "Details",
      es: "Detalles",
      fr: "Détails",
      ru: "Детали",
      ar: "التفاصيل",
    },
    disabled: {
      en: "Disabled",
      es: "Deshabilitado",
      fr: "Désactivé",
      ru: "Отключено",
      ar: "معطل",
    },
    email: {
      en: "Email",
      es: "Correo Electrónico",
      fr: "E-mail",
      ru: "Электронная почта",
      ar: "البريد الإلكتروني",
    },
    enabled: {
      en: "Enabled",
      es: "Habilitado",
      fr: "Activé",
      ru: "Включено",
      ar: "مفعل",
    },
    failed: {
      en: "Failed",
      es: "Fallido",
      fr: "Échoué",
      ru: "Ошибка",
      ar: "فشل",
    },
    filter: {
      en: "Filter",
      es: "Filtrar",
      fr: "Filtrer",
      ru: "Фильтр",
      ar: "تصفية",
    },
    first_name: {
      en: "First Name",
      es: "Nombre",
      fr: "Prénom",
      ru: "Имя",
      ar: "الاسم الأول",
    },
    grade: {
      en: "Grade",
      es: "Grado",
      fr: "Classe",
      ru: "Класс",
      ar: "الصف",
    },
    joined: {
      en: "Joined",
      es: "Se unió",
      fr: "Inscrit",
      ru: "Присоединился",
      ar: "انضم",
    },
    last_name: {
      en: "Last Name",
      es: "Apellido",
      fr: "Nom de Famille",
      ru: "Фамилия",
      ar: "اسم العائلة",
    },
    name: {
      en: "Name",
      es: "Nombre",
      fr: "Nom",
      ru: "Имя",
      ar: "الاسم",
    },
    of: {
      en: "of",
      es: "de",
      fr: "de",
      ru: "из",
      ar: "من",
    },
    optional: {
      en: "optional",
      es: "opcional",
      fr: "optionnel",
      ru: "необязательно",
      ar: "اختياري",
    },
    page: {
      en: "Page",
      es: "Página",
      fr: "Page",
      ru: "Страница",
      ar: "صفحة",
    },
    password: {
      en: "Password",
      es: "Contraseña",
      fr: "Mot de Passe",
      ru: "Пароль",
      ar: "كلمة المرور",
    },
    remove: {
      en: "Remove",
      es: "Eliminar",
      fr: "Supprimer",
      ru: "Удалить",
      ar: "إزالة",
    },
    restore: {
      en: "Restore",
      es: "Restaurar",
      fr: "Restaurer",
      ru: "Восстановить",
      ar: "استعادة",
    },
    role: {
      en: "Role",
      es: "Rol",
      fr: "Rôle",
      ru: "Роль",
      ar: "الدور",
    },
    save_changes: {
      en: "Save Changes",
      es: "Guardar Cambios",
      fr: "Enregistrer les Modifications",
      ru: "Сохранить изменения",
      ar: "حفظ التغييرات",
    },
    unnamed: {
      en: "Unnamed",
      es: "Sin nombre",
      fr: "Sans nom",
      ru: "Без имени",
      ar: "بدون اسم",
    },
    user: {
      en: "User",
      es: "Usuario",
      fr: "Utilisateur",
      ru: "Пользователь",
      ar: "المستخدم",
    },
    view: {
      en: "View",
      es: "Ver",
      fr: "Voir",
      ru: "Просмотр",
      ar: "عرض",
    },
  },

  credentials: {
    badges_title: {
      en: "Badges",
      es: "Insignias",
      fr: "Badges",
      ru: "Значки",
      ar: "الشارات",
    },
    manage_digital: {
      en: "Manage digital badges and achievements",
      es: "Gestionar insignias digitales y logros",
      fr: "Gérer les badges numériques et réalisations",
      ru: "Управление цифровыми значками и достижениями",
      ar: "إدارة الشارات الرقمية والإنجازات",
    },
    no_badges: {
      en: "No badges found",
      es: "No se encontraron insignias",
      fr: "Aucun badge trouvé",
      ru: "Значки не найдены",
      ar: "لم يتم العثور على شارات",
    },
  },

  finance: {
    budget_planning: {
      en: "Budget Planning",
      es: "Planificación Presupuestaria",
      fr: "Planification Budgétaire",
      ru: "Бюджетное планирование",
      ar: "التخطيط المالي",
    },
  },

  strategic: {
    achieved: {
      en: "Achieved",
      es: "Logrado",
      fr: "Atteint",
      ru: "Достигнуто",
      ar: "تم تحقيقه",
    },
    milestones_title: {
      en: "Milestones",
      es: "Hitos",
      fr: "Jalons",
      ru: "Вехи",
      ar: "المعالم",
    },
    monitor_kpis: {
      en: "Monitor key performance indicators",
      es: "Monitorear indicadores clave de rendimiento",
      fr: "Surveiller les indicateurs clés de performance",
      ru: "Мониторинг ключевых показателей эффективности",
      ar: "مراقبة مؤشرات الأداء الرئيسية",
    },
    new_milestone: {
      en: "New Milestone",
      es: "Nuevo Hito",
      fr: "Nouveau Jalon",
      ru: "Новая веха",
      ar: "معلم جديد",
    },
    no_kpis: {
      en: "No KPIs set",
      es: "Sin KPIs configurados",
      fr: "Aucun KPI défini",
      ru: "KPI не заданы",
      ar: "لا توجد مؤشرات أداء",
    },
    target: {
      en: "Target",
      es: "Meta",
      fr: "Objectif",
      ru: "Цель",
      ar: "الهدف",
    },
    upcoming: {
      en: "Upcoming",
      es: "Próximo",
      fr: "À venir",
      ru: "Предстоящие",
      ar: "القادمة",
    },
  },

  student: {
    course_details: {
      en: "Course Details",
      es: "Detalles del Curso",
      fr: "Détails du Cours",
      ru: "Детали курса",
      ar: "تفاصيل الدورة",
    },
    course_id: {
      en: "Course ID",
      es: "ID del Curso",
      fr: "ID du Cours",
      ru: "ID курса",
      ar: "رقم الدورة",
    },
    credits: {
      en: "Credits",
      es: "Créditos",
      fr: "Crédits",
      ru: "Кредиты",
      ar: "الساعات المعتمدة",
    },
    department: {
      en: "Department",
      es: "Departamento",
      fr: "Département",
      ru: "Отделение",
      ar: "القسم",
    },
    grade: {
      en: "Grade",
      es: "Calificación",
      fr: "Note",
      ru: "Оценка",
      ar: "الدرجة",
    },
    lectures: {
      en: "Lectures",
      es: "Clases",
      fr: "Cours",
      ru: "Лекции",
      ar: "المحاضرات",
    },
    materials: {
      en: "Materials",
      es: "Materiales",
      fr: "Matériels",
      ru: "Материалы",
      ar: "المواد",
    },
    my_classes: {
      en: "My Classes",
      es: "Mis Clases",
      fr: "Mes Cours",
      ru: "Мои занятия",
      ar: "صفوفي",
    },
    view_details: {
      en: "View Details",
      es: "Ver Detalles",
      fr: "Voir les Détails",
      ru: "Подробнее",
      ar: "عرض التفاصيل",
    },
  },

  teacher: {
    classDetail: {
      en: "Class Detail",
      es: "Detalle de Clase",
      fr: "Détail de la Classe",
      ru: "Детали класса",
      ar: "تفاصيل الصف",
    },
    room: {
      en: "Room",
      es: "Aula",
      fr: "Salle",
      ru: "Аудитория",
      ar: "الغرفة",
    },
    schedule: {
      en: "Schedule",
      es: "Horario",
      fr: "Emploi du temps",
      ru: "Расписание",
      ar: "الجدول",
    },
    studentDetail: {
      en: "Student Detail",
      es: "Detalle del Estudiante",
      fr: "Détail de l'Étudiant",
      ru: "Детали ученика",
      ar: "تفاصيل الطالب",
    },
  },

  // --- NEW SECTIONS (don't exist yet) ---
};

// New sections to add entirely
const newSections = {
  skills: {
    add: {
      en: "Add Skill",
      es: "Agregar Habilidad",
      fr: "Ajouter une Compétence",
      ru: "Добавить навык",
      ar: "إضافة مهارة",
    },
    add_skill: {
      en: "Add Skill",
      es: "Agregar Habilidad",
      fr: "Ajouter une Compétence",
      ru: "Добавить навык",
      ar: "إضافة مهارة",
    },
    all: {
      en: "All Skills",
      es: "Todas las Habilidades",
      fr: "Toutes les Compétences",
      ru: "Все навыки",
      ar: "جميع المهارات",
    },
    all_categories: {
      en: "All Categories",
      es: "Todas las Categorías",
      fr: "Toutes les Catégories",
      ru: "Все категории",
      ar: "جميع الفئات",
    },
    avg_progress: {
      en: "Avg Progress",
      es: "Progreso Promedio",
      fr: "Progrès Moyen",
      ru: "Средний прогресс",
      ar: "متوسط التقدم",
    },
    by_category: {
      en: "By Category",
      es: "Por Categoría",
      fr: "Par Catégorie",
      ru: "По категории",
      ar: "حسب الفئة",
    },
    category: {
      en: "Category",
      es: "Categoría",
      fr: "Catégorie",
      ru: "Категория",
      ar: "الفئة",
    },
    created: {
      en: "Skill added successfully",
      es: "Habilidad agregada exitosamente",
      fr: "Compétence ajoutée avec succès",
      ru: "Навык успешно добавлен",
      ar: "تمت إضافة المهارة بنجاح",
    },
    deleted: {
      en: "Skill removed",
      es: "Habilidad eliminada",
      fr: "Compétence supprimée",
      ru: "Навык удалён",
      ar: "تم حذف المهارة",
    },
    level: {
      en: "Level",
      es: "Nivel",
      fr: "Niveau",
      ru: "Уровень",
      ar: "المستوى",
    },
    name: {
      en: "Skill Name",
      es: "Nombre de Habilidad",
      fr: "Nom de la Compétence",
      ru: "Название навыка",
      ar: "اسم المهارة",
    },
    no_results: {
      en: "No skills found",
      es: "No se encontraron habilidades",
      fr: "Aucune compétence trouvée",
      ru: "Навыки не найдены",
      ar: "لم يتم العثور على مهارات",
    },
    notes: {
      en: "Notes",
      es: "Notas",
      fr: "Notes",
      ru: "Заметки",
      ar: "ملاحظات",
    },
    pending: {
      en: "Pending",
      es: "Pendiente",
      fr: "En attente",
      ru: "В ожидании",
      ar: "معلق",
    },
    progress: {
      en: "Progress",
      es: "Progreso",
      fr: "Progrès",
      ru: "Прогресс",
      ar: "التقدم",
    },
    search: {
      en: "Search skills...",
      es: "Buscar habilidades...",
      fr: "Rechercher des compétences...",
      ru: "Поиск навыков...",
      ar: "البحث عن مهارات...",
    },
    stats: {
      en: "Stats",
      es: "Estadísticas",
      fr: "Statistiques",
      ru: "Статистика",
      ar: "الإحصائيات",
    },
    student_id: {
      en: "Student ID",
      es: "ID del Estudiante",
      fr: "ID Étudiant",
      ru: "ID ученика",
      ar: "رقم الطالب",
    },
    subtitle: {
      en: "Track, verify, and manage student competencies",
      es: "Seguir, verificar y gestionar las competencias de los estudiantes",
      fr: "Suivre, vérifier et gérer les compétences des étudiants",
      ru: "Отслеживайте, проверяйте и управляйте компетенциями учеников",
      ar: "تتبع وتحقق من كفاءات الطلاب وإدارتها",
    },
    title: {
      en: "Skills Tracking",
      es: "Seguimiento de Habilidades",
      fr: "Suivi des Compétences",
      ru: "Отслеживание навыков",
      ar: "تتبع المهارات",
    },
    total: {
      en: "Total Skills",
      es: "Total de Habilidades",
      fr: "Total des Compétences",
      ru: "Всего навыков",
      ar: "إجمالي المهارات",
    },
    verified: {
      en: "Verified",
      es: "Verificado",
      fr: "Vérifié",
      ru: "Проверено",
      ar: "تم التحقق",
    },
    verified_count: {
      en: "Verified",
      es: "Verificadas",
      fr: "Vérifiées",
      ru: "Проверено",
      ar: "تم التحقق",
    },
    verified_success: {
      en: "Skill verified",
      es: "Habilidad verificada",
      fr: "Compétence vérifiée",
      ru: "Навык подтверждён",
      ar: "تم التحقق من المهارة",
    },
    verified_tag: {
      en: "Verified",
      es: "Verificado",
      fr: "Vérifié",
      ru: "Подтверждено",
      ar: "موثق",
    },
    verify: {
      en: "Verify",
      es: "Verificar",
      fr: "Vérifier",
      ru: "Подтвердить",
      ar: "تحقق",
    },
  },

  studyplans: {
    active: {
      en: "Active",
      es: "Activo",
      fr: "Actif",
      ru: "Активные",
      ar: "نشط",
    },
    ai_description: {
      en: "Our AI analyzes student grades and skills to create personalized learning paths",
      es: "Nuestra IA analiza las calificaciones y habilidades del estudiante para crear rutas de aprendizaje personalizadas",
      fr: "Notre IA analyse les notes et compétences des étudiants pour créer des parcours d'apprentissage personnalisés",
      ru: "Наш ИИ анализирует оценки и навыки учеников для создания персонализированных путей обучения",
      ar: "يحلل الذكاء الاصطناعي درجات الطلاب ومهاراتهم لإنشاء مسارات تعلم مخصصة",
    },
    ai_feature1: {
      en: "Personalized Goals",
      es: "Metas Personalizadas",
      fr: "Objectifs Personnalisés",
      ru: "Персональные цели",
      ar: "أهداف مخصصة",
    },
    ai_feature2: {
      en: "Weekly Schedule",
      es: "Horario Semanal",
      fr: "Emploi du Temps Hebdomadaire",
      ru: "Еженедельное расписание",
      ar: "جدول أسبوعي",
    },
    ai_feature3: {
      en: "AI Feedback",
      es: "Retroalimentación IA",
      fr: "Retour IA",
      ru: "Обратная связь ИИ",
      ar: "ملاحظات الذكاء الاصطناعي",
    },
    ai_feedback: {
      en: "AI Feedback",
      es: "Retroalimentación IA",
      fr: "Retour IA",
      ru: "Обратная связь ИИ",
      ar: "ملاحظات الذكاء الاصطناعي",
    },
    ai_gen: {
      en: "AI Generate",
      es: "Generar con IA",
      fr: "Génération IA",
      ru: "Генерация ИИ",
      ar: "إنشاء بالذكاء الاصطناعي",
    },
    ai_title: {
      en: "AI-Powered Study Plan Generator",
      es: "Generador de Planes de Estudio con IA",
      fr: "Générateur de Plans d'Études par IA",
      ru: "Генератор учебных планов на основе ИИ",
      ar: "مولد خطط الدراسة بالذكاء الاصطناعي",
    },
    all: {
      en: "All Plans",
      es: "Todos los Planes",
      fr: "Tous les Plans",
      ru: "Все планы",
      ar: "جميع الخطط",
    },
    avg_progress: {
      en: "Avg Progress",
      es: "Progreso Promedio",
      fr: "Progrès Moyen",
      ru: "Средний прогресс",
      ar: "متوسط التقدم",
    },
    completed: {
      en: "Completed",
      es: "Completado",
      fr: "Terminé",
      ru: "Завершено",
      ar: "مكتمل",
    },
    create: {
      en: "Create Plan",
      es: "Crear Plan",
      fr: "Créer un Plan",
      ru: "Создать план",
      ar: "إنشاء خطة",
    },
    create_plan: {
      en: "Create Study Plan",
      es: "Crear Plan de Estudio",
      fr: "Créer un Plan d'Études",
      ru: "Создать учебный план",
      ar: "إنشاء خطة دراسية",
    },
    created: {
      en: "Plan created successfully",
      es: "Plan creado exitosamente",
      fr: "Plan créé avec succès",
      ru: "План успешно создан",
      ar: "تم إنشاء الخطة بنجاح",
    },
    generate: {
      en: "Generate",
      es: "Generar",
      fr: "Générer",
      ru: "Сгенерировать",
      ar: "إنشاء",
    },
    generated: {
      en: "Study plan generated successfully!",
      es: "¡Plan de estudio generado exitosamente!",
      fr: "Plan d'études généré avec succès !",
      ru: "Учебный план успешно сгенерирован!",
      ar: "تم إنشاء خطة الدراسة بنجاح!",
    },
    generating: {
      en: "Generating...",
      es: "Generando...",
      fr: "Génération en cours...",
      ru: "Генерация...",
      ar: "جارٍ الإنشاء...",
    },
    no_plans: {
      en: "No study plans found",
      es: "No se encontraron planes de estudio",
      fr: "Aucun plan d'études trouvé",
      ru: "Учебные планы не найдены",
      ar: "لم يتم العثور على خطط دراسية",
    },
    progress: {
      en: "Progress",
      es: "Progreso",
      fr: "Progrès",
      ru: "Прогресс",
      ar: "التقدم",
    },
    schedule: {
      en: "Schedule",
      es: "Horario",
      fr: "Emploi du temps",
      ru: "Расписание",
      ar: "الجدول",
    },
    search: {
      en: "Search plans...",
      es: "Buscar planes...",
      fr: "Rechercher des plans...",
      ru: "Поиск планов...",
      ar: "البحث عن خطط...",
    },
    subtitle: {
      en: "Personalized learning paths powered by AI",
      es: "Rutas de aprendizaje personalizadas con IA",
      fr: "Parcours d'apprentissage personnalisés par IA",
      ru: "Персонализированные пути обучения на основе ИИ",
      ar: "مسارات تعلم مخصصة مدعومة بالذكاء الاصطناعي",
    },
    title: {
      en: "AI Study Plans",
      es: "Planes de Estudio IA",
      fr: "Plans d'Études IA",
      ru: "ИИ Учебные планы",
      ar: "خطط الدراسة الذكية",
    },
    total: {
      en: "Total Plans",
      es: "Total de Planes",
      fr: "Total des Plans",
      ru: "Всего планов",
      ar: "إجمالي الخطط",
    },
  },

  exams: {
    schedule_title: {
      en: "Exam Schedule",
      es: "Calendario de Exámenes",
      fr: "Calendrier des Examens",
      ru: "Расписание экзаменов",
      ar: "جدول الامتحانات",
    },
  },

  notifications: {
    markAllRead: {
      en: "Mark All Read",
      es: "Marcar Todo como Leído",
      fr: "Tout Marquer comme Lu",
      ru: "Отметить всё прочитанным",
      ar: "تعليم الكل كمقروء",
    },
  },

  approvals: {
    subtitle: {
      en: "Review and manage approval requests",
      es: "Revisar y gestionar solicitudes de aprobación",
      fr: "Examiner et gérer les demandes d'approbation",
      ru: "Просмотр и управление запросами на утверждение",
      ar: "مراجعة وإدارة طلبات الموافقة",
    },
    title: {
      en: "Approvals",
      es: "Aprobaciones",
      fr: "Approbations",
      ru: "Утверждения",
      ar: "الموافقات",
    },
  },

  collaboration: {
    rooms: {
      en: "Collaboration Rooms",
      es: "Salas de Colaboración",
      fr: "Salles de Collaboration",
      ru: "Комнаты для совместной работы",
      ar: "غرف التعاون",
    },
  },

  communication: {
    new_message: {
      en: "New Message",
      es: "Nuevo Mensaje",
      fr: "Nouveau Message",
      ru: "Новое сообщение",
      ar: "رسالة جديدة",
    },
  },

  alumni: {
    donations: {
      en: "Donations",
      es: "Donaciones",
      fr: "Dons",
      ru: "Пожертвования",
      ar: "التبرعات",
    },
  },
};

// ===== HELPER: Insert keys into an existing section =====
function addKeysToExistingSection(fileContent, sectionName, keys, lang) {
  // Find the section in the given language block
  // We look for: sectionName: { ... }, and insert before the closing }

  // Strategy: find all occurrences of sectionName and pick the one for the right language
  const langStarts = {};
  const lines = fileContent.split("\n");

  // Find where each language block begins
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    for (const l of ["en", "es", "fr", "ru", "ar"]) {
      if (trimmed === `${l}: {`) {
        langStarts[l] = i;
      }
    }
  }

  // Find the section within the language block
  const langStart = langStarts[lang];
  const nextLangs = Object.entries(langStarts)
    .filter(([, v]) => v > langStart)
    .sort((a, b) => a[1] - b[1]);
  const langEnd = nextLangs.length > 0 ? nextLangs[0][1] : lines.length;

  // Find the section header within the language range
  let sectionLineIdx = -1;
  for (let i = langStart; i < langEnd; i++) {
    if (lines[i].trim().startsWith(`${sectionName}: {`)) {
      sectionLineIdx = i;
      break;
    }
  }

  if (sectionLineIdx === -1) return fileContent; // Section not found in this language

  // Find the closing brace of this section by counting braces
  let braceCount = 0;
  let closingIdx = -1;
  for (let i = sectionLineIdx; i < langEnd; i++) {
    braceCount += (lines[i].match(/\{/g) || []).length;
    braceCount -= (lines[i].match(/\}/g) || []).length;
    if (braceCount === 0) {
      closingIdx = i;
      break;
    }
  }

  if (closingIdx === -1) return fileContent;

  // Build new key lines with proper indentation
  const indent = "        "; // 8 spaces
  const newLines = [];
  for (const [key, translations] of Object.entries(keys)) {
    const value = translations[lang];
    if (value !== undefined) {
      // Escape single quotes in value
      const escaped = value.replace(/'/g, "\\'");
      newLines.push(`${indent}${key}: '${escaped}',`);
    }
  }

  // Insert before the closing brace line
  lines.splice(closingIdx, 0, ...newLines);
  return lines.join("\n");
}

// ===== HELPER: Add a new section to a language block =====
function addNewSection(fileContent, sectionName, keys, lang) {
  const lines = fileContent.split("\n");

  // Find where each language block begins
  const langStarts = {};
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    for (const l of ["en", "es", "fr", "ru", "ar"]) {
      if (trimmed === `${l}: {`) {
        langStarts[l] = i;
      }
    }
  }

  const langStart = langStarts[lang];
  const nextLangs = Object.entries(langStarts)
    .filter(([, v]) => v > langStart)
    .sort((a, b) => a[1] - b[1]);
  const langEnd = nextLangs.length > 0 ? nextLangs[0][1] : lines.length;

  // Find the 'transport: {' section (last section) closing to insert after it
  // Or find the last '}' before the language block end
  // Find the line with just '}' that closes the translation object (2nd-to-last closing brace)

  // Find the 'transport' section (known to be last in each language)
  let transportIdx = -1;
  for (let i = langStart; i < langEnd; i++) {
    if (lines[i].trim().startsWith("transport: {")) {
      transportIdx = i;
      break;
    }
  }

  let insertAfterIdx;
  if (transportIdx !== -1) {
    // Find closing of transport section
    let braceCount = 0;
    for (let i = transportIdx; i < langEnd; i++) {
      braceCount += (lines[i].match(/\{/g) || []).length;
      braceCount -= (lines[i].match(/\}/g) || []).length;
      if (braceCount === 0) {
        insertAfterIdx = i;
        break;
      }
    }
  }

  if (insertAfterIdx === undefined) return fileContent;

  // Check if the closing line has a comma, if not add one
  if (!lines[insertAfterIdx].trim().endsWith(",")) {
    // The transport closing might be just '}' — we need to handle the comma on the line before
    // Actually for the last item, there's no comma after the closing brace
    // We need to add a comma after the transport section's closing
    // Check: if it ends with '}' add comma
    lines[insertAfterIdx] = lines[insertAfterIdx].replace(/\}(\s*)$/, "},$1");
  }

  const indent = "      "; // 6 spaces for section
  const keyIndent = "        "; // 8 spaces for keys

  const newLines = [`${indent}${sectionName}: {`];
  for (const [key, translations] of Object.entries(keys)) {
    const value = translations[lang];
    if (value !== undefined) {
      const escaped = value.replace(/'/g, "\\'");
      newLines.push(`${keyIndent}${key}: '${escaped}',`);
    }
  }
  newLines.push(`${indent}}`);

  lines.splice(insertAfterIdx + 1, 0, ...newLines);
  return lines.join("\n");
}

// ===== APPLY ALL CHANGES =====

const langs = ["en", "es", "fr", "ru", "ar"];

// 1. Add keys to existing sections
for (const [sectionName, keys] of Object.entries(missingKeys)) {
  for (const lang of langs) {
    content = addKeysToExistingSection(content, sectionName, keys, lang);
  }
}

// 2. Add new sections
for (const [sectionName, keys] of Object.entries(newSections)) {
  for (const lang of langs) {
    content = addNewSection(content, sectionName, keys, lang);
  }
}

fs.writeFileSync(filePath, content, "utf-8");
console.log("Done! Written updated i18n.ts");

// Verify by re-running the audit
const i18nContent = fs.readFileSync(filePath, "utf-8");
console.log("File size:", i18nContent.length, "chars");
console.log("Lines:", i18nContent.split("\n").length);
