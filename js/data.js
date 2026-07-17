"use strict";

/* Catálogos del portal */

const STAGES = [
  { id: 1, name: "Propuesta",              owner: "Proponente",          exit: "Business case completo" },
  { id: 2, name: "Validación financiera",  owner: "Finanzas",            exit: "Presupuesto validado" },
  { id: 3, name: "Aprobación",             owner: "Directorio",          exit: "Decisión registrada" },
  { id: 4, name: "Asignación del líder",   owner: "Directorio",          exit: "Líder aceptado" },
  { id: 5, name: "Conformación del equipo",owner: "Líder del evento",    exit: "Roles aceptados" },
  { id: 6, name: "Planificación",          owner: "Líder y responsables",exit: "Plan de trabajo aprobado" },
  { id: 7, name: "Ejecución",              owner: "Equipo",              exit: "Actividades completadas" },
  { id: 8, name: "Publicación",            owner: "Comunicaciones",      exit: "Información aprobada" },
  { id: 9, name: "Cierre",                 owner: "Líder del evento",    exit: "Evidencias y lecciones registradas" }
];

const ROLES = [
  "Administrador",
  "Organizador",
  "Responsable de área",
  "Voluntario",
  "Aprobador",
  "Consulta"
];

const TASK_STATES = ["Pendiente", "Asignada", "En proceso", "Bloqueada", "En revisión", "Completada"];

const PRIORITIES = ["Alta", "Media", "Baja"];

const SCALE = { 1: "Bajo", 2: "Medio", 3: "Alto" };

/* Datos iniciales de demostración */

const initialData = {
  version: 1,

  people: [
    { id: 1, name: "Ana Pérez",     role: "Organizador",          area: "Dirección",      capacity: 10 },
    { id: 2, name: "Carlos Ramos",  role: "Organizador",          area: "Dirección",      capacity: 8 },
    { id: 3, name: "María López",   role: "Responsable de área",  area: "Programa",       capacity: 12 },
    { id: 4, name: "José Torres",   role: "Responsable de área",  area: "Comunicaciones", capacity: 10 },
    { id: 5, name: "Lucía Vega",    role: "Voluntario",           area: "Logística",      capacity: 6 },
    { id: 6, name: "Diego Salas",   role: "Voluntario",           area: "Programa",       capacity: 6 },
    { id: 7, name: "Rosa Quispe",   role: "Aprobador",            area: "Finanzas",       capacity: 4 },
    { id: 8, name: "Luis Mendoza",  role: "Administrador",        area: "Sistemas",       capacity: 4 }
  ],

  events: [
    {
      id: 1,
      code: "EV-2026-001",
      name: "Foro de Dirección de Proyectos",
      objective: "Desarrollar capacidades profesionales en dirección de proyectos.",
      type: "Foro",
      leader: "Ana Pérez",
      sponsor: "Directorio",
      date: "2026-08-15",
      stageId: 6,
      status: "Activo"
    },
    {
      id: 2,
      code: "EV-2026-002",
      name: "Workshop de Innovación",
      objective: "Promover herramientas de innovación entre voluntarios.",
      type: "Workshop",
      leader: "Carlos Ramos",
      sponsor: "Directorio",
      date: "2026-09-05",
      stageId: 2,
      status: "Activo"
    },
    {
      id: 3,
      code: "EV-2026-003",
      name: "Meetup de Voluntariado",
      objective: "Captar y fidelizar nuevos voluntarios del capítulo.",
      type: "Meetup",
      leader: "Ana Pérez",
      sponsor: "Directorio",
      date: "2026-07-24",
      stageId: 7,
      status: "Activo"
    }
  ],

  tasks: [
    { id: 1, eventId: 1, name: "Confirmar expositor principal", description: "Cerrar carta de aceptación del expositor.", responsible: "María López", approver: "Ana Pérez", backup: "Diego Salas", start: "2026-07-10", due: "2026-07-25", priority: "Alta",  dependency: null, status: "En proceso", evidence: "", notes: "" },
    { id: 2, eventId: 1, name: "Diseñar piezas de comunicación", description: "Kit gráfico para redes y correo.", responsible: "José Torres", approver: "Ana Pérez", backup: "Lucía Vega", start: "2026-07-15", due: "2026-07-30", priority: "Media", dependency: 1, status: "Pendiente", evidence: "", notes: "" },
    { id: 3, eventId: 1, name: "Reservar auditorio", description: "Confirmar sede y aforo.", responsible: "Lucía Vega", approver: "Ana Pérez", backup: "Diego Salas", start: "2026-07-01", due: "2026-07-12", priority: "Alta", dependency: null, status: "Completada", evidence: "Contrato firmado", notes: "" },
    { id: 4, eventId: 1, name: "Aprobar presupuesto de catering", description: "Cotización de tres proveedores.", responsible: "Lucía Vega", approver: "Rosa Quispe", backup: "Lucía Vega", start: "2026-07-05", due: "2026-07-14", priority: "Media", dependency: 3, status: "Bloqueada", evidence: "", notes: "Falta cotización del proveedor 3." },
    { id: 5, eventId: 2, name: "Elaborar business case", description: "Objetivo, alcance y beneficio esperado.", responsible: "Carlos Ramos", approver: "Rosa Quispe", backup: "José Torres", start: "2026-07-08", due: "2026-07-22", priority: "Alta", dependency: null, status: "En revisión", evidence: "Documento v2", notes: "" },
    { id: 6, eventId: 2, name: "Validar presupuesto preliminar", description: "Revisión con Finanzas.", responsible: "Rosa Quispe", approver: "Rosa Quispe", backup: "Carlos Ramos", start: "2026-07-20", due: "2026-08-01", priority: "Alta", dependency: 5, status: "Pendiente", evidence: "", notes: "" },
    { id: 7, eventId: 3, name: "Publicar convocatoria", description: "Difusión en redes y comunidad.", responsible: "José Torres", approver: "Ana Pérez", backup: "Lucía Vega", start: "2026-07-02", due: "2026-07-10", priority: "Alta", dependency: null, status: "En proceso", evidence: "", notes: "Pendiente el arte final." },
    { id: 8, eventId: 3, name: "Coordinar registro de asistentes", description: "Formulario y control de acceso.", responsible: "Diego Salas", approver: "Ana Pérez", backup: "Lucía Vega", start: "2026-07-12", due: "2026-07-22", priority: "Media", dependency: 7, status: "Asignada", evidence: "", notes: "" }
  ],

  risks: [
    { id: 1, eventId: 1, kind: "Riesgo", description: "Demora en la confirmación del expositor principal", probability: 3, impact: 3, responsible: "Ana Pérez", response: "Activar lista de expositores alternos", commitDate: "2026-07-20", status: "Abierto" },
    { id: 2, eventId: 1, kind: "Incidencia", description: "Proveedor de catering no envía cotización", probability: 3, impact: 2, responsible: "Lucía Vega", response: "Reemplazar proveedor y cerrar cuadro comparativo", commitDate: "2026-07-18", status: "Abierto" },
    { id: 3, eventId: 3, kind: "Riesgo", description: "Baja inscripción por cruce con feriado", probability: 2, impact: 2, responsible: "José Torres", response: "Reforzar campaña la semana previa", commitDate: "2026-07-18", status: "En tratamiento" }
  ],

  approvals: [
    { id: 1, eventId: 1, deliverable: "Plan de trabajo del foro", requester: "Ana Pérez", approver: "Rosa Quispe", sentDate: "2026-07-12", status: "Pendiente", notes: "", decisionDate: "" },
    { id: 2, eventId: 1, deliverable: "Reserva de auditorio", requester: "Lucía Vega", approver: "Ana Pérez", sentDate: "2026-07-05", status: "Aprobado", notes: "Sede confirmada.", decisionDate: "2026-07-08" },
    { id: 3, eventId: 2, deliverable: "Business case del workshop", requester: "Carlos Ramos", approver: "Rosa Quispe", sentDate: "2026-07-14", status: "Pendiente", notes: "", decisionDate: "" }
  ],

  decisions: [
    { id: 1, eventId: 1, date: "2026-07-08", author: "Ana Pérez", description: "Se aprueba la sede del auditorio central para el foro." },
    { id: 2, eventId: 3, date: "2026-07-02", author: "Directorio", description: "Se autoriza la ejecución del meetup con presupuesto reducido." }
  ],

  lessons: [
    { id: 1, eventId: 3, category: "Qué funcionó", description: "La convocatoria temprana en redes duplicó el alcance.", author: "José Torres" }
  ]
};
