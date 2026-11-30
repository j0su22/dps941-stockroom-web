# Stockroom web · Grupo Dtech

Aplicación React + Next.js para administrar inventario y proyectos, integrada con la aplicación React Native mediante Firebase Authentication y Firestore compartido.

## Integrantes

| Carnet | Estudiante |
| --- | --- |
| CA242249 | Josué David Cortez Aguilar |
| DE232708 | Rogers Daniel Deleón Escobar |

## Funciones

Correo/Google, registro técnico, recuperación y cambio de contraseña, sesión persistente, inventario y detalle, alta de referencias, entradas y traslados, salidas, instalación con evidencia, devolución buena o a cuarentena, proyectos y técnicos, historial, alertas, reportes con gráfica y exportación CSV. Los reportes y las gráficas usan datos reales de Firestore y respetan el filtrado visual de la cuenta.

## Instalación

Node 22.13.1 o superior y npm 10 o compatible con el lockfile.

```powershell
npm ci
Copy-Item .env.example .env.local
```

Completar las variables NEXT_PUBLIC_FIREBASE_* con la configuración de la app web del proyecto stockroom-dps. Mantener NEXT_PUBLIC_EMULATOR_HOST vacío para el proyecto real. No colocar claves de cuenta de servicio ni contraseñas en estas variables.

```powershell
npm run check
npm run lint
npm run dev
```

Abrir http://localhost:3000. No ejecutar JSON Server: el acceso a datos utiliza Firestore. Las credenciales de las cuentas existentes se conservan; el registro crea técnicos.

## Firebase y Vercel

1. Publicar firestore.rules desde la consola Firestore o con `npx firebase-tools deploy --only firestore:rules --project stockroom-dps`. Las reglas son idénticas a las del móvil.
2. Confirmar correo/contraseña y Google habilitados en Authentication.
3. Agregar localhost y el dominio final de Vercel a Authentication → Configuración → Dominios autorizados. Si OAuth está en pruebas, autorizar los correos que participarán.
4. Importar este repositorio en Vercel como Next.js. Configurar las mismas variables NEXT_PUBLIC_FIREBASE_* antes de compilar. No establecer EMULATOR_HOST en Vercel.
5. Comando de compilación: npm run build. Confirmar el despliegue y probar correo/Google desde el dominio público. No requiere Firebase Blaze.

Los cambios de variables públicas requieren recompilar la web. No hay claves administrativas dentro del proyecto.

## Documentación

- [Arquitectura y permisos](docs/ARQUITECTURA.md)
- [Prueba compartida web/móvil](docs/PRUEBA_INTEGRACION.md)
- [Resultados de validación](docs/VALIDACION.md)
- [Aplicación móvil](https://github.com/j0su22/dps941-stockroom-mobile)

## Mockups de referencia

[Prototipo web de Etapa 1](docs/mockups/stockroom-web.html). Descargar el HTML para visualizarlo localmente. Las pantallas mantienen la identidad azul/amarillo, navegación y organización de inventario/proyectos.

![Login de referencia](docs/mockups/01-login.png)
![Inicio de referencia](docs/mockups/02-inicio.png)

## Colaboración y licencia

Cada integrante trabaja en una rama propia y conserva sus commits. Los cambios se integran por pull request. La pertenencia como colaborador se administra en GitHub.

[CC BY-NC-SA 4.0](LICENSE). Dependencias de terceros bajo sus licencias respectivas.
