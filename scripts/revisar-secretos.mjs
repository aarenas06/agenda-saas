// Falla si una llave secreta aparece en el código que se envía al navegador.
// Se corre en CI después de `next build`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const carpeta = ".next/static";
const patrones = [
  { nombre: "llave secreta de Supabase (sb_secret_)", regex: /sb_secret_[A-Za-z0-9_-]{10,}/ },
  { nombre: "JWT con rol service_role", regex: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]*c2VydmljZV9yb2xl[A-Za-z0-9_-]*\./ },
  { nombre: "texto service_role", regex: /service_role/ },
  { nombre: "nombre de variable SUPABASE_SECRET_KEY", regex: /SUPABASE_SECRET_KEY/ },
];
const secretoReal = process.env.SUPABASE_SECRET_KEY;
if (secretoReal && secretoReal.length >= 10) {
  patrones.push({
    nombre: "valor de SUPABASE_SECRET_KEY",
    regex: new RegExp(secretoReal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  });
}

function* archivos(dir) {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) yield* archivos(ruta);
    else yield ruta;
  }
}

let hallazgos = 0;
try {
  for (const ruta of archivos(carpeta)) {
    const contenido = readFileSync(ruta, "utf8");
    for (const { nombre, regex } of patrones) {
      if (regex.test(contenido)) {
        console.error(`✗ ${nombre} encontrado en ${ruta}`);
        hallazgos++;
      }
    }
  }
} catch (e) {
  console.error(`No se pudo leer ${carpeta}. Corre "npm run build" primero.`, e.message);
  process.exit(1);
}

if (hallazgos > 0) {
  console.error(
    `\n${hallazgos} posible(s) secreto(s) en el paquete del navegador. Revisa qué estás importando en el cliente.`,
  );
  process.exit(1);
}
console.log("✓ Sin secretos en el paquete del navegador.");
