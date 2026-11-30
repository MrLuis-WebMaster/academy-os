# Google Drive — importación privada de materiales

## Hito 43
El selector oficial de Google Picker se carga bajo acción expresa del profesor o administrador. Google Identity Services solicita el alcance drive.file, sin pedir acceso general a la unidad ni almacenar refresh tokens. Se elige un archivo PDF/PNG/JPEG de máximo 5 MiB y se descarga a memoria del navegador usando la API oficial (metadatos y alt=media, tamaño verificado durante lectura). El token no se envía a AcademyOS. El docente debe seleccionar el curso, confirmar derechos de copia y guardar como borrador privado usando el mismo endpoint multipart de carga local.

No es una sincronización con Drive ni un enlace externo. La copia se almacena como UPLOAD en el sistema existente, con cuotas, comprobación de firma de formato, permisos y publicación explícita. El alumno matriculado descarga la copia autenticada, sin necesitar cuenta de Google; retirar permisos en Drive no elimina la copia importada. No hay cambios en el original ni se crean enlaces públicos. No se activa IA ni se analiza antivirus. No admite Docs/Sheets/Slides nativos, carpetas, vídeo ni importaciones masivas.

## Activación en staging
- Habilitar Drive API y Picker API en un proyecto Google Cloud.
- Configurar pantalla de consentimiento y OAuth web client con origen HTTPS de AcademyOS. Usar el número del mismo proyecto y una clave de navegador restringida por API/referrer según documentación (incluido docs.google.com cuando sea requerido por Picker). No usar secretos de servidor como clave de navegador.
- ACADEMY_PRIVATE_FILES_ENABLED=true, ACADEMY_DRIVE_PICKER_ENABLED=true, GOOGLE_DRIVE_PICKER_CLIENT_ID, GOOGLE_DRIVE_PICKER_API_KEY, GOOGLE_DRIVE_PICKER_APP_ID.
- La API de listado de materiales devuelve únicamente identificadores públicos de configuración a roles autorizados; no devuelve credenciales de servidor. Reiniciar API para aplicar configuración.
- Primera acción prepara SDK; segunda acción abre autorización/picker desde gesto directo del usuario. Puede cancelarse y la selección no se conserva al cambiar de academia. Probar popup, políticas del navegador, CORS, origen, claves y permisos de Google. Verificar configuración de COOP/CSP si se endurecen cabeceras.
- La autorización a archivos seleccionados puede persistir en Google hasta revocación; el token solo se usa en memoria durante la selección/descarga. No solicitar scope drive o drive.readonly. La interfaz de selección depende de Google y requiere conexión.
- Referencias: https://developers.google.com/workspace/drive/picker/guides/web-picker y https://developers.google.com/workspace/drive/api/guides/manage-downloads .

## Validación pendiente
Pruebas simuladas en scripts/drive-picker.test.mjs (configuración, URL fija, límites, permisos, tamaño) incorporadas a CI; ejecución integral y proveedor real no confirmados. Revisar carga y publicación por docente asignado, aislamiento, cuota, revocación y experiencia móvil real. Función desactivada por defecto. No se configuró proyecto Google ni se accedió a archivos reales. 
