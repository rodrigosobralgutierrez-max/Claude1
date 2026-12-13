/**
 * Seed idempotente de RescateIA.
 * - Usuarios (ADMIN + CLIENT) y negocios: upsert por email/slug.
 * - Datos de demo (llamadas, leads, conversaciones): se borran y se regeneran
 *   para los negocios de demo en cada ejecución.
 *
 * Ejecutar: npx prisma db seed
 */
import { PrismaClient, type LeadStatus, type MessageSender, type Urgency } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const TALLER = {
  slug: "taller-chamberi-motor",
  name: "Taller Mecánico Chamberí Motor",
  vertical: "Taller mecánico",
  address: "Calle de Fernández de los Ríos 42, 28015 Madrid",
  timezone: "Europe/Madrid",
  averageTicketEur: 320,
  twilioPhoneNumber: "+34910000001",
  ownerForwardPhone: "+34600000101",
  ownerNotificationWhatsApp: "+34600000101",
  callMode: "CONDITIONAL_REDIRECT" as const,
  ringTimeoutSeconds: 15,
  aiTone: "TUTEO" as const,
  businessHours: `Lunes a viernes: 8:30 a 14:00 y 15:30 a 19:30
Sábados: 9:00 a 13:30 (solo cambios de aceite, neumáticos y pre-ITV)
Domingos y festivos: cerrado`,
  servicesAndPricing: `- Revisión oficial con cambio de aceite y filtros: desde 129 € (según motor y aceite). 1-2 horas.
- Cambio de pastillas de freno delanteras: desde 89 € montaje incluido. Discos + pastillas: desde 189 €. Mismo día si hay pieza.
- Cambio de embrague: desde 450 € (depende mucho del modelo; precio cerrado tras ver el coche). 1-2 días.
- Pre-ITV (revisión de luces, frenos, emisiones, holguras): 35 €, se descuenta si luego hacemos la reparación.
- Diagnosis electrónica (testigo encendido): 45 €.
- Carga de aire acondicionado: 69 €.
- Neumáticos: montaje y equilibrado 15 €/rueda + precio del neumático.
- Coche de sustitución: disponible con reserva previa para reparaciones de más de un día.`,
  faqAndRules: `- No damos presupuestos cerrados sin ver el coche; sí precios orientativos.
- Trabajamos con todas las marcas, también híbridos (no eléctricos puros).
- Recogida y entrega a domicilio en Chamberí y alrededores: 20 €.
- Si el coche no arranca, podemos mandar grúa concertada (precio aparte).
- Garantía de 12 meses en mano de obra.
- Se puede pagar con tarjeta, Bizum o efectivo.`,
  bookingUrl: null,
  whatsappTemplateSid: null,
  smsFallbackEnabled: true,
  cooldownMinutes: 120,
  isActive: true,
};

const CLINICA = {
  slug: "clinica-dental-sonrisa-madrid",
  name: "Clínica Dental Sonrisa Madrid",
  vertical: "Clínica dental",
  address: "Calle de Goya 87, 28009 Madrid",
  timezone: "Europe/Madrid",
  averageTicketEur: 450,
  twilioPhoneNumber: "+34910000002",
  ownerForwardPhone: "+34600000202",
  ownerNotificationWhatsApp: "+34600000202",
  callMode: "FORWARD_FIRST" as const,
  ringTimeoutSeconds: 15,
  aiTone: "USTED" as const,
  businessHours: `Lunes a jueves: 9:30 a 14:00 y 16:00 a 20:30
Viernes: 9:30 a 15:00
Urgencias de dolor: hueco reservado cada día a primera hora`,
  servicesAndPricing: `- Primera visita con revisión y diagnóstico: gratuita.
- Limpieza dental (higiene profesional): 60 €. 45 minutos.
- Urgencia por dolor de muelas: consulta de urgencia 40 € (se descuenta del tratamiento).
- Empaste: desde 55 €.
- Endodoncia: desde 180 €.
- Implante dental completo (implante + corona): desde 990 €. Financiación hasta 24 meses sin intereses.
- Ortodoncia invisible (alineadores): desde 2.900 €. Estudio inicial gratuito con escáner 3D.
- Blanqueamiento: 290 €.`,
  faqAndRules: `- Trabajamos con Sanitas, Adeslas y DKV (consultar coberturas).
- Las citas de primera visita se reservan desde el enlace de Doctoralia o confirmando por WhatsApp.
- No damos diagnósticos por WhatsApp; para dolor fuerte recomendamos venir en el hueco de urgencias.
- Si hay fiebre o hinchazón de cara, recomendar acudir a urgencias hospitalarias si no puede venir hoy.
- Financiación disponible para tratamientos de más de 600 €.`,
  bookingUrl: "https://www.doctoralia.es/clinicas/clinica-dental-sonrisa-madrid",
  whatsappTemplateSid: null,
  smsFallbackEnabled: true,
  cooldownMinutes: 120,
  isActive: true,
};

type DemoMsg = [MessageSender, string];
type DemoLead = {
  biz: "taller" | "clinica";
  daysAgo: number;
  hour: number;
  phone: string;
  name?: string;
  service?: string;
  urgency: Urgency;
  schedule?: string;
  status: LeadStatus;
  notes?: string;
  value?: number;
  notified?: boolean;
  paused?: boolean;
  msgs: DemoMsg[];
};

const DEMO: DemoLead[] = [
  {
    biz: "taller", daysAgo: 0, hour: 10, phone: "+34611223344", name: "Javier", service: "Ruido al frenar, posibles pastillas", urgency: "MEDIUM", schedule: "mañana por la mañana", status: "QUALIFIED", value: 189, notified: true,
    notes: "Seat León 2017. Chirrido al frenar desde hace una semana.",
    msgs: [
      ["AI", "¡Hola! Te escribimos de Taller Mecánico Chamberí Motor. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?"],
      ["CUSTOMER", "Hola! Me suena fatal el coche al frenar, como un chirrido"],
      ["AI", "Vaya, eso suele ser cosa de pastillas, conviene mirarlo pronto. ¿Qué coche tienes?"],
      ["CUSTOMER", "Un Seat León del 2017"],
      ["AI", "Perfecto. El cambio de pastillas delanteras está desde 89 € y si hacen falta discos desde 189 €, pero hay que verlo. ¿Cómo te llamas?"],
      ["CUSTOMER", "Javier"],
      ["AI", "Gracias, Javier. ¿Cuándo te vendría bien traerlo?"],
      ["CUSTOMER", "Mañana a primera hora si puede ser"],
      ["AI", "Genial, le paso todo al equipo y te confirman el hueco de mañana por la mañana en un rato. ¡Gracias!"],
    ],
  },
  {
    biz: "taller", daysAgo: 1, hour: 17, phone: "+34622334455", name: "Marta", service: "Pre-ITV y revisión", urgency: "LOW", schedule: "sábado", status: "BOOKED", value: 164, notified: true,
    notes: "Tiene la ITV el día 20. Renault Clio 2015.",
    msgs: [
      ["AI", "¡Hola! Te escribimos de Taller Mecánico Chamberí Motor. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?"],
      ["CUSTOMER", "Hola, quería pasar la pre-ITV que tengo ITV el 20"],
      ["AI", "¡Claro! La pre-ITV son 35 € y se descuentan si luego hay que reparar algo. ¿Cómo te llamas?"],
      ["CUSTOMER", "Marta. Y de paso la revisión con aceite"],
      ["AI", "Perfecto, Marta. La revisión con aceite y filtros está desde 129 €. ¿Te viene bien el sábado por la mañana?"],
      ["CUSTOMER", "Sí, el sábado a las 10 perfecto"],
      ["HUMAN", "Hola Marta, soy Luis del taller. Te apunto el sábado a las 10:00. ¡Hasta el sábado!"],
    ],
  },
  {
    biz: "taller", daysAgo: 2, hour: 9, phone: "+34633445566", name: "Antonio", service: "Coche no arranca", urgency: "HIGH", schedule: "hoy", status: "HANDOFF", value: 320, notified: true,
    notes: "Ford Focus en la calle Bravo Murillo. Posible batería o motor de arranque. Pide grúa.",
    msgs: [
      ["AI", "¡Hola! Te escribimos de Taller Mecánico Chamberí Motor. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?"],
      ["CUSTOMER", "Se me ha quedado el coche tirado, no arranca. Estoy en Bravo Murillo"],
      ["AI", "Uf, vaya faena. Podemos mandarte una grúa concertada, ¿me dices tu nombre?"],
      ["CUSTOMER", "Antonio, es un Ford Focus"],
      ["AI", "Gracias, Antonio. Aviso ahora mismo al jefe de taller para que te llame y organice la grúa."],
    ],
  },
  {
    biz: "taller", daysAgo: 3, hour: 12, phone: "+34644556677", name: "Lucía", service: "Cambio de embrague", urgency: "MEDIUM", schedule: "la semana que viene", status: "QUALIFIED", value: 520, notified: true,
    notes: "VW Golf 2012, el embrague patina. Necesita coche de sustitución.",
    msgs: [
      ["AI", "¡Hola! Te escribimos de Taller Mecánico Chamberí Motor. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?"],
      ["CUSTOMER", "Hola, creo que tengo el embrague mal, patina"],
      ["AI", "Te entiendo. El embrague está desde 450 €, aunque el precio cerrado lo damos al ver el coche. ¿Qué modelo es?"],
      ["CUSTOMER", "Golf de 2012. Necesitaría coche de sustitución"],
      ["AI", "Sin problema, tenemos coche de sustitución con reserva. ¿Cómo te llamas y qué semana te viene bien?"],
      ["CUSTOMER", "Lucía, la semana que viene"],
      ["AI", "Perfecto, Lucía. Paso tus datos al equipo y te llaman para cerrar el día y reservarte el coche."],
    ],
  },
  {
    biz: "taller", daysAgo: 5, hour: 18, phone: "+34655667788", service: "Precio cambio de aceite", urgency: "LOW", status: "QUALIFYING",
    msgs: [
      ["AI", "¡Hola! Te escribimos de Taller Mecánico Chamberí Motor. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?"],
      ["CUSTOMER", "Cuanto cuesta cambiar el aceite"],
      ["AI", "La revisión con cambio de aceite y filtros está desde 129 €, depende del motor. ¿Qué coche tienes?"],
    ],
  },
  {
    biz: "taller", daysAgo: 6, hour: 11, phone: "+34666778899", name: "Pedro", service: "Testigo motor encendido", urgency: "MEDIUM", schedule: "jueves tarde", status: "BOOKED", value: 210, notified: true,
    msgs: [
      ["AI", "¡Hola! Te escribimos de Taller Mecánico Chamberí Motor. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?"],
      ["CUSTOMER", "Se me ha encendido la luz del motor"],
      ["AI", "Vale, lo mejor es una diagnosis electrónica (45 €) para ver qué es. ¿Cómo te llamas?"],
      ["CUSTOMER", "Pedro. Puedo el jueves por la tarde"],
      ["AI", "Genial, Pedro. Lo paso al equipo y te confirman el jueves por la tarde."],
    ],
  },
  {
    biz: "taller", daysAgo: 9, hour: 16, phone: "+34677889900", urgency: "MEDIUM", status: "LOST",
    notes: "Ya lo había llevado a otro taller.",
    msgs: [
      ["AI", "¡Hola! Te escribimos de Taller Mecánico Chamberí Motor. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?"],
      ["CUSTOMER", "Nada, ya lo he solucionado, gracias"],
      ["AI", "¡Genial! Cualquier cosa que necesites, aquí estamos."],
    ],
  },
  {
    biz: "taller", daysAgo: 12, hour: 10, phone: "+34688990011", name: "Carmen", service: "Neumáticos x4", urgency: "LOW", schedule: "lunes", status: "BOOKED", value: 380, notified: true,
    msgs: [
      ["AI", "¡Hola! Te escribimos de Taller Mecánico Chamberí Motor. Hemos visto tu llamada y justo no hemos podido cogerla, perdona. ¿En qué te podemos ayudar?"],
      ["CUSTOMER", "Quiero cambiar las 4 ruedas"],
      ["AI", "¡Perfecto! El montaje y equilibrado son 15 € por rueda más el neumático. ¿Cómo te llamas?"],
      ["CUSTOMER", "Carmen, el lunes me viene bien"],
      ["AI", "Gracias, Carmen. Lo paso al equipo y te confirman el lunes con el precio de los neumáticos."],
    ],
  },
  {
    biz: "clinica", daysAgo: 0, hour: 9, phone: "+34699001122", name: "Isabel", service: "Dolor de muelas", urgency: "HIGH", schedule: "hoy", status: "HANDOFF", value: 220, notified: true,
    notes: "Dolor fuerte desde anoche en muela inferior izquierda. Sin fiebre.",
    msgs: [
      ["AI", "¡Hola! Le escribimos de Clínica Dental Sonrisa Madrid. Hemos visto su llamada y no hemos podido atenderle en este momento, disculpe. ¿En qué podemos ayudarle?"],
      ["CUSTOMER", "Me duele muchísimo una muela desde anoche"],
      ["AI", "Lo siento mucho, entiendo que es muy molesto. Tenemos hueco de urgencias cada día, la consulta son 40 € y se descuentan del tratamiento. ¿Me indica su nombre?"],
      ["CUSTOMER", "Isabel. Puedo ir hoy?"],
      ["AI", "Gracias, Isabel. Aviso ahora mismo a la clínica para que le den el hueco de urgencias de hoy y le llamen enseguida."],
    ],
  },
  {
    biz: "clinica", daysAgo: 1, hour: 13, phone: "+34610112233", name: "Raúl", service: "Ortodoncia invisible", urgency: "LOW", schedule: "martes por la tarde", status: "QUALIFIED", value: 2900, notified: true,
    msgs: [
      ["AI", "¡Hola! Le escribimos de Clínica Dental Sonrisa Madrid. Hemos visto su llamada y no hemos podido atenderle en este momento, disculpe. ¿En qué podemos ayudarle?"],
      ["CUSTOMER", "Hola, me interesa la ortodoncia invisible, ¿cuánto cuesta?"],
      ["AI", "Los alineadores están desde 2.900 € y el estudio inicial con escáner 3D es gratuito. ¿Le gustaría venir a hacerlo?"],
      ["CUSTOMER", "Sí, me llamo Raúl. Mejor martes por la tarde"],
      ["AI", "Perfecto, Raúl. Puede reservar aquí: https://www.doctoralia.es/clinicas/clinica-dental-sonrisa-madrid o, si lo prefiere, el equipo le confirma el martes por la tarde."],
    ],
  },
  {
    biz: "clinica", daysAgo: 2, hour: 19, phone: "+34621223344", name: "Elena", service: "Limpieza dental", urgency: "LOW", schedule: "viernes por la mañana", status: "BOOKED", value: 60, notified: true,
    msgs: [
      ["AI", "¡Hola! Le escribimos de Clínica Dental Sonrisa Madrid. Hemos visto su llamada y no hemos podido atenderle en este momento, disculpe. ¿En qué podemos ayudarle?"],
      ["CUSTOMER", "Quería pedir cita para una limpieza"],
      ["AI", "¡Claro! La limpieza son 60 € y dura unos 45 minutos. ¿Me dice su nombre?"],
      ["CUSTOMER", "Elena, el viernes por la mañana"],
      ["HUMAN", "Buenos días Elena, le confirmamos el viernes a las 10:30. ¡Un saludo!"],
    ],
  },
  {
    biz: "clinica", daysAgo: 4, hour: 10, phone: "+34632334455", name: "Manuel", service: "Implante dental", urgency: "MEDIUM", schedule: "próxima semana", status: "QUALIFIED", value: 990, notified: true,
    notes: "Pregunta por financiación.",
    msgs: [
      ["AI", "¡Hola! Le escribimos de Clínica Dental Sonrisa Madrid. Hemos visto su llamada y no hemos podido atenderle en este momento, disculpe. ¿En qué podemos ayudarle?"],
      ["CUSTOMER", "Necesito un implante, ¿se puede financiar?"],
      ["AI", "Sí, el implante completo está desde 990 € y se puede financiar hasta 24 meses sin intereses. ¿Me indica su nombre?"],
      ["CUSTOMER", "Manuel. Podría la semana que viene"],
      ["AI", "Gracias, Manuel. Le paso sus datos al equipo y le llaman para la primera visita, que es gratuita."],
    ],
  },
  {
    biz: "clinica", daysAgo: 7, hour: 17, phone: "+34643445566", urgency: "MEDIUM", status: "NEW", paused: false,
    msgs: [["AI", "¡Hola! Le escribimos de Clínica Dental Sonrisa Madrid. Hemos visto su llamada y no hemos podido atenderle en este momento, disculpe. ¿En qué podemos ayudarle?"]],
  },
  {
    biz: "clinica", daysAgo: 10, hour: 12, phone: "+34654556677", name: "Sofía", service: "Blanqueamiento", urgency: "LOW", status: "QUALIFYING", paused: true,
    msgs: [
      ["AI", "¡Hola! Le escribimos de Clínica Dental Sonrisa Madrid. Hemos visto su llamada y no hemos podido atenderle en este momento, disculpe. ¿En qué podemos ayudarle?"],
      ["CUSTOMER", "Hola, quería información de blanqueamiento"],
      ["AI", "¡Claro! El blanqueamiento son 290 €. ¿Me dice su nombre?"],
      ["CUSTOMER", "Sofía. ¿Lo cubre Sanitas?"],
      ["SYSTEM", "IA pausada por Recepción. Responde el equipo."],
      ["HUMAN", "Hola Sofía, lo consultamos con Sanitas y le decimos algo hoy mismo."],
    ],
  },
];

function at(daysAgo: number, hour: number, minuteOffset = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  d.setMinutes(d.getMinutes() + minuteOffset);
  if (d > new Date()) d.setTime(Date.now() - (60 - minuteOffset) * 60 * 1000);
  return d;
}

async function main() {
  console.log("🌱 Sembrando RescateIA…");

  const taller = await db.business.upsert({ where: { slug: TALLER.slug }, update: TALLER, create: TALLER });
  const clinica = await db.business.upsert({ where: { slug: CLINICA.slug }, update: CLINICA, create: CLINICA });

  const adminHash = await bcrypt.hash("Admin123!", 12);
  const clientHash = await bcrypt.hash("Cliente123!", 12);
  await db.user.upsert({
    where: { email: "admin@rescateia.es" },
    update: { passwordHash: adminHash, role: "ADMIN", name: "Admin RescateIA", businessId: null },
    create: { email: "admin@rescateia.es", passwordHash: adminHash, role: "ADMIN", name: "Admin RescateIA" },
  });
  await db.user.upsert({
    where: { email: "taller@demo.es" },
    update: { passwordHash: clientHash, role: "CLIENT", name: "Luis (Chamberí Motor)", businessId: taller.id },
    create: { email: "taller@demo.es", passwordHash: clientHash, role: "CLIENT", name: "Luis (Chamberí Motor)", businessId: taller.id },
  });

  // Regenerar datos de demo
  const ids = [taller.id, clinica.id];
  await db.callLog.deleteMany({ where: { businessId: { in: ids } } });
  await db.lead.deleteMany({ where: { businessId: { in: ids } } }); // cascada a conversaciones y mensajes

  let calls = 0;
  for (const d of DEMO) {
    const business = d.biz === "taller" ? taller : clinica;
    const createdAt = at(d.daysAgo, d.hour);
    const lead = await db.lead.create({
      data: {
        businessId: business.id,
        phone: d.phone,
        customerName: d.name,
        serviceNeeded: d.service,
        urgency: d.urgency,
        preferredSchedule: d.schedule,
        notes: d.notes,
        status: d.status,
        estimatedValueEur: d.value ?? null,
        ownerNotified: d.notified ?? false,
        ownerNotifiedAt: d.notified ? at(d.daysAgo, d.hour, 8) : null,
        lastRescueAt: createdAt,
        createdAt,
      },
    });
    await db.callLog.create({
      data: {
        businessId: business.id,
        twilioCallSid: `CA_demo_${lead.id}`,
        fromPhone: d.phone,
        toPhone: business.twilioPhoneNumber!,
        status: "MISSED",
        dialCallStatus: business.callMode === "FORWARD_FIRST" ? "no-answer" : null,
        rescueTriggered: true,
        rescueChannel: "WHATSAPP",
        leadId: lead.id,
        createdAt,
      },
    });
    calls++;

    const conv = await db.conversation.create({
      data: { businessId: business.id, leadId: lead.id, channel: "WHATSAPP", aiPaused: d.paused ?? d.msgs.some(([s]) => s === "HUMAN"), createdAt },
    });
    let lastAt = createdAt;
    let lastInboundAt: Date | null = null;
    for (let i = 0; i < d.msgs.length; i++) {
      const [sender, body] = d.msgs[i];
      const ts = at(d.daysAgo, d.hour, i + 1);
      await db.message.create({
        data: { conversationId: conv.id, direction: sender === "CUSTOMER" ? "INBOUND" : "OUTBOUND", sender, body, createdAt: ts },
      });
      lastAt = ts;
      if (sender === "CUSTOMER") lastInboundAt = ts;
    }
    if (d.notified) {
      await db.message.create({
        data: { conversationId: conv.id, direction: "OUTBOUND", sender: "SYSTEM", body: `Aviso al dueño (whatsapp) · Lead ${d.status === "HANDOFF" ? "pasado al dueño" : "cualificado"}`, createdAt: lastAt },
      });
    }
    await db.conversation.update({ where: { id: conv.id }, data: { lastMessageAt: lastAt, lastInboundAt } });
  }

  // Llamadas extra: repetidas en cooldown, anónimas y atendidas (dan realismo al registro)
  const extra = [
    { b: taller, daysAgo: 0, hour: 10, phone: "+34611223344", status: "MISSED" as const, skip: "cooldown" },
    { b: taller, daysAgo: 4, hour: 13, phone: "anonymous", status: "IGNORED" as const, skip: "anonymous" },
    { b: clinica, daysAgo: 3, hour: 11, phone: "+34665667788", status: "ANSWERED" as const, skip: null },
    { b: clinica, daysAgo: 8, hour: 18, phone: "+34676778899", status: "ANSWERED" as const, skip: null },
  ];
  for (const x of extra) {
    await db.callLog.create({
      data: { businessId: x.b.id, fromPhone: x.phone, toPhone: x.b.twilioPhoneNumber!, status: x.status, rescueTriggered: false, rescueSkipReason: x.skip, createdAt: at(x.daysAgo, x.hour, 20) },
    });
    calls++;
  }

  console.log(`✅ Listo: 2 negocios, 2 usuarios, ${DEMO.length} leads/conversaciones, ${calls} llamadas.`);
  console.log("   ADMIN  → admin@rescateia.es / Admin123!");
  console.log("   CLIENT → taller@demo.es / Cliente123!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
