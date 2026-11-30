# Base y cambios de integración

Repositorio base: dps941-stockroom-web

Commit de partida: a25ef56276099bf93e9035d34f8caaa4d42f5e19

Se sustituyó JSON Server y los mocks por Firebase compartido. Las rutas conservan las áreas de operación y la identidad azul/amarillo de Stockroom. El estado utiliza Context API, los servicios ejecutan transacciones y la lógica pura comparte contratos con el móvil. Se incorporan autenticación, administración de referencias/proyectos/permisos, reportes calculados y CSV. Entradas y traslados generan historial atómico.

No hay migración destructiva ni resembra. Se mantienen los UID y las colecciones existentes.
