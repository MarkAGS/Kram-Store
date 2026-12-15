# Guía de Conexión a Firebase (Firestore + Auth + Hosting)

Tu aplicación funciona automáticamente en **Modo Demo Local** mientras no configures credenciales de Firebase. Cuando quieras publicar la tienda en línea y administrar el catálogo desde cualquier dispositivo, sigue estos pasos.

---

## 1. Requisitos previos

En Windows PowerShell usa `npx.cmd` y `npm.cmd` (o habilita scripts en PowerShell si prefieres).

1. Inicia sesión en Firebase CLI:
   ```powershell
   npx.cmd -y firebase-tools@latest login
   ```
   *(Si no abre el navegador, usa `--no-localhost`).*

---

## 2. Crear o vincular tu proyecto Firebase

- **Crear un proyecto nuevo** (elige un ID único en minúsculas, números y guiones):
  ```powershell
  npx.cmd -y firebase-tools@latest projects:create mi-catalogo-xbox --display-name "VaultPlay Digital"
  npx.cmd -y firebase-tools@latest use mi-catalogo-xbox
  ```

- **O usar un proyecto existente**:
  ```powershell
  npx.cmd -y firebase-tools@latest use TU_PROJECT_ID
  ```

---

## 3. Registrar la App Web y configurar `.env.local`

1. Crea la app web en Firebase:
   ```powershell
   npx.cmd -y firebase-tools@latest apps:create web vaultplay-web
   ```
   Copia el **App ID** que devuelve el comando.

2. Obtén la configuración SDK:
   ```powershell
   npx.cmd -y firebase-tools@latest apps:sdkconfig WEB TU_APP_ID
   ```

3. Crea un archivo `.env.local` en la raíz del proyecto copiando `.env.example` y completa las 6 variables con los valores obtenidos:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

---

## 4. Habilitar Authentication (Email y Contraseña) y crear tu Admin

1. Despliega la configuración de Auth incluida en `firebase.json`:
   ```powershell
   npx.cmd -y firebase-tools@latest deploy --only auth
   ```
   *(También puedes activarlo manualmente en Firebase Console → Authentication → Sign-in method → Email/Password).*

2. En Firebase Console → **Authentication → Users → Add user**, crea tu usuario administrador con tu correo y contraseña y copia su **User UID**.

---

## 5. Crear la base de datos Firestore y autorizar al Administrador

1. Crea la base de datos Firestore (Standard Edition) en Firebase Console o por CLI, por ejemplo en `us-east1`:
   ```powershell
   npx.cmd -y firebase-tools@latest firestore:databases:create `(default`) --edition="standard" --location="us-east1"
   ```
   *(Si ya existe una base de datos `(default)`, omite este paso).*

2. En Firebase Console → **Firestore Database**, crea la colección **`admins`** y dentro un documento cuyo **Document ID sea exactamente tu `User UID`** copiado en el paso anterior, con estos campos:
   - `email` (string): `"tu@correo.com"`
   - `role` (string): `"admin"`

   > Sin este documento `admins/<UID>`, las reglas de seguridad (`firestore.rules`) bloquearán cualquier escritura aunque el usuario haya iniciado sesión.

3. Despliega las reglas e índices de Firestore:
   ```powershell
   npx.cmd -y firebase-tools@latest deploy --only firestore
   ```

---

## 6. Publicar en Vercel (Recomendado — mantiene activas las APIs de Xbox Turquía)

1. Despliega la aplicación y las APIs serverless (`/api/xbox-prices`, `/api/xbox-search`, `/api/xbox-deals`) en Vercel:
   ```powershell
   npx.cmd vercel --prod
   ```
2. Agrega las 6 variables `VITE_FIREBASE_*` de tu `.env.local` en Vercel (**Project Settings → Environment Variables**, o con `npx.cmd vercel env add`) y vuelve a desplegar con `npx.cmd vercel --prod`.
3. Abre `https://tu-dominio.vercel.app/admin.html` (o `/admin`), inicia sesión con tu usuario administrador y pulsa **"Cargar 338 juegos en Firebase"** para poblar tu base de datos en 1 clic.

*(Alternativa sin APIs serverless `/api/*`: también puedes compilar con `npm.cmd run build` y subir solo los estáticos con `npx.cmd -y firebase-tools@latest deploy --only hosting`).*
