# Ualá · Mi plata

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
- **Sin login**: se abre directo. Tiene un **PIN local** opcional para bloquear la app en el
  teléfono.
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
npm run smoke      # prueba end-to-end con Chrome (requiere preview en :4173)
```

Variables opcionales (si cambiás de proyecto Neon):

```
VITE_API_URL=https://<host>.apirest.<region>.aws.neon.tech/neondb/rest/v1
VITE_AUTH_URL=https://<host>.neonauth.<region>.aws.neon.tech/neondb/auth
VITE_APP_KEY=<clave del backend>
VITE_BASE=/Uala/   # subcarpeta al publicar en GitHub Pages
```

## Publicación

El workflow `.github/workflows/deploy.yml` compila y publica en GitHub Pages en cada push a
`main`. Queda en `https://<usuario>.github.io/Uala/`.

## Uso diario

1. Abrí la app y, si el saldo no coincide, tocá **Ajustar saldo**.
2. Cargá ingresos/retiros con los botones grandes.
3. Cada gasto con tarjeta va como **Tarjeta** para que cuente para el bonus.
4. En Ajustes podés cambiar tasas, meta, cuentas, PIN y hacer copias de seguridad
   (Exportar / Importar).

## Privacidad

Los datos se guardan en tu proyecto de Neon. El PIN es solo un bloqueo del dispositivo: no
cifra los datos ni funciona como inicio de sesión. No compartas el enlace de la app con
personas que no deberían ver tus saldos.
