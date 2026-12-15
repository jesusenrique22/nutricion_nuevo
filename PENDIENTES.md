# Pendientes — Anttova

Actualizado: 15 de diciembre de 2026.

## Estado de los pedidos de Anto

| # | Pedido | Estado |
| --- | --- | --- |
| 1 | Códigos de descuento | ✅ Subido |
| 2 | Recursos exclusivos con códigos de acceso | ✅ Subido (15/12) |
| 2 | Revisión de PDFs | ✅ Subido: tope 100 MB, permisos y visor revisados (falta probar un PDF grande en producción) |
| 3 | Video de presentación en el inicio | ✅ Subido (15/12): YouTube dentro de «Tres pilares» |
| 3 | Textos de los tres pilares editables | ✅ Subido (15/12) |
| 3 | Botón «Agendar mi llamada» | ⏳ Hecho, pero **no se ve** hasta cargar el enlace (Calendly o propio) |
| 3 | Llamada de 20 min con cuestionario | ❌ Falta decisión de Anto: Calendly o reserva propia |
| 4 | Recordatorios de consulta | ✅ Subido (falta configurar GitHub) |
| 5 | Solicitud de reseñas | ✅ Subido |
| 6 | Google Calendar bloquea horarios | ✅ Subido (falta probar con la cuenta de Anto) |
| 7 | Agenda independiente del pago | ✅ Subido |
| 8 | Nombre ANTTOVA duplicado | ✅ Subido (falta que Anto confirme) |
| 9 | Servicios ocultos que solo agenda Anto (seguimiento, entrenamiento, Método) | ✅ Subido (15/12) |

No se hace: grabación de llamadas (lo resuelven con otra herramienta).
Decidido: el Método ANTTOVA de 12 semanas **solo se contrata después de la llamada**; no aparece en el inicio.
Decidido: el video se queda en YouTube por ahora (para que no se vea la marca haría falta Bunny Stream o similar, con costo mensual).

---

## Prueba en producción (15/12, www.anttova.com)

16 de 17 chequeos OK: inicio, recursos, login, registro, nutricionista, sección «Tres pilares» con el video y la portada HD, permisos de seguridad para YouTube, sesión y páginas del panel protegidas. `/productos` da 404 a propósito (la tienda de productos está oculta en el menú). El botón «Agendar mi llamada» no se muestra porque todavía no tiene enlace. No se probó reproducir el video ni nada con sesión iniciada.

---

## A. Falta construir

### A1. Llamada de 20 minutos — depende de Anto

- **Si elige Calendly:** no se programa nada. Crear la cuenta, el evento de 20 min con el cuestionario de Ari y pegar el enlace en Personalizar → Tres pilares → «A dónde lleva el botón».
- **Si elige la reserva propia:** página pública `/llamada` sin crear cuenta, turnos de 20 min con la misma agenda, cuestionario de Ari editable desde el panel, correo de confirmación con cancelar/reagendar, aviso a Anto con las respuestas en la ficha, una llamada activa por correo, datos de salud fuera de correos y Google Calendar.

Valores por defecto si Anto no responde (reserva propia):

| Tema | Por defecto |
| --- | --- |
| Horarios | Los mismos del horario de atención |
| Medio | Videollamada con su enlace fijo; si no hay, «Anto te contacta al teléfono que dejaste» |
| Filtro por respuestas | No, reservan todas |
| Tope por día | Sin tope |
| Anticipación mínima | 12 horas |

### A2. Resto de la estructura de la consultora (PDF) — depende de Anto

Lo que el PDF propone y todavía no está:

- [ ] Presentación arriba: foto, frase principal, bajada y botón «Quiero conocer el Método ANTTOVA» que baja al video.
- [ ] «¿Cómo funciona el Método ANTTOVA?»: 4 pasos (evaluación, estrategia, seguimiento, ajustes), duración 12 semanas, 100 % online y mini bio «Detrás de ANTTOVA».
- [ ] «Para quién es y qué vas a lograr».
- [ ] Preguntas frecuentes (8 preguntas; faltan las respuestas).
- [ ] Botón final «Quiero saber si el Método ANTTOVA es para mí» hacia la llamada (hoy el botón final lleva a registrarse).
- [ ] Título «Otros paquetes disponibles» en la sección de paquetes.

Los testimonios ya existen (reseñas reales publicadas). Los «Tres pilares» se quedan.

---

## B. Falta de tu lado (Jesús)

- [ ] **Reiniciar `pnpm dev` en local** (la caché quedó rota). Ojo: el `.env` apunta a Neon (producción).
- [ ] **Probar con sesión iniciada** lo nuevo (no se pudo probar logueado):
  - Personalizar → Tres pilares: editar textos y guardar.
  - Recursos: marcar uno como exclusivo, crear un código y canjearlo con una cuenta de paciente.
  - Ficha de un paciente: agendar un servicio oculto.
- [ ] **Revisar en Admin → Recursos si hay recursos publicados.** La página pública /resources dice «No hay recursos disponibles por ahora»: o no hay ninguno publicado, o algo falla. (La migración debería estar aplicada: el deploy salió y el build se corta si la migración falla.)
- [ ] **Probar en anttova.com:**
  - Que el video se reproduzca sin el cartel «Accede para confirmar que no eres un bot» (celular y computadora, sin VPN).
  - Que abra un PDF de más de 5 MB en el visor (el servidor lo envía entero; Vercel limita el tamaño de las respuestas).
- [ ] **MongoDB Atlas:** revisar el espacio usado (el plan gratis tiene 512 MB y ahora se aceptan PDF de hasta 100 MB).
- [ ] **GitHub → Settings → Secrets and variables → Actions:**
  - Secret `CRON_SECRET` (el mismo valor que en Vercel).
  - Variable `SITE_URL` (URL pública, sin `/` al final).
  - Probar Actions → «Recordatorios de citas (cada hora)» → «Run workflow».
  - Sin esto, el recordatorio de 24 h no sale a tiempo para todos.

## C. Falta probar con la cuenta de Anto

- [ ] **Google Calendar:** crear un evento de prueba y ver que ese horario desaparezca de la web; borrarlo y ver que vuelva.
- [ ] Cargar su enlace fijo de Meet/Zoom en Calendario → «Enlace de consultas online».
- [ ] Mandarse un recordatorio y un pedido de reseña a una cuenta de prueba (que no caigan en spam).
- [ ] Ver que el evento de Google de una cita online tenga el enlace.

## D. Falta que haga o responda Anto

- [ ] Crear el paquete «Método ANTTOVA» en Precios y pagos **sin** marcar «Mostrar en el inicio». Después de la llamada lo agenda desde la ficha del paciente (la persona tiene que tener cuenta).
- [ ] Crear sus recursos exclusivos y sus códigos en Recursos.

Mensaje sugerido:

> Hola Anto, ya está subido: el video en el inicio, los textos de los tres pilares editables desde el panel, los servicios que solo agendás vos (seguimiento, entrenamiento, Método) y los recursos exclusivos con códigos de acceso. Para terminar necesito:
>
> 1. **Botón «Agendar mi llamada»:** ¿usamos Calendly (sale rápido, puede tener costo mensual y las respuestas quedan en Calendly) o lo armamos dentro de la web (unos días de trabajo, sin costo, todo en tu panel)?
> 2. **Cuestionario de Ari:** pasame las preguntas exactas.
> 3. **Estructura de la consultora:** ¿querés sumar las secciones nuevas (cómo funciona, para quién es, preguntas frecuentes)? Si es así, pasame los textos y las respuestas de las preguntas.
> 4. **Nombre repetido:** saqué el «anttova» que aparecía debajo del logo en la pantalla de bienvenida. ¿Era eso?
> 5. **Google Calendar:** hoy se toma tu calendario principal. ¿Tenés otros que también deban bloquear horarios?
> 6. **Reseñas:** el paciente entra con su cuenta para dejarla. ¿Te parece bien así?

## E. Limpieza técnica (opcional)

- [ ] **Desfase de migraciones:** `SiteContent`, `FormTemplate` y `PatientWeeklyPlan` (y algunas columnas) existen en la base pero no en las migraciones.
- [ ] **Hora en el panel de cita del calendario admin:** muestra la hora de la computadora en vez de la hora Argentina.
- [ ] **`scripts/reminders.mjs`:** versión vieja de recordatorios que ya no se usa. Borrar.
- [ ] **Si el PDF grande falla en producción:** enviar el archivo por partes (streaming) en lugar de armarlo entero en memoria.
