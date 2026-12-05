# AcademyOS

**Your academy. Your way.** SaaS educativo multi-tenant para profesores independientes y academias con múltiples docentes y materias.

> **Desarrollo activo — no apto aún para producción.** El código contiene flujos persistentes y una vista de demostración separada. Los proveedores externos y el checkout real no están conectados. El login Google necesita las credenciales OAuth del propietario y un despliegue HTTPS para validación completa.

## Tecnología
- **Web:** Vue 3, TypeScript 6, Tailwind CSS 4, Vite 8, Pinia, Vue Query.
- **API:** NestJS 12, TypeScript 7, Zod 4, Better Auth 1.7.27.
- **Datos:** PostgreSQL 19, Prisma 7.10, migraciones SQL versionadas.
- **Infraestructura:** Node.js 26 LTS, pnpm workspaces con `pnpm-lock.yaml` versionado, Docker, GitHub Actions.
- **PWA:** manifest + servicio de caché **solo para activos públicos**, pantalla offline. Las páginas y respuestas privadas no se almacenan offline.

## Primera instalación

```bash
corepack enable
pnpm install --frozen-lockfile
docker compose up -d
cp .env.example apps/api/.env
pnpm db:validate
pnpm db:generate
pnpm db:migrate
pnpm dev
```

Frontend: http://localhost:5173 · API: http://localhost:3001/api/v1/health

El acceso real necesita configurar `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BETTER_AUTH_URL`, `WEB_ORIGIN` y `DATABASE_URL`, según [guía de Google](docs/GOOGLE_LOGIN_SETUP.md). El repositorio es actualmente público: **jamás subas los secretos ni datos de alumnos**.

En producción usa migraciones revisadas con `prisma migrate deploy`, HTTPS y copias de seguridad; no ejecutes migraciones destructivas directamente sobre datos reales.

## Identidad y análisis de la academia — 2026-11-23

Profe Studio permite cambiar color de marca y logo HTTPS del catálogo; el panel administrativo muestra KPIs agregados por períodos de 7/30/90 días con datos reales, no cifras de demostración. Ver [branding y analítica](docs/BRANDING_ANALYTICS.md). Dominios propios y procesamiento financiero real siguen pendientes.

## Acceso de acudientes — 2026-11-23

Se añadió el rol GUARDIAN en invitaciones y un portal familiar limitado, basado en vínculos específicos que requieren aprobación manual de la academia y pueden revocarse. **No equivale a verificación legal ni a consentimiento parental validado**. Ver [privacidad familiar](docs/GUARDIAN_PRIVACY.md).

## Seguimiento educativo y recordatorios — 2026-11-23

El Pasaporte incorpora competencias verificadas por profesores y metas auditadas. Los estudiantes pueden activar avisos in-app 24 horas y 1 hora antes de sus reservas. La tarea generadora está apagada por defecto y no envía mensajes externos. Ver [Seguimiento](docs/LEARNING_PROGRESS.md) y [Recordatorios](docs/REMINDER_DELIVERY.md).

## Agenda avanzada — 2026-11-23

Se integraron reservas de series para estudiantes, edición masiva de clases futuras, festivos nacionales de Colombia opt-in y sedes/aulas con exclusión de horario físico. Documentación: [Agenda avanzada](docs/SCHEDULING_FEATURES.md). Los servicios externos y las pruebas manuales continúan pendientes.

## Entregas nuevas — 2026-11-23
Se migraron a DDD/hexagonal Clase Viva, prácticas y Pasaporte, invitaciones y alta OWNER, Profe Studio, curriculum, el historial privado de reservas y las proyecciones de directorio/Aula Digital, además de las verticales ya existentes. Las pruebas PostgreSQL incluyen controles de concurrencia y aislamiento multi-tenant.
Staging reproducible: [guía](docs/STAGING_DEPLOYMENT.md). Antes de usar datos reales, revisar [bloqueadores](docs/DELIVERY_READINESS.md) y [release checklist](docs/RELEASE_CHECKLIST.md).
La plantilla no significa que exista un despliegue público ni que Google OAuth, pagos u otros proveedores externos estén conectados.

## Arquitectura y sistema visual

- **DDD / hexagonal:** [`docs/ARCHITECTURE_DDD.md`](docs/ARCHITECTURE_DDD.md). Los contextos Academics, Scheduling, Attendance, Finance, Classroom (materiales), Learning, Notifications y Calendar contienen verticales mediante dominio, casos de uso, puertos e infraestructura Prisma. La migración de los demás contextos es progresiva.
- **Design System:** [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md). Paquete de workspace `@academy-os/ui` con 14 primitivas, variables semánticas Tailwind 4, Lucide Icons y apariencia **clara, oscura o automática según el sistema**. La preferencia se conserva localmente.
- **Galería de componentes (solo desarrollo):** ejecutar `pnpm dev` y abrir `http://localhost:5173/?design-system=1`.
- **HTTP compartido:** `apps/web/src/shared/api-client.ts` centraliza transporte, errores y rutas por workspace, evitando implementaciones duplicadas en las pantallas.
- **Reglas obligatorias en CI:** `pnpm arch:check` evita dependencias de NestJS/Prisma en los módulos de dominio/aplicación nuevos y acoplamientos entre `@academy-os/ui` y las apps.

## Entregas recientes — DDD y aprendizaje

- **Academics/Enrollment** ahora tiene dominio, caso de uso, puertos y repositorio Prisma; la baja de un alumno cancela sus reservas futuras sin borrar historial.
- **Scheduling/Lessons:** GET/POST de clases y cancelación migrados a DDD/hexagonal, manteniendo las rutas existentes. Los docentes ven únicamente sus sesiones; la creación valida rol y academia dentro de una transacción con lock por docente, y la cancelación envía avisos internos atómicos a las reservas afectadas.
- **Scheduling/Reschedule y Booking** tienen reglas de dominio, casos de uso y adaptadores transaccionales. La reprogramación conserva reservas y graba el historial; si hay alumnos reservados, se muestra un aviso de notificación manual.
- **Disponibilidad semanal y ausencias:** franjas recurrentes por profesor y día, con vacaciones/festivos bloqueados por intervalo. La creación de excepciones impide solaparse con clases ya confirmadas; nuevas clases y reprogramaciones respetan esos bloqueos.
- **Series semanales:** desde el formulario de Gestión real se pueden crear 2, 4, 8, 12 o 16 sesiones recurrentes en una transacción (todas o ninguna). Las horas locales se conservan al cambiar el horario de verano; las horas inexistentes se rechazan. Cada sesión puede cancelarse/reprogramarse individualmente; además existe cancelación de todas las clases futuras de la serie, conservando las anteriores y avisando dentro de AcademyOS a los alumnos con reserva.
- **Grupos:** el formulario de clases acepta de 1 a 500 cupos, no solo sesiones individuales.
- **Clase Viva con IA (opt-in):** el profesor solicita una práctica a partir de sus notas, revisa cada respuesta, edita el borrador y lo publica explícitamente. El proveedor de OpenAI está desactivado por defecto.
- **Profe SOS (opt-in):** un tutor utiliza únicamente notas aprobadas del curso en el que está inscrito el alumno y devuelve las clases consultadas; sin proveedor configurado no responde.
- **Cuotas:** hasta diez solicitudes de IA por academia y día (Clase Viva + Profe SOS en conjunto). No se almacena historial de chat de estudiantes.
- **Bandeja de avisos personales:** cada alumno recibe una notificación persistente cuando se inscribe en un curso, reserva un cupo, o cuando se cancela o reprograma su clase. Bandeja y contador de no leídas para cada workspace, con lectura individual, lectura masiva y aislamiento multi-tenant; las notificaciones se guardan en la misma transacción que el cambio de clase. **No** se envían correos, push ni WhatsApp.
- **Exportación de calendario:** descarga privada de `.ics` desde el encabezado, compatible con importación manual a Google Calendar, Apple Calendar y Outlook. Owners/admins ven clases del espacio; docentes, solo asignadas; alumnos, solo reservadas. **No es sincronización OAuth ni suscripción actualizable automáticamente.**

Guía técnica y privacidad: [Configuración de IA](docs/AI_PROVIDER_SETUP.md).

## Integraciones sin credenciales adicionales

- **Calendario ICS:** botón «Mi calendario» desde el encabezado, exportación autenticada y filtrada por rol; el archivo se puede **importar manualmente** en calendarios conocidos. Los cambios posteriores requieren descargarlo de nuevo.
- **Avisos internos:** confirmación de matrícula y reserva, cancelación y reprogramación. Los eventos se guardan atómicamente con su operación, y nunca se envían automáticamente fuera de AcademyOS.

## Funciones presentes en código

- **Identidad y espacios:** Google/Better Auth alojado en el propio servidor, setup guiado de tres pasos, rol OWNER, múltiples workspaces, permisos y enlaces de invitación de un solo uso.
- **Gestión académica:** docentes, alumnos invitados, inscripciones, materias, cursos, subtemas y profesores asignados.
- **Agenda:** clases individuales y grupales virtuales, presenciales e híbridas; franjas semanales, excepciones por vacaciones, series semanales, conflictos del docente, reprogramaciones auditadas, reservas con cupos transaccionales, avisos in-app y asistencia.
- **Aula Digital:** clases, recursos HTTPS aprobados por el profesor, notas de Clase Viva, actividades prácticas con corrección y Pasaporte por resultados de ejercicios.
- **Clase Viva:** observaciones de clase y publicación revisada por el docente. Los ejercicios pueden redactarse manualmente o sugerirse por IA cuando se configure el proveedor; **siempre requieren revisión y publicación del profesor**.
- **Profe Studio:** servicios con precio COP, duración y modalidad; página pública de marca activable por el propietario y URL de contacto externa. **No procesa pagos ni reservas públicas todavía.**
- **Finanzas:** registro **manual** de cobros ya recibidos, con anulación auditada; **no** emite facturas ni envía dinero.
- **Demostración:** el panel original sigue disponible como un prototipo con datos ficticios; no debe confundirse con la gestión real.

## Estructura del monorepo

```text
academy-os/
├── apps/
│   ├── api/                 NestJS + Prisma + módulos por dominio
│   └── web/                 Vue + Tailwind + PWA + aulas
├── packages/ui/             Primitivas Vue, temas y tokens semánticos
├── docs/                    arquitectura, seguridad, roadmap, setup
├── .github/workflows/       validación en PostgreSQL 19 y CI
├── compose.yaml
├── package.json
├── pnpm-lock.yaml           Dependencias reproducibles
└── pnpm-workspace.yaml
```

## Validación

```bash
pnpm db:validate
pnpm db:generate
pnpm arch:check
pnpm typecheck
pnpm test
pnpm build
```

GitHub Actions ejecuta migraciones en PostgreSQL temporal, pruebas de reglas de negocio, compilación y smoke tests de API. Se incorporó una prueba de aislamiento entre academias y sobrecupo simultáneo; verificar que su última ejecución esté verde antes de desplegar.

## Cinco módulos integrados y academia propia

AcademyOS sirve a profesores independientes (**SOLO**) y pequeñas academias con varios docentes (**ACADEMY**). El producto conecta Gestión tradicional, Clase Viva, Pasaporte, Profe Studio y Profe SOS. Cada profesor configura su metodología, el alumno conserva una ficha basada en evidencias docentes, y sus dudas pueden llegar a profesores asignados. La ruta de catálogo `/academy/:slug/` tiene metadatos PWA y marca individuales cuando está publicada. **No es aún un dominio independiente ni una app móvil nativa.**

- [Visión de producto y tres fases comerciales](docs/PRODUCT_VISION.md)
- [Integración entre metodología, perfil, SOS y PWA](docs/MODULE_INTEGRATION.md)

## Paquetes de clases y recursos de Clase Viva

- [Bonos de clases, créditos y devolución en cancelaciones](docs/CLASS_PACKAGES.md) — registros manuales, sin checkout real.
- [Tarjetas de estudio, microlecciones y propuestas con IA supervisadas](docs/CLASS_ALIVE_STUDY.md) — solo los recursos publicados llegan a estudiantes matriculados.

## Resumen breve de clase — 2026-12-04

En Gestión real, el docente guarda un resumen corto por clase y lo publica a los alumnos inscritos solo después de publicar las notas. El Aula Digital lo muestra aparte de las notas completas. No es una calificación. Si el proveedor de IA está configurado, puede proponer un borrador con consentimiento explícito; sin proveedor el botón no genera texto. Ver [tarjetas y resúmenes](docs/CLASS_ALIVE_STUDY.md).

## Suplencias — 2026-12-04

En Gestión real, el propietario o un administrador puede asignar un docente suplente a una clase confirmada que todavía no empieza. El suplente ve esa clase y puede registrar asistencia y notas. No cancela la serie ni recibe el motivo interno. El aviso dentro de AcademyOS tampoco lo incluye. Ver [agenda](docs/SCHEDULING_FEATURES.md).

## Estado y próximos pasos

- [Roadmap actualizado](docs/ROADMAP.md)
- [Estado de implementación](docs/IMPLEMENTATION_STATUS.md)
- [Lanzamiento seguro](docs/RELEASE_CHECKLIST.md)
- [Autenticación y onboarding](docs/AUTH_AND_ONBOARDING.md)
- [Integraciones externas](docs/INTEGRATIONS.md)
- [Seguridad y privacidad](docs/SECURITY.md)

**No completado:** OAuth y sincronización de Google Meet/Calendar, Zoom o Drive; verificación con credenciales reales de Clase Viva con IA y Profe SOS; procesamiento de pagos, recordatorios automáticos, acceso por dominio propio, recuperación de cuentas, iconos PWA multi-dispositivo y dominios independientes certificados. Estas capacidades requieren código adicional, verificación con proveedores y en algunos casos credenciales privadas.


## Exportación administrativa de créditos — 2026-11-23

Desde **Gestión real → Paquetes de clases → Historial de créditos emitidos**, OWNER/ADMIN puede descargar en CSV los **hasta 200 registros cargados** para la academia activa. Los datos provienen de la ruta protegida existente y contienen referencias de emisiones y revocaciones, no un extracto bancario ni cobros confirmados. El serializador escapa comillas y neutraliza fórmulas en celdas manipulables. No requiere proveedor externo.

La prueba `pnpm commerce:csv:test` corre en CI. Sigue pendiente probar la descarga en navegadores reales, confirmar CI verde y habilitar exportación histórica paginada con política de privacidad. El despliegue staging añade encabezado `Cache-Control: no-store` a API y desindexación; no implica una auditoría integral de seguridad.


## Google Calendar y Meet — integración parcial implementada
En Gestión real se puede gestionar una conexión propia de Google Calendar (OAuth independiente de Google Login) y exportar/actualizar/retirar una clase manualmente, con opción de solicitar Meet para clases virtuales/híbridas. El título y horario se envían tras confirmación; no se adjuntan listas de alumnos ni notas. La conexión usa credenciales cifradas, PKCE y permisos acotados. La función está apagada por defecto y requiere credenciales privadas y configuración descrita en [INTEGRATIONS.md](docs/INTEGRATIONS.md). No existe todavía sincronización automática ni publicación automática del enlace en AcademyOS. No se han validado credenciales reales ni confirmado CI verde de esta entrega.
