<div align="center">

# ZetCode

Tu equipo de agentes de IA, en una oficina que cobra vida.

Menos terminales. Menos ruido. Más claridad.

Un entorno visual para trabajar con agentes de inteligencia artificial de forma más simple, intuitiva y amigable.

</div>

## 🧩 El concepto

Trabajar con varios agentes de IA puede terminar convirtiéndose en una colección de terminales, sesiones, ventanas y logs. Cuantos más agentes se incorporan al flujo de trabajo, más difícil resulta entender qué está haciendo cada uno sin saltar constantemente entre herramientas.

ZetCode busca simplificar esa experiencia.

En lugar de representar cada agente como una terminal o una conversación aislada, los reúne en un entorno visual compartido: una oficina isométrica habitada por pequeños personajes llamados Zetitos.

Desde esa oficina podés reconocer qué agentes están trabajando, cuáles esperan instrucciones, quién está planificando y quién necesita atención. La interacción se vuelve más directa y el trabajo diario, menos saturado de texto.

ZetCode no pretende eliminar las herramientas técnicas ni reemplazar la terminal cuando se necesita control granular. Propone una forma más amigable de interactuar con los agentes y mantener una visión general de lo que sucede.

> La oficina es la interfaz. La información técnica está disponible cuando la necesitás, no ocupando toda la pantalla todo el tiempo.

## 🏢 La experiencia

La oficina no es solamente un escenario decorativo: sus espacios representan distintas actividades del flujo de trabajo. Los Zetitos se desplazan por el entorno según la tarea que estén realizando.

### Cómo se usa

1. Seleccionás un Zetito. Cada personaje representa un agente conectado.
2. Elegís una actividad. Por ejemplo, programar, planificar, testear o trabajar con servidores.
3. Le das instrucciones. Una burbuja de diálogo permite escribir el prompt directamente desde la oficina.
4. El Zetito se pone en marcha. Se desplaza hasta el espacio correspondiente y la escena refleja su actividad.
5. Consultás los detalles cuando quieras. Podés abrir una vista técnica con tareas, estado, consumo de tokens, historial y logs.

### Los espacios

| Espacio                 | Actividad                            |
| ----------------------- | ------------------------------------ |
| Escritorios de desarrollo | Programación y ejecución de tareas |
| Sala de reuniones       | Planificación y análisis             |
| Zona de testing         | Pruebas y validación                 |
| Área de servidores      | Infraestructura y despliegues        |
| Espacios creativos      | Diseño y trabajo visual              |

### Estados visibles

Los estados del agente se traducen a señales visuales fáciles de reconocer. La escena representa el estado recibido; no es la fuente de verdad de la lógica del agente.

| Estado conceptual | Representación                                      |
| ----------------- | --------------------------------------------------- |
| `working`         | Zetito trabajando frente a su computadora           |
| `waiting_input`   | Zetito esperando con un signo de pregunta           |
| `planning`        | Zetito frente al pizarrón                           |
| `idle`            | Zetito descansando                                  |
| `out_of_tokens`   | Ojos en espiral para indicar que agotó sus tokens   |
| `high_usage`      | Animación de cansancio o bostezo                    |

Los nombres son estados conceptuales de referencia y podrán ajustarse durante la implementación.

## 🤖 Zet y los Zetitos

Zet es la mascota de NeztLabs. Los Zetitos son los personajes que habitan ZetCode y representan a los distintos agentes de IA.

Todos parten de una misma identidad visual, pero pueden diferenciarse mediante colores, símbolos y accesorios asociados al proveedor. Así se reconoce qué agente está trabajando sin perder la coherencia del universo visual.

La personalidad y las animaciones hacen que el entorno se sienta vivo, pero tienen una función práctica: comunicar actividad y disponibilidad sin exigir que el usuario lea constantemente información técnica.

## 🎯 Principios del producto

- **Claridad visual**: entender qué está pasando de un vistazo.
- **Interacción amigable**: asignar tareas y dar instrucciones sin depender de flujos complejos de comandos.
- **Menos saturación**: reducir el ruido de múltiples terminales, ventanas y salidas de texto.
- **Profundidad a demanda**: logs, sesiones y métricas siguen disponibles cuando hacen falta.
- **Personalidad sin distracciones**: los Zetitos hacen más agradable la experiencia sin convertir la productividad en un juego obligatorio.

> La productividad es la utilidad, la simplicidad es la propuesta de valor y la personalidad es parte de la experiencia.

## 🕹️ Personalización y gamificación

La oficina puede evolucionar junto con el usuario y su forma de trabajar. Algunas ideas en exploración:

- Personalización de la oficina, mobiliario y decoración.
- Apariencias, accesorios y elementos para los Zetitos.
- Retos y actividades opcionales.
- Juegos breves dentro del entorno.
- Aprende con Zet: una experiencia educativa basada en desafíos prácticos para aprender programación agentic haciendo.

Estas funciones son ideas de producto sujetas a validación; no forman parte necesariamente del primer MVP.

## 💳 Modelo de negocio

ZetCode se plantea como un producto SaaS con una modalidad gratuita y planes pagos. La estructura inicial está en evaluación:

| Plan    | Agentes    | Propuesta                                              |
| ------- | ---------- | ------------------------------------------------------ |
| Free    | 4          | Uso personal                                           |
| Pro     | 8          | Equipos de hasta 2 personas y acceso a la mesa grande  |
| Premium | Por definir | Mayor capacidad y funcionalidades adicionales          |

Los límites, precios y características definitivas todavía deben validarse. La expansión de los planes también podría reflejarse dentro de la oficina, por ejemplo, desbloqueando espacios de trabajo adicionales.

Este modelo de negocio es visión futura y queda fuera del alcance del MVP local-first, que no incluye cuentas, cloud ni billing.

## 🧭 Estado del proyecto

**Etapa:** validación y definición del MVP.

**Dirección actual del MVP (2026-12-23):** aplicación de escritorio local-first con modelo BYOK (el usuario aporta su propia API key), sin cuentas, cloud ni billing en el MVP. La oficina visual, los Zetitos persistentes, la cola de tareas y las aprobaciones forman parte de este MVP; el detalle está en el [SDD inicial del MVP](sdd/mvp/README.md). El modo hosted futuro prevé PostgreSQL gestionado por Supabase; no forma parte del MVP local-first y AWS Amplify queda descartado.

La propuesta conceptual y la dirección visual de la oficina están definidas. La implementación técnica, las integraciones con proveedores y el alcance final de las funcionalidades están sujetos a validación por el prototipo H0.

El modelo SaaS y la gamificación descritos en este documento siguen siendo visión de producto a futuro, fuera del alcance del MVP.

### Próximos objetivos

- [ ] Ejecutar el spike H0 con Nemotron free vía OpenRouter (tool calling, streaming, uso y errores).
- [ ] Implementar el backend core y el runtime de agente en Go con persistencia SQLite y transporte local REST + SSE.
- [ ] Construir la UI web funcional: agentes, tareas, panel técnico y aprobaciones.
- [ ] Implementar el entorno isométrico interactivo y sincronizar estados de dominio con las animaciones de los Zetitos.
- [ ] Empaquetar la app desktop Tauri con sidecar Go, keychain y selector de carpeta.
- [ ] Validar la experiencia completa con usuarios nuevos usando Nemotron free.

## 🌐 Sobre Nezt

Nezt es el ecosistema detrás de distintas iniciativas y proyectos.

- **NeztLabs**: división de desarrollo de software y productos tecnológicos.
- **NeztGG**: división orientada a los eSports y los videojuegos.

ZetCode nace dentro de NeztLabs como una propuesta para hacer que trabajar con inteligencia artificial sea más accesible, visual y agradable.
