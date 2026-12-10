# Ualá · Edo

> Instancia independiente (otra cuenta de Ualá). Backend propio: proyecto Neon uala-edo,
> configurado en .github/workflows/deploy.yml con VITE_API_URL y VITE_AUTH_URL.


App web liviana para seguir el saldo de tu cuenta Ualá, los rendimientos diarios y el bonus
mensual por gasto con tarjeta. Funciona en el celular y en la compu, se sincroniza sola entre
dispositivos y se puede instalar como app (PWA).

## Qué hace

- **Saldo y rendimientos**: interés diario al **5% E.A.**, capitalizado todos los días.
- **Bonus**: si el gasto con tarjeta del mes llega a la meta (por defecto **$400.000**), la tasa
  del mes pasa a **5,5% E.A.** La pantalla muestra cuánto falta y el bonus estimado.
- **Movimientos**: ingresos, retiros/gastos y gastos con tarjeta, con fecha, cuenta y nota.
- **Ajustar saldo**: cargás el saldo real que ves en Ualá y la app registra la diferencia.
- **Varias cuentas**: por ejemplo “Mi dinero” y la plata de otra persona, cada una con su saldo.
- **Sincronización**: los datos viven en la nube y se replican entre dispositivos en segundos.
- **Código de acceso**: la llave real de los datos. Sin él, la nube no devuelve nada y no se puede
  escribir (lo valida Postgres con RLS, no el navegador).
- **Bloqueo del teléfono**: **PIN de 4 dígitos** o **huella/Face ID** (WebAuthn) para que nadie
  abra la app en tu dispositivo. Es local, no se sincroniza.
- **Offline**: si no hay internet, sigue funcionando y envía los cambios al reconectar.

## Cómo está armado

- **Frontend**: Vite + React + TypeScript + Tailwind. Build estático, publicado en GitHub Pages.
- **Backend**: [Neon](https://neon.tech) (Postgres + Data API). Sin servidor propio.
- **Sincronización**: cada dispositivo consulta los cambios nuevos cada 10 segundos (y al volver
  a la app), y las escrituras se envían al instante. Si falla la red, quedan en una cola local.
- **Datos**: `settings`, `accounts` y `movements`. Los borrados son lógicos (no se pierde nada).

La lógica de intereses está en `src/domain/engine.ts`.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npm run test       # tests del motor de intereses
npm run build      # build de producción en dist/
npm run preview    # sirve el build
SMOKE_CODE=tu-codigo npm run smoke   # e2e con Chrome (preview en :4173)
```

Variables opcionales (si cambiás de proyecto Neon):

```
VITE_API_URL=https://<host>.apirest.<region>.aws.neon.tech/neondb/rest/v1
VITE_AUTH_URL=https://<host>.neonauth.<region>.aws.neon.tech/neondb/auth
VITE_BASE=/Uala/   # subcarpeta al publicar en GitHub Pages
```

## Seguridad

- **Código de acceso**: el navegador lo convierte con PBKDF2 (200.000 vueltas) en una clave de
  256 bits; al servidor solo viaja esa clave. Postgres la compara dentro de `access_ok()` y las
  políticas RLS de `settings`, `accounts` y `movements` la exigen para leer y escribir. Sin la
  clave, la API responde vacío y rechaza cualquier escritura, aunque alguien tenga el enlace.
- **PIN**: 4 dígitos, PBKDF2 en `localStorage`. **Huella/Face ID**: WebAuthn con autenticador
  de plataforma. Ambos son bloqueo del dispositivo, no del servidor.
- **Cambiar el código**: Ajustes → Seguridad → Cambiar. Los demás dispositivos lo piden de nuevo.
- No hay recuperación: si se pierde el código, se pierde el acceso a los datos en la nube.

## Publicación

El workflow `.github/workflows/deploy.yml` compila y publica en GitHub Pages en cada push a
`main`. Queda en `https://<usuario>.github.io/Uala/`.

## Uso diario

1. Abrí la app y, si el saldo no coincide, tocá **Ajustar saldo**.
2. Cargá ingresos/retiros con los botones grandes.
3. Cada gasto con tarjeta va como **Tarjeta** para que cuente para el bonus.
4. En Ajustes podés cambiar tasas, meta, cuentas, PIN, huella y código de acceso, y hacer copias
   de seguridad (Exportar / Importar).

## Privacidad

Los datos se guardan en tu proyecto de Neon y solo se entregan a quien tenga el código de acceso:
la API responde vacío y rechaza escrituras sin él. El PIN y la huella solo bloquean este
dispositivo; no cifran los datos ni reemplazan el código de acceso. El enlace de la app puede
compartirse sin riesgo, pero **el código de acceso no**.
