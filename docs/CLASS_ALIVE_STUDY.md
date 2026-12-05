# AcademyOS — Tarjetas de estudio y microlecciones

## Experiencia de docente
Los profesores crean recursos desde Clase Viva seleccionando una **clase asociada a un curso** que ya tenga observaciones. Solo docentes asignados, propietarios o administradores pueden trabajar sobre estos recursos.

Los formatos son:
- **FLASHCARDS**: entre 2 y 30 tarjetas con frente y respuesta, con longitudes validadas; se guardan como borrador y pueden editarse.
- **MICROLESSON**: explicación corta, entre 1 y 8 pasos con encabezados y contenido, y una pregunta de repaso opcional.

`POST /api/v1/workspaces/:workspaceId/learning-assets` con `sessionId`, `kind`, `title` y `content`. `GET .../learning-assets/staff` devuelve recursos de la academia (o de clases asignadas a un docente no administrador). `PATCH .../learning-assets/:assetId` permite revisar **solo borradores**; `POST .../learning-assets/:assetId/publish` permite publicar **solamente cuando las notas de la clase vinculada ya estén publicadas**. La edición y publicación usan bloqueos transaccionales compartidos por recurso.

## IA opcional
`POST /api/v1/workspaces/:workspaceId/class-alive/sessions/:sessionId/suggest-asset` con:

```json
{"kind":"FLASHCARDS","approveExternalProcessing":true}
```

También acepta `MICROLESSON`. La IA propone un borrador, **no lo publica**. Solo procesa notas del docente, minimizadas con un filtro básico de correos y teléfonos, y la metodología de ese profesor. El docente debe revisar y aprobar las fuentes y la corrección de cada explicación. El presupuesto de IA es compartido con el asistente de prácticas y Profe SOS por academia (10 intentos/día registrados).

No funciona sin `ACADEMY_AI_ENABLED=true` y un proveedor externo configurado en secretos. El procesamiento real, la privacidad del proveedor y la calidad del contenido generado siguen **sin verificación con credenciales reales**.

## Experiencia del alumno
`GET /api/v1/workspaces/:workspaceId/learning-assets/student` devuelve únicamente recursos:
1. cuyo recurso tenga `publishedAt`;
2. cuya reflexión esté en `PUBLISHED`;
3. cuya clase y curso pertenezcan a la academia solicitada; y
4. en cuyo curso esté actualmente matriculado el alumno.

Las tarjetas se pueden girar, avanzar y marcar como «la recuerdo»/«repasar» dentro de la sesión de navegador. Esta autoevaluación no se registra como evidencia humana ni modifica la maestría del Pasaporte.

Las microlecciones muestran una explicación y pasos breves, con una pregunta de revisión cuando exista. Se requiere revisión manual de accesibilidad y aprendizaje en móvil/PC, así como política de privacidad/retención antes del lanzamiento.

## Hito 44 — resumen breve para el alumno
`POST /api/v1/workspaces/:workspaceId/class-alive/sessions/:sessionId/summary` guarda título y texto como borrador. Exige notas de esa clase y un curso. `POST .../summary/publish` solo funciona si esas notas ya están `PUBLISHED`. `GET .../class-alive/summaries` es para el equipo; `GET .../class-alive/summaries/published` es para el alumno matriculado.

`POST .../suggest-summary` con `{"approveExternalProcessing":true}` propone un borrador si el proveedor de IA está configurado. Comparte la cuota diaria de la academia. Si el resumen ya está publicado, no lo reemplaza. El resultado sigue en borrador.

El Aula Digital muestra el resumen publicado aparte de las notas. No suma dominio ni evidencia.

## Pendientes
- Subir y almacenar audio, transcripción y edición segura de notas por voz.
- Material interactivo de speaking, pronunciación, simulacros, música y portafolios visuales.
- El repaso espaciado persistente ya existe y sigue sin mezclarse con competencias certificadas. Falta la sesión global de todo el historial.
- Tests E2E de publicación, cambio de academia, PWA, IA real y límites de tamaño por proveedor.

## Hito 41 — repetición espaciada de Clase Viva
- FlashcardReview persistente por alumno, recurso y tarjeta, con índice de vencimiento, revisión optimista, clave de último intento e intervalo de repaso. Migración zl_flashcard_reviews.
- Tarjetas recordadas: intervalos de 1, 3, 7, 14, 30 y 60 días; tarjeta por repasar: 10 minutos y reinicio del intervalo. Solo se registra cuando vence; reintentos iguales no duplican avance. Es autoevaluación privada, no calificación ni evidencia de dominio.
- API student con permisos reevaluados y matrícula/curso/recurso publicado dentro del scope. El Aula Digital muestra progreso persistente, próximas tarjetas y fechas, y permite revisar libremente sin modificar intervalos no vencidos. Catálogo limitado a los últimos 100 recursos publicados, hasta 30 tarjetas por recurso. No se almacenan conversaciones, textos adicionales ni grabaciones.
- Pruebas de dominio y PostgreSQL añadidas; compilación y pruebas completas pendientes. Pendientes evaluación pedagógica, gestión de repaso de todo el historial, métricas y revisión de accesibilidad.

## Hito 42 — sesión diaria de estudio
- Resumen de tarjetas nuevas, pendientes ahora, repasadas y programadas de los mazos visibles; próximo vencimiento y acción Empezar repaso que prioriza el vencimiento más antiguo, después tarjetas nuevas, y enfoca la tarjeta con navegación accesible por teclado. El resumen usa el catálogo autorizado existente y se actualiza al guardar o avanzar el reloj local. No modifica calificaciones ni evidencia docente.
- Función pura reutilizable en shared/flashcard-study.ts, tres pruebas aisladas ejecutadas exitosamente en Node 22 y añadidas a CI. Ampliadas pruebas PostgreSQL de repaso entre academias, revisión obsoleta y reinicio del intervalo. No se confirmó ejecución de integración ni build completo.
- Límites: últimos 100 recursos publicados del catálogo; no sesión global de todo el historial, ni recordatorios externos de repaso. Pendientes evaluación pedagógica, E2E y accesibilidad real.
