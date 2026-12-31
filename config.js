/**
 * Configuración global de Barbería Lozano.
 *
 * Una vez crees tu Google Apps Script (ver README.md),
 * pega aquí la URL de la Web App entre las comillas.
 * Mientras esté vacía, la página funcionará en Modo Demostración (localStorage)
 * para que puedas probar todo de inmediato.
 */
window.BARBERIA_APP_CONFIG = {
  // Ejemplo: "https://script.google.com/macros/s/AKfycb.../exec"
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbzPfLn-Bgnb2WeNQ2jmkuFdjVKmJhtcOhy0v5sIKpU9-LogYUf6kdyryja8EJZP712C/exec",

  // Datos iniciales por defecto (editables luego desde el Panel Admin)
  DEFAULT_CONFIG: {
    businessName: "Barbería Lozano",
    tagline: "Cortes clásicos, fades precisos y barba impecable.",
    barberName: "Barbero Principal",
    phone: "573234562313",
    address: "Cra. 24d #42a-136, Asturias",
    city: "Cali, Valle del Cauca",
    mapsUrl: "https://maps.app.goo.gl/Zawr9DG6FraCbkmYA?g_st=aw",
    mapsEmbedUrl: "https://maps.google.com/maps?q=Cra.+24d+%2342a-136,+Asturias,+Cali,+Valle+del+Cauca&t=&z=16&ie=UTF8&iwloc=&output=embed",
    currency: "$",
    currencyLocale: "es-CO",
    slotInterval: 60, // minutos entre horarios disponibles (hora a hora)
    advanceDays: 21,  // cuántos días hacia adelante se puede reservar
    adminPin: "1234",
    hours: {
      "0": { open: false, start: "10:00", end: "20:00" }, // Domingo
      "1": { open: true,  start: "10:00", end: "20:00" }, // Lunes
      "2": { open: true,  start: "10:00", end: "20:00" }, // Martes
      "3": { open: true,  start: "10:00", end: "20:00" }, // Miércoles
      "4": { open: true,  start: "10:00", end: "20:00" }, // Jueves
      "5": { open: true,  start: "10:00", end: "20:00" }, // Viernes
      "6": { open: true,  start: "10:00", end: "20:00" }  // Sábado
    }
  },

  DEFAULT_SERVICES: [
    {
      id: "srv-corte",
      name: "Corte Clásico / Fade",
      description: "Asesoría, corte a tijera o máquina, perfilado y lavado.",
      price: 18000,
      duration: 60,
      active: true
    },
    {
      id: "srv-corte-barba",
      name: "Corte + Barba Completa",
      description: "Corte personalizado + diseño de barba con toalla caliente.",
      price: 22000,
      duration: 90,
      active: true
    },
    {
      id: "srv-barba",
      name: "Perfilado y Diseño de Barba",
      description: "Afeitado con navaja, hidratación y bálsamo.",
      price: 18000,
      duration: 30,
      active: true
    },
    {
      id: "srv-nino",
      name: "Corte Niño",
      description: "Corte cómodo y dedicado para menores de 12 años.",
      price: 20000,
      duration: 60,
      active: true
    },
    {
      id: "srv-cejas",
      name: "Perfilado de Cejas",
      description: "Limpieza natural con navaja o cuchilla.",
      price: 8000,
      duration: 15,
      active: true
    }
  ]
};
