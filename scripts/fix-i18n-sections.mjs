/**
 * Fix script: Repair the mangled new sections in i18n.ts
 * The previous script merged all new sections into one 'alumni' section.
 * This script finds and replaces the mangled block with properly structured sections.
 */
import fs from "fs";

let content = fs.readFileSync("src/lib/i18n.ts", "utf-8");

// The new sections that need to be properly structured per language
const newSections = {
  alumni: {
    en: { donations: "Donations" },
    es: { donations: "Donaciones" },
    fr: { donations: "Dons" },
    ru: { donations: "Пожертвования" },
    ar: { donations: "التبرعات" },
  },
  communication: {
    en: { new_message: "New Message" },
    es: { new_message: "Nuevo Mensaje" },
    fr: { new_message: "Nouveau Message" },
    ru: { new_message: "Новое сообщение" },
    ar: { new_message: "رسالة جديدة" },
  },
  collaboration: {
    en: { rooms: "Collaboration Rooms" },
    es: { rooms: "Salas de Colaboración" },
    fr: { rooms: "Salles de Collaboration" },
    ru: { rooms: "Комнаты для совместной работы" },
    ar: { rooms: "غرف التعاون" },
  },
  approvals: {
    en: { subtitle: "Review and manage approval requests", title: "Approvals" },
    es: {
      subtitle: "Revisar y gestionar solicitudes de aprobación",
      title: "Aprobaciones",
    },
    fr: {
      subtitle: "Examiner et gérer les demandes d'approbation",
      title: "Approbations",
    },
    ru: {
      subtitle: "Просмотр и управление запросами на утверждение",
      title: "Утверждения",
    },
    ar: { subtitle: "مراجعة وإدارة طلبات الموافقة", title: "الموافقات" },
  },
  notifications: {
    en: { markAllRead: "Mark All Read" },
    es: { markAllRead: "Marcar Todo como Leído" },
    fr: { markAllRead: "Tout Marquer comme Lu" },
    ru: { markAllRead: "Отметить всё прочитанным" },
    ar: { markAllRead: "تعليم الكل كمقروء" },
  },
  exams: {
    en: { schedule_title: "Exam Schedule" },
    es: { schedule_title: "Calendario de Exámenes" },
    fr: { schedule_title: "Calendrier des Examens" },
    ru: { schedule_title: "Расписание экзаменов" },
    ar: { schedule_title: "جدول الامتحانات" },
  },
  studyplans: {
    en: {
      active: "Active",
      ai_description:
        "Our AI analyzes student grades and skills to create personalized learning paths",
      ai_feature1: "Personalized Goals",
      ai_feature2: "Weekly Schedule",
      ai_feature3: "AI Feedback",
      ai_feedback: "AI Feedback",
      ai_gen: "AI Generate",
      ai_title: "AI-Powered Study Plan Generator",
      all: "All Plans",
      avg_progress: "Avg Progress",
      completed: "Completed",
      create: "Create Plan",
      create_plan: "Create Study Plan",
      created: "Plan created successfully",
      generate: "Generate",
      generated: "Study plan generated successfully!",
      generating: "Generating...",
      no_plans: "No study plans found",
      progress: "Progress",
      schedule: "Schedule",
      search: "Search plans...",
      subtitle: "Personalized learning paths powered by AI",
      title: "AI Study Plans",
      total: "Total Plans",
    },
    es: {
      active: "Activo",
      ai_description:
        "Nuestra IA analiza las calificaciones y habilidades del estudiante para crear rutas de aprendizaje personalizadas",
      ai_feature1: "Metas Personalizadas",
      ai_feature2: "Horario Semanal",
      ai_feature3: "Retroalimentación IA",
      ai_feedback: "Retroalimentación IA",
      ai_gen: "Generar con IA",
      ai_title: "Generador de Planes de Estudio con IA",
      all: "Todos los Planes",
      avg_progress: "Progreso Promedio",
      completed: "Completado",
      create: "Crear Plan",
      create_plan: "Crear Plan de Estudio",
      created: "Plan creado exitosamente",
      generate: "Generar",
      generated: "¡Plan de estudio generado exitosamente!",
      generating: "Generando...",
      no_plans: "No se encontraron planes de estudio",
      progress: "Progreso",
      schedule: "Horario",
      search: "Buscar planes...",
      subtitle: "Rutas de aprendizaje personalizadas con IA",
      title: "Planes de Estudio IA",
      total: "Total de Planes",
    },
    fr: {
      active: "Actif",
      ai_description:
        "Notre IA analyse les notes et compétences des étudiants pour créer des parcours d'apprentissage personnalisés",
      ai_feature1: "Objectifs Personnalisés",
      ai_feature2: "Emploi du Temps Hebdomadaire",
      ai_feature3: "Retour IA",
      ai_feedback: "Retour IA",
      ai_gen: "Génération IA",
      ai_title: "Générateur de Plans d'Études par IA",
      all: "Tous les Plans",
      avg_progress: "Progrès Moyen",
      completed: "Terminé",
      create: "Créer un Plan",
      create_plan: "Créer un Plan d'Études",
      created: "Plan créé avec succès",
      generate: "Générer",
      generated: "Plan d'études généré avec succès !",
      generating: "Génération en cours...",
      no_plans: "Aucun plan d'études trouvé",
      progress: "Progrès",
      schedule: "Emploi du temps",
      search: "Rechercher des plans...",
      subtitle: "Parcours d'apprentissage personnalisés par IA",
      title: "Plans d'Études IA",
      total: "Total des Plans",
    },
    ru: {
      active: "Активные",
      ai_description:
        "Наш ИИ анализирует оценки и навыки учеников для создания персонализированных путей обучения",
      ai_feature1: "Персональные цели",
      ai_feature2: "Еженедельное расписание",
      ai_feature3: "Обратная связь ИИ",
      ai_feedback: "Обратная связь ИИ",
      ai_gen: "Генерация ИИ",
      ai_title: "Генератор учебных планов на основе ИИ",
      all: "Все планы",
      avg_progress: "Средний прогресс",
      completed: "Завершено",
      create: "Создать план",
      create_plan: "Создать учебный план",
      created: "План успешно создан",
      generate: "Сгенерировать",
      generated: "Учебный план успешно сгенерирован!",
      generating: "Генерация...",
      no_plans: "Учебные планы не найдены",
      progress: "Прогресс",
      schedule: "Расписание",
      search: "Поиск планов...",
      subtitle: "Персонализированные пути обучения на основе ИИ",
      title: "ИИ Учебные планы",
      total: "Всего планов",
    },
    ar: {
      active: "نشط",
      ai_description:
        "يحلل الذكاء الاصطناعي درجات الطلاب ومهاراتهم لإنشاء مسارات تعلم مخصصة",
      ai_feature1: "أهداف مخصصة",
      ai_feature2: "جدول أسبوعي",
      ai_feature3: "ملاحظات الذكاء الاصطناعي",
      ai_feedback: "ملاحظات الذكاء الاصطناعي",
      ai_gen: "إنشاء بالذكاء الاصطناعي",
      ai_title: "مولد خطط الدراسة بالذكاء الاصطناعي",
      all: "جميع الخطط",
      avg_progress: "متوسط التقدم",
      completed: "مكتمل",
      create: "إنشاء خطة",
      create_plan: "إنشاء خطة دراسية",
      created: "تم إنشاء الخطة بنجاح",
      generate: "إنشاء",
      generated: "تم إنشاء خطة الدراسة بنجاح!",
      generating: "جارٍ الإنشاء...",
      no_plans: "لم يتم العثور على خطط دراسية",
      progress: "التقدم",
      schedule: "الجدول",
      search: "البحث عن خطط...",
      subtitle: "مسارات تعلم مخصصة مدعومة بالذكاء الاصطناعي",
      title: "خطط الدراسة الذكية",
      total: "إجمالي الخطط",
    },
  },
  skills: {
    en: {
      add: "Add Skill",
      add_skill: "Add Skill",
      all: "All Skills",
      all_categories: "All Categories",
      avg_progress: "Avg Progress",
      by_category: "By Category",
      category: "Category",
      created: "Skill added successfully",
      deleted: "Skill removed",
      level: "Level",
      name: "Skill Name",
      no_results: "No skills found",
      notes: "Notes",
      pending: "Pending",
      progress: "Progress",
      search: "Search skills...",
      stats: "Stats",
      student_id: "Student ID",
      subtitle: "Track, verify, and manage student competencies",
      title: "Skills Tracking",
      total: "Total Skills",
      verified: "Verified",
      verified_count: "Verified",
      verified_success: "Skill verified",
      verified_tag: "Verified",
      verify: "Verify",
    },
    es: {
      add: "Agregar Habilidad",
      add_skill: "Agregar Habilidad",
      all: "Todas las Habilidades",
      all_categories: "Todas las Categorías",
      avg_progress: "Progreso Promedio",
      by_category: "Por Categoría",
      category: "Categoría",
      created: "Habilidad agregada exitosamente",
      deleted: "Habilidad eliminada",
      level: "Nivel",
      name: "Nombre de Habilidad",
      no_results: "No se encontraron habilidades",
      notes: "Notas",
      pending: "Pendiente",
      progress: "Progreso",
      search: "Buscar habilidades...",
      stats: "Estadísticas",
      student_id: "ID del Estudiante",
      subtitle:
        "Seguir, verificar y gestionar las competencias de los estudiantes",
      title: "Seguimiento de Habilidades",
      total: "Total de Habilidades",
      verified: "Verificado",
      verified_count: "Verificadas",
      verified_success: "Habilidad verificada",
      verified_tag: "Verificado",
      verify: "Verificar",
    },
    fr: {
      add: "Ajouter une Compétence",
      add_skill: "Ajouter une Compétence",
      all: "Toutes les Compétences",
      all_categories: "Toutes les Catégories",
      avg_progress: "Progrès Moyen",
      by_category: "Par Catégorie",
      category: "Catégorie",
      created: "Compétence ajoutée avec succès",
      deleted: "Compétence supprimée",
      level: "Niveau",
      name: "Nom de la Compétence",
      no_results: "Aucune compétence trouvée",
      notes: "Notes",
      pending: "En attente",
      progress: "Progrès",
      search: "Rechercher des compétences...",
      stats: "Statistiques",
      student_id: "ID Étudiant",
      subtitle: "Suivre, vérifier et gérer les compétences des étudiants",
      title: "Suivi des Compétences",
      total: "Total des Compétences",
      verified: "Vérifié",
      verified_count: "Vérifiées",
      verified_success: "Compétence vérifiée",
      verified_tag: "Vérifié",
      verify: "Vérifier",
    },
    ru: {
      add: "Добавить навык",
      add_skill: "Добавить навык",
      all: "Все навыки",
      all_categories: "Все категории",
      avg_progress: "Средний прогресс",
      by_category: "По категории",
      category: "Категория",
      created: "Навык успешно добавлен",
      deleted: "Навык удалён",
      level: "Уровень",
      name: "Название навыка",
      no_results: "Навыки не найдены",
      notes: "Заметки",
      pending: "В ожидании",
      progress: "Прогресс",
      search: "Поиск навыков...",
      stats: "Статистика",
      student_id: "ID ученика",
      subtitle: "Отслеживайте, проверяйте и управляйте компетенциями учеников",
      title: "Отслеживание навыков",
      total: "Всего навыков",
      verified: "Проверено",
      verified_count: "Проверено",
      verified_success: "Навык подтверждён",
      verified_tag: "Подтверждено",
      verify: "Подтвердить",
    },
    ar: {
      add: "إضافة مهارة",
      add_skill: "إضافة مهارة",
      all: "جميع المهارات",
      all_categories: "جميع الفئات",
      avg_progress: "متوسط التقدم",
      by_category: "حسب الفئة",
      category: "الفئة",
      created: "تمت إضافة المهارة بنجاح",
      deleted: "تم حذف المهارة",
      level: "المستوى",
      name: "اسم المهارة",
      no_results: "لم يتم العثور على مهارات",
      notes: "ملاحظات",
      pending: "معلق",
      progress: "التقدم",
      search: "البحث عن مهارات...",
      stats: "الإحصائيات",
      student_id: "رقم الطالب",
      subtitle: "تتبع وتحقق من كفاءات الطلاب وإدارتها",
      title: "تتبع المهارات",
      total: "إجمالي المهارات",
      verified: "تم التحقق",
      verified_count: "تم التحقق",
      verified_success: "تم التحقق من المهارة",
      verified_tag: "موثق",
      verify: "تحقق",
    },
  },
};

function buildSectionBlock(sectionName, keys) {
  const lines = [`      ${sectionName}: {`];
  for (const [key, value] of Object.entries(keys)) {
    // Escape single quotes in value
    const escaped = value.replace(/'/g, "\\'");
    lines.push(`        ${key}: '${escaped}',`);
  }
  lines.push(`      },`);
  return lines.join("\n");
}

// For each language, find the mangled alumni section and replace it with proper sections
const langs = ["en", "es", "fr", "ru", "ar"];

for (const lang of langs) {
  // Find the start of the mangled 'alumni: {' section in this language block
  // The pattern is after 'transport: { ... },'

  // We need to find the transport section closing for this language
  // Then find everything from 'alumni: {' to the closing of the language block

  const lines = content.split("\n");

  // Find transport section starts
  const transportStarts = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === "transport: {") {
      transportStarts.push(i);
    }
  }

  // Find language block starts
  const langStarts = {};
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === `${lang}: {`) {
      langStarts[lang] = i;
    }
  }
}

// Simpler approach: find and replace each mangled block
// The mangled pattern is:
//   alumni: {\n        donations: 'xxx',, (double comma)\n\n        new_message: '...',,  ...  verify: '...',\n      }\n
// replacing with properly structured sections

for (const lang of langs) {
  // Build the proper replacement text
  const sectionOrder = [
    "alumni",
    "communication",
    "collaboration",
    "approvals",
    "notifications",
    "exams",
    "studyplans",
    "skills",
  ];
  const replacement = sectionOrder
    .map((s) => buildSectionBlock(s, newSections[s][lang]))
    .join("\n");

  // Find the mangled block: starts with 'alumni: {' after 'transport' closing, ends with '}' before language block close
  // Use regex to match the mangled block
  const mangledPattern = new RegExp(
    `(      transport: \\{[^}]+\\},)\\n      alumni: \\{[\\s\\S]*?verify: '[^']*',\\n      \\}`,
    "g",
  );

  content = content.replace(mangledPattern, (match, transportBlock) => {
    return transportBlock + "\n" + replacement;
  });
}

fs.writeFileSync("src/lib/i18n.ts", content, "utf-8");
console.log("Fixed! New line count:", content.split("\n").length);
