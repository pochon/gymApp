# Roles y permisos

| Acción | Admin | Entrenador | Alumno |
|---|---|---|---|
| Ver su propio perfil | ✅ | ✅ | ✅ |
| Editar su propio perfil | ✅ | ✅ | ✅ |
| Ver biblioteca de ejercicios | ✅ | ✅ | ✅ |
| Favoritos propios | ✅ | ✅ | ✅ |
| Crear/editar/duplicar sus rutinas | ✅ | ✅ | ✅ |
| Ver todas las rutinas | ✅ (`routines.all`) | ❌ | ❌ |
| Crear/editar ejercicios | ✅ | ✅ | ❌ |
| Activar/desactivar ejercicios | ✅ | ❌ | ❌ |
| Registrar/editar sus entrenamientos | ✅ | ✅ | ✅ |
| Editar entrenamientos de otros | ❌ | ❌ | ❌ |
| Medidas corporales propias | ✅ | ✅ | ✅ |
| Ver usuarios | ✅ | ✅ (solo lectura) | ❌ |
| Editar usuarios / roles | ✅ | ❌ | ❌ |
| Activar/desactivar cuentas | ✅ | ❌ | ❌ |
| Cambiar configuración y tema | ✅ | ❌ | ❌ |
| Importar catálogo | ✅ | ❌ | ❌ |
| Ver auditoría | ✅ | ❌ | ❌ |
| Subir imagen de perfil | ✅ | ✅ | ✅ |
| Subir imagen de ejercicio | ✅ | ✅ | ❌ |

## Reglas adicionales

- Un usuario solo puede modificar su propio perfil.
- No se puede desactivar ni quitar el rol al último administrador activo.
- Los entrenadores pueden consultar la lista de usuarios, pero no modificarla.
- El administrador puede guardar una rutina para otro usuario indicando `usuarioId`.
- Todas las reglas se validan también en el backend de Apps Script; el frontend solo refleja permisos en la interfaz.
- La sesión expira a los 7 días y el token se invalida al cerrar sesión.
