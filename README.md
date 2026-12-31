# 💈 Barbería Lozano — Sistema Gratuito de Agendamiento de Citas

Mini-página sencilla y profesional para agendar citas de barbería, con **Panel de Administrador** y sincronización automática con **Google Calendar** y **Google Sheets** a costo **$0/mes**.

## ¿Qué incluye?

- **Página para clientes (`index.html`)**:
  - Catálogo de servicios con precios y duración.
  - Selección rápida de fecha y horarios disponibles (se ocultan automáticamente las horas ya ocupadas).
  - Formulario súper corto (nombre, celular y nota opcional).
  - Confirmación con botón para que el cliente agregue la cita a su propio **Google Calendar** y botón opcional de **WhatsApp**.
  - Dirección, botón de **Cómo llegar (Google Maps)**, mapa embebido y horarios de atención.
- **Panel de Administración (`admin.html`)** protegido con PIN (inicial: `1234`):
  - Ver citas de hoy, próximas o por fecha, y buscar por cliente.
  - **Crear, editar, reagendar, completar, cancelar o eliminar citas manualmente**.
  - Editar **servicios y precios**, **ubicación/dirección/Google Maps**, WhatsApp y **horarios por día**.
  - Cambiar el PIN de acceso y conectar la URL de Google Calendar.
- **Sincronización real con Google Calendar (`google-apps-script/Code.gs`)**:
  - Cada reserva aparece automáticamente en el Google Calendar del barbero.
  - Editar o cancelar una cita desde el Admin actualiza o borra el evento en Google Calendar.
  - Si el barbero crea un evento personal en su Google Calendar desde el celular, ese horario queda bloqueado automáticamente en la página.

---

## Paso 1: Crear el Gmail de la barbería (2 minutos)

Por seguridad de Google (verificación por SMS/CAPTCHA), esta cuenta la debes crear directamente tú o el barbero:

1. Entra a [accounts.google.com/signup](https://accounts.google.com/signup).
2. Crea un correo dedicado, por ejemplo: `barberialozano.citas@gmail.com`.
3. Completa la verificación de teléfono y guarda el usuario y contraseña en un lugar seguro.

---

## Paso 2: Conectar Google Calendar y Google Sheets (Gratis, 3 minutos)

Con la sesión iniciada en el **nuevo Gmail**:

1. Entra a [script.google.com](https://script.google.com) y haz clic en **Nuevo proyecto**.
2. Borra el código que aparece por defecto y pega todo el contenido del archivo [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
3. En la parte superior cambia el nombre a **Barbería Lozano API** y guarda (`Ctrl + S`).
4. (Recomendado) En la rueda de **Configuración del proyecto** (menú izquierdo), verifica que la **Zona horaria** sea tu ciudad (ej. `America/Bogota`).
5. Haz clic en **Implementar → Nueva implementación**.
6. En **Seleccionar tipo**, elige **Aplicación web**:
   - **Descripción:** `v1`
   - **Ejecutar como:** `Yo`
   - **Quién tiene acceso:** `Cualquier persona`
7. Haz clic en **Implementar** y acepta los permisos de Google Calendar y Google Sheets (si aparece la pantalla de "Google no verificó esta app", haz clic en **Configuración avanzada → Ir a Barbería Lozano API**; es tu propio script).
8. Copia la **URL de la aplicación web** (termina en `/exec`).

### Activarla en tu página

- **Para todos tus clientes (permanente):** abre [`config.js`](config.js), pega la URL en `SCRIPT_URL: "https://script.google.com/macros/s/.../exec"` y sube el cambio a GitHub/Cloudflare.
- **Para probar rápido en tu navegador:** entra a `admin.html` (PIN `1234`) → pestaña **Google Calendar y PIN** → pega la URL y pulsa **Guardar y conectar**.

---

## Paso 3: Publicar gratis con dominio sin costo

1. **Cloudflare Pages (Recomendado):**
   - Te da un enlace gratuito, rápido, con HTTPS automático y ancho de banda ilimitado, como: `https://barberia-lozano.pages.dev`
   - Se conecta directo a tu nuevo repositorio de GitHub y se actualiza solo con cada cambio.
2. **GitHub Pages:**
   - Actívalo en el nuevo repositorio: **Settings → Pages → Deploy from a branch (`main` / `/root`)**.
   - Te da un enlace gratuito como: `https://tu-usuario.github.io/barberia-lozano`

---

## Probar localmente

Puedes abrir una vista local rápida en esta carpeta ejecutando:

```powershell
python -m http.server 8080
```

Luego abre `http://localhost:8080` (clientes) y `http://localhost:8080/admin.html` (administrador, PIN inicial `1234`).
