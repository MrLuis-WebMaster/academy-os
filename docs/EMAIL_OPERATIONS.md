# AcademyOS — supervisión de correos (hito 38)

Panel de solo lectura para OWNER/ADMIN. Reutiliza EmailNoticeDelivery y Notification. API GET /api/v1/workspaces/:workspaceId/notifications/email-operations, filtros state y after, 50 filas por página. Resumen de últimos 7 días e historial de 30 días; resumen independiente del filtro. Revalidación de membresía, cursor limitado a academia y filtro. No devuelve destinatarios, nombres, contenidos ni claves/IDs de proveedor. SENT significa aceptado, no entregado. No habilita reenvíos. Los 30 días son un filtro, no una política de borrado.

Pendiente: compilación, PostgreSQL, vista móvil y staging; webhooks autenticados, rebotes, quejas, supresión y alertas. No activar envíos reales sin dominio, consentimiento y privacidad.
