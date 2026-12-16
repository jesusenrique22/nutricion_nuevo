# Pendientes — Anttova

Actualizado: 16 de diciembre de 2026.

## Estado de los pedidos de Anto

| # | Pedido | Estado |
| --- | --- | --- |
| 1 | Códigos de descuento | ✅ Subido |
| 2 | Recursos exclusivos con códigos de acceso | ✅ Subido (15/12) |
| 2 | Revisión de PDFs | ✅ Subido: tope 100 MB, permisos y visor revisados (falta probar un PDF grande en producción) |
| 3 | Video de presentación en el inicio | ✅ Subido (15/12): YouTube dentro de «Tres pilares» |
| 3 | Textos de los tres pilares editables | ✅ Subido (15/12) |
| 3 | Portada: «Quiero conocer el Método ANTTOVA» (resaltado, baja al video) + «Empezar ahora» (secundario, crear cuenta) | ✅ Subido (15/12) |
| 3 | Pilares en una fila en celular (video, pilares y «¿Qué incluye?» juntos) | ✅ Subido (15/12) |
| 3 | Botón «Agendar mi llamada» bajo el video | ✅ Subido (15/12): abre https://calendly.com/ma-lanzahuerta/30min en otra pestaña |
| 3 | Llamada de 20 min con cuestionario | ⏳ Enlace cargado. Falta que Anto ajuste el evento en Calendly: hoy dura **30 min** (pidió 20) y cargar ahí el cuestionario de Ari |
| 4 | Recordatorios de consulta | ✅ Subido (falta configurar GitHub) |
| 5 | Solicitud de reseñas | ✅ Subido |
| 6 | Google Calendar bloquea horarios | ✅ Subido (falta probar con la cuenta de Anto) |
| 7 | Agenda independiente del pago | ✅ Subido |
| 8 | Nombre ANTTOVA duplicado | ✅ Subido (falta que Anto confirme) |
| 9 | Servicios ocultos que solo agenda Anto (seguimiento, entrenamiento, Método) | ✅ Subido (15/12) |
| 10 | Panel: no deja cambiar las imágenes de los pilares + pantalla «Ocurrió un error» al guardar | ✅ Arreglado (15/12), ver abajo |
| 10 | Panel: pestaña «Textos» que no cambiaba nada | ✅ Quitada (eran bloques viejos que el sitio ya no usa) |
| 11 | Enlace para compartir el video y agendar la llamada | ✅ Subido (16/12): **https://www.anttova.com/metodo** (abre directo en el video, «Agendar mi llamada» y los pilares; con vista previa en WhatsApp) |

No se hace: grabación de llamadas (lo resuelven con otra herramienta).
Decidido: el Método ANTTOVA de 12 semanas **solo se contrata después de la llamada**; no aparece en el inicio.
Decidido: el video se queda en YouTube por ahora (para que no se vea la marca haría falta Bunny Stream o similar, con costo mensual).

---

## Prueba en producción (15/12, www.anttova.com)

16 de 17 chequeos OK: inicio, recursos, login, registro, nutricionista, sección «Tres pilares» con el video y la portada HD, permisos de seguridad para YouTube, sesión y páginas del panel protegidas. `/productos` da 404 a propósito (la tienda de productos está oculta en el menú). No se probó reproducir el video ni nada con sesión iniciada.

Después se subieron y se revisaron con capturas en iPhone y computadora: la portada con los dos botones, los pilares en fila en celular y el botón «Agendar mi llamada» (visible, sin enlace).

---

## A. Falta construir

### A1. Llamada de 20 minutos — esperando Calendly

- **Con Calendly (lo elegido por ahora):** no se programa nada. Crear la cuenta con el Google de Anto, conectar su Google Calendar, crear el evento de 20 min con el cuestionario de Ari y pegar el enlace del evento en Personalizar → Tres pilares → «A dónde lleva el botón» → Guardar (no hace falta deploy).
- **Provisorio, si se quiere ya:** el enlace de WhatsApp `https://wa.me/5491173338078?text=Hola%20Anto%2C%20quiero%20agendar%20una%20llamada%20para%20conocer%20el%20M%C3%A9todo%20ANTTOVA`.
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

- [x] Botón «Quiero conocer el Método ANTTOVA» en la portada que baja al video.
- [ ] Presentación arriba: foto de Anto, frase principal y bajada (hoy la portada es el carrusel de fotos).
- [ ] «¿Cómo funciona el Método ANTTOVA?»: 4 pasos (evaluación, estrategia, seguimiento, ajustes), duración 12 semanas, 100 % online y mini bio «Detrás de ANTTOVA».
- [ ] «Para quién es y qué vas a lograr».
- [ ] Preguntas frecuentes (8 preguntas; faltan las respuestas).
- [ ] Botón final «Quiero saber si el Método ANTTOVA es para mí» hacia la llamada (hoy el botón final lleva a registrarse).
- [ ] Título «Otros paquetes disponibles» en la sección de paquetes.

Los testimonios ya existen (reseñas reales publicadas). Los «Tres pilares» se quedan.

---

## B. Falta de tu lado (Jesús)

- [ ] Ojo: el `.env` local apunta a Neon (producción); lo que se guarde en local se guarda en la web real.
- [ ] **Probar con sesión iniciada** lo nuevo (no se pudo probar logueado):
  - Personalizar → Tres pilares: editar textos y guardar.
  - Recursos: marcar uno como exclusivo, crear un código y canjearlo con una cuenta de paciente.
  - Ficha de un paciente: agendar un servicio oculto.
- [ ] **Recursos en borrador:** las guías («Guía de porciones proteicas», «Guía de porciones de fibra») están en Borrador; por eso /resources sale vacía y sus códigos no funcionan. Publicarlas cuando estén listas.
- [ ] **Probar en anttova.com:**
  - Que el video se reproduzca sin el cartel «Accede para confirmar que no eres un bot» (celular y computadora, sin VPN).
  - Que abra un PDF de más de 5 MB en el visor (el servidor lo envía entero; Vercel limita el tamaño de las respuestas).
- [ ] **MongoDB Atlas:** revisar el espacio usado (el plan gratis tiene 512 MB y ahora se aceptan PDF de hasta 100 MB).
- [ ] **GitHub → Settings → Secrets and variables → Actions:**
  - Secret `CRON_SECRET` (el mismo valor que en Vercel).
  - Variable `SITE_URL` (URL pública, sin `/` al final).
  - Probar Actions → «Recordatorios de citas (cada hora)» → «Run workflow».
  - Sin esto, el recordatorio de 24 h no sale a tiempo para todos.

## Arreglos del panel (15 y 16/12)

- **«Ocurrió un error» al guardar:** pasaba con el panel abierto mientras subíamos una versión nueva. Ahora sale un aviso para recargar (F5) dentro del panel, y si aparece la pantalla de error, ofrece «Recargar página».
- **Imágenes de los pilares** (Imágenes → «Tres pilares (¿Qué incluye?)»):
  - Se suben tal cual, sin ventana de recorte, y se publican solas al subirlas.
  - Cada campo lleva el título actual de su pestaña («Pestaña 01 · …»), en el orden del sitio.
  - Una imagen vacía ya no descarta las otras dos.
  - En computadora se ven más chicas: hasta 672 px de ancho si son cuadradas o verticales, 896 px si son apaisadas. En celular no cambia.
  - Probado de punta a punta en un entorno de prueba. Anto ya subió las 3 imágenes (16/12) y se ven bien.
- **Pestaña «Textos»:** se quitó; eran bloques de la web anterior que no se mostraban. Los textos de la portada están en Imágenes → Carrusel de portada, y los de los pilares en «Tres pilares».
- [ ] **Recursos:** /resources muestra «No hay recursos disponibles». Confirmar con Anto si sus recursos son **exclusivos** (solo con código, no aparecen en la tienda), si siguen en **borrador**, o si quería venderlos.

---

## C. Falta probar con la cuenta de Anto

- [ ] **Google Calendar:** crear un evento de prueba y ver que ese horario desaparezca de la web; borrarlo y ver que vuelva.
- [ ] Cargar su enlace fijo de Meet/Zoom en Calendario → «Enlace de consultas online».
- [ ] Mandarse un recordatorio y un pedido de reseña a una cuenta de prueba (que no caigan en spam).
- [ ] Ver que el evento de Google de una cita online tenga el enlace.

## D. Falta que haga o responda Anto

- [ ] Crear el paquete «Método ANTTOVA» en Precios y pagos **sin** marcar «Mostrar en el inicio». Después de la llamada lo agenda desde la ficha del paciente (la persona tiene que tener cuenta).
- [ ] Crear sus recursos exclusivos y sus códigos en Recursos. Recordarle: el recurso tiene que estar **publicado**; «Tope de usos» = cuántas personas pueden canjearlo (vacío = sin límite); si «Vence el» queda en la fecha de hoy, vence esa noche; para que no aparezca en la tienda, marcar «Recurso exclusivo».
- [ ] Si cambia los títulos de los pilares por info del método: en celular conviene títulos cortos (2–3 palabras); las descripciones solo se ven en computadora.

Mensaje sugerido:

> Hola Anto, ya está subido: el video en el inicio, la portada con «Quiero conocer el Método ANTTOVA» resaltado y «Empezar ahora» al lado, los pilares en fila en el celular, los textos de los pilares editables desde el panel, los servicios que solo agendás vos (seguimiento, entrenamiento, Método) y los recursos exclusivos con códigos de acceso. Para terminar necesito:
>
> 1. **Botón «Agendar mi llamada»:** ya se ve debajo del video, pero falta el enlace de tu evento de Calendly de 20 minutos (con el cuestionario de Ari cargado ahí). Cuando lo tengas, pasámelo.
> 2. **Cuestionario de Ari:** si querés que lo cargue yo en Calendly, pasame las preguntas exactas.
> 3. **Estructura de la consultora:** ¿querés sumar las secciones nuevas (cómo funciona, para quién es, preguntas frecuentes)? Si es así, pasame los textos y las respuestas de las preguntas.
> 4. **Nombre repetido:** saqué el «anttova» que aparecía debajo del logo en la pantalla de bienvenida. ¿Era eso?
> 5. **Google Calendar:** hoy se toma tu calendario principal. ¿Tenés otros que también deban bloquear horarios?
> 6. **Reseñas:** el paciente entra con su cuenta para dejarla. ¿Te parece bien así?

## E. Limpieza técnica (opcional)

- [ ] **Desfase de migraciones:** `SiteContent`, `FormTemplate` y `PatientWeeklyPlan` (y algunas columnas) existen en la base pero no en las migraciones.
- [ ] **Hora en el panel de cita del calendario admin:** muestra la hora de la computadora en vez de la hora Argentina.
- [ ] **`scripts/reminders.mjs`:** versión vieja de recordatorios que ya no se usa. Borrar.
- [ ] **Si el PDF grande falla en producción:** enviar el archivo por partes (streaming) en lugar de armarlo entero en memoria.
