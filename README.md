<div align="center">ZetCode
Tu equipo de agentes de IA, en una oficina que cobra vida.
Menos terminales. Menos ruido. Más claridad.

Un entorno visual para trabajar con agentes de inteligencia artificial de forma más simple, intuitiva y amigable.



Concepto · Experiencia · Arquitectura · Estado
</div>🧩 El concepto
Trabajar con varios agentes de IA puede terminar convirtiéndose en una colección de terminales, sesiones, ventanas y logs. Cuantos más agentes se incorporan al flujo de trabajo, más difícil resulta entender qué está haciendo cada uno sin saltar constantemente entre herramientas.

ZetCode busca simplificar esa experiencia.

En lugar de representar cada agente como una terminal o una conversación aislada, los reúne en un entorno visual compartido: una oficina isométrica habitada por pequeños personajes llamados Zetitos.

Desde esa oficina podés reconocer qué agentes están trabajando, cuáles esperan instrucciones, quién está planificando y quién necesita atención. La interacción se vuelve más directa y el trabajo diario, menos saturado de texto.

ZetCode no pretende eliminar las herramientas técnicas ni reemplazar la terminal cuando se necesita control granular. Propone una forma más amigable de interactuar con los agentes y mantener una visión general de lo que sucede.
La oficina es la interfaz. La información técnica está disponible cuando la necesitás, no ocupando toda la pantalla todo el tiempo.

🏢 La experiencia

La oficina no es solamente un escenario decorativo: sus espacios representan distintas actividades del flujo de trabajo. Los Zetitos se desplazan por el entorno según la tarea que estén realizando.
Cómo se usa
1. Seleccionás un Zetito. Cada personaje representa un agente conectado.
2. Elegís una actividad. Por ejemplo, programar, planificar, testear o trabajar con servidores.
3. Le das instrucciones. Una burbuja de diálogo permite escribir el prompt directamente desde la oficina.
4. El Zetito se pone en marcha. Se desplaza hasta el espacio correspondiente y la escena refleja su actividad.
5. Consultás los detalles cuando quieras. Podés abrir una vista técnica con tareas, estado, consumo de tokens, historial y logs.
Los espacios
Espacio	Actividad
Escritorios de desarrollo	Programación y ejecución de tareas
Sala de reuniones	Planificación y análisis
Zona de testing	Pruebas y validación
Área de servidores	Infraestructura y despliegues
Espacios creativos	Diseño y trabajo visual
Estados visibles
Los estados del agente se traducen a señales visuales fáciles de reconocer. La escena representa el estado recibido; no es la fuente de verdad de la lógica del agente.
Estado conceptual	Representación
working	Zetito trabajando frente a su computadora
waiting_input	Zetito esperando con un signo de pregunta
planning	Zetito frente al pizarrón
idle	Zetito descansando
out_of_tokens	Ojos en espiral para indicar que agotó sus tokens
high_usage	Animación de cansancio o bostezo
Los nombres son estados conceptuales de referencia y podrán ajustarse durante la implementación.
🤖 Zet y los Zetitos
Zet es la mascota de NeztLabs. Los Zetitos son los personajes que habitan ZetCode y representan a los distintos agentes de IA.

Todos parten de una misma identidad visual, pero pueden diferenciarse mediante colores, símbolos y accesorios asociados al proveedor. Así se reconoce qué agente está trabajando sin perder la coherencia del universo visual.

La personalidad y las animaciones hacen que el entorno se sienta vivo, pero tienen una función práctica: comunicar actividad y disponibilidad sin exigir que el usuario lea constantemente información técnica.
🎯 Principios del producto
- Claridad visual: entender qué está pasando de un vistazo.
- Interacción amigable: asignar tareas y dar instrucciones sin depender de flujos complejos de comandos.
- Menos saturación: reducir el ruido de múltiples terminales, ventanas y salidas de texto.
- Profundidad a demanda: logs, sesiones y métricas siguen disponibles cuando hacen falta.
- Personalidad sin distracciones: los Zetitos hacen más agradable la experiencia sin convertir la productividad en un juego obligatorio.
La productividad es la utilidad, la simplicidad es la propuesta de valor y la personalidad es parte de la experiencia.
🕹️ Personalización y gamificación
La oficina puede evolucionar junto con el usuario y su forma de trabajar. Algunas ideas en exploración:
- Personalización de la oficina, mobiliario y decoración.
- Apariencias, accesorios y elementos para los Zetitos.
- Retos y actividades opcionales.
- Juegos breves dentro del entorno.
- Aprende con Zet: una experiencia educativa basada en desafíos prácticos para aprender programación agentic haciendo.
Estas funciones son ideas de producto sujetas a validación; no forman parte necesariamente del primer MVP.
🧱 Arquitectura propuesta
El stack está pensado para que la oficina se sienta viva sin que el sistema se vuelva difícil de mantener.
Frontend
Tecnología	Responsabilidad
Astro	Landing y shell de la aplicación. Mantiene livianas las partes que no necesitan JavaScript.
React	Interacciones de la aplicación: paneles, menú de acciones, burbujas de prompt y controles.
Three.js	Renderizado de la oficina isométrica, personajes, animaciones y desplazamientos.
Three.js representa visualmente los estados, pero no administra la lógica del negocio. Si un agente está trabajando, esperando instrucciones o sin tokens, la aplicación comunica ese estado a la escena y esta lo traduce en una animación.
Backend
Tecnología	Responsabilidad
Go	Orquestación, coordinación de agentes, concurrencia y emisión de eventos.
PostgreSQL	Datos persistentes: usuarios, proyectos, tareas, planes e historial.
Redis	Estado en vivo, colas de tareas y pub/sub para comunicar cambios en tiempo real.
PostgreSQL conserva la información persistente. Redis ayuda a distribuir los cambios inmediatos —por ejemplo, que un Zetito comenzó una tarea, terminó o necesita atención— para que la interfaz pueda actualizarse sin recargar la página.
Arquitectura de software
Monolito modular + arquitectura hexagonal.

Cada proveedor de agentes —Claude Code, Codex, Grok, DeepSeek u otros— se integra mediante un adaptador detrás de un puerto común.

El núcleo de ZetCode no necesita conocer los detalles internos de cada proveedor. Trabaja con una interfaz común para solicitar la ejecución de tareas y recibir eventos o actualizaciones.

Esto permite incorporar nuevos proveedores sin reescribir la lógica central ni la oficina: se agrega el adaptador correspondiente y su representación visual.

Los microservicios quedan para más adelante. La prioridad es validar el MVP con un monolito modular bien separado. Si el producto llega a producción y algún módulo necesita escalar o desplegarse de forma independiente, se podrá extraer entonces —por ejemplo, facturación u orquestación— en lugar de sumar complejidad antes de necesitarla.
🗺️ Módulos previstos
La separación funcional inicial puede organizarse alrededor de estos módulos:
Módulo	Responsabilidad
agents	Proveedores, conexiones, sesiones y ciclo de vida de los agentes
projects	Proyectos, contexto y organización del trabajo
tasks	Creación, asignación, ejecución y seguimiento de tareas
office	Estado visual, espacios, personajes y eventos de escena
realtime	Distribución de eventos y actualización de estados
billing	Planes, límites y suscripciones
gamification	Personalización, retos y progresión opcional
Esta división es una propuesta inicial de organización, no una afirmación de que todos los módulos estén implementados.
💳 Modelo de negocio
ZetCode se plantea como un producto SaaS con una modalidad gratuita y planes pagos. La estructura inicial está en evaluación:
Plan	Agentes	Propuesta
Free	4	Uso personal
Pro	8	Equipos de hasta 2 personas y acceso a la mesa grande
Premium	Por definir	Mayor capacidad y funcionalidades adicionales
Los límites, precios y características definitivas todavía deben validarse. La expansión de los planes también podría reflejarse dentro de la oficina, por ejemplo, desbloqueando espacios de trabajo adicionales.
🧭 Estado del proyecto
Etapa: validación y definición del MVP.

La propuesta conceptual y la dirección visual de la oficina están definidas. La implementación técnica, las integraciones con proveedores y el alcance final de las funcionalidades están sujetos a validación.
Próximos objetivos
- [ ] Definir el contrato común para integrar proveedores de agentes.
- [ ] Validar el flujo de conexión y ejecución de un agente.
- [ ] Implementar el entorno isométrico interactivo.
- [ ] Sincronizar estados del backend con las animaciones de los Zetitos.
- [ ] Construir la interacción para seleccionar agentes y asignar tareas.
- [ ] Incorporar la vista técnica con información detallada.
- [ ] Validar la experiencia completa con usuarios.
🌐 Sobre Nezt
Nezt es el ecosistema detrás de distintas iniciativas y proyectos.
- NeztLabs: división de desarrollo de software y productos tecnológicos.
- NeztGG: división orientada a los eSports y los videojuegos.
ZetCode nace dentro de NeztLabs como una propuesta para hacer que trabajar con inteligencia artificial sea más accesible, visual y agradable.
<div align="center">ZetCode

Your agents. Your office. Your team.

Un proyecto de NeztLabs.
</div>
