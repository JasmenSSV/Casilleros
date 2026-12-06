# Casilleros

Seguimiento de leads con reglas explícitas: cada lead es un sobre que pasa por cinco casilleros (Nuevo, Calificado, Asignado, Respondido, Sin respuesta). Unas reglas legibles lo clasifican por interés y lo asignan a un asesor, una plantilla de WhatsApp le da la bienvenida y una bitácora guarda cada paso para poder auditarlo y reintentar lo que falló.

Este repositorio es la réplica estática y verificable del flujo: las reglas, las plantillas y la bitácora corren en el navegador con datos inventados. No llama a Zoho Bigin ni a la API de WhatsApp.

- **En el navegador** (`web/`): pared de casilleros con arrastre y «Mover a…» por teclado, ficha del lead con matasellos, editor de reglas con prueba, bitácora con reintentos y vista previa de plantillas.
- **En Python** (`src/casilleros/`): las mismas reglas y plantillas, el generador de datos con semilla fija y una línea de comandos.

## Resultado con los datos de ejemplo

86 leads: Nuevo 9, Calificado 21, Asignado 18, Respondido 27, Sin respuesta 11. La bitácora de hoy (5 de diciembre de 2026, 10:50) suma 62 pasos: 60 bien, 1 reintentando y 1 fallo. Hay un lead duplicado detectado por teléfono. Python y navegador clasifican y asignan igual a los 86 leads, comprobado con una huella SHA-256 en las pruebas.

## Reglas

Se leen de arriba abajo y gana la primera que se cumple.

| Código | Efecto |
| --- | --- |
| `R1` | Lima y presupuesto mayor a S/ 2 000: interés alto |
| `R2` | presupuesto entre S/ 800 y S/ 2 000: interés medio |
| `R3` | ninguna anterior: interés bajo |
| `A1` | Lima e interés alto: Marta |
| `A2` | canal WhatsApp: Camila |
| `A3` | Arequipa: Daniel |
| `A4` | ninguna anterior: por turnos entre los tres |

## Cómo usarlo

```
pip install -e ".[dev]"
python -m casilleros construir
python -m casilleros probar --ciudad Arequipa --presupuesto 1400 --canal formulario
python -m pytest
node --test tests/
python -m http.server 8000 --directory web
```

## Lo que no hace

- No envía mensajes a personas reales: el modo de prueba de WhatsApp solo admite números autorizados y esta página no llama a ningún servicio.
- Los leads son inventados.
- No es un CRM completo.
- Las reglas son condiciones simples; no hay puntaje ni aprendizaje automático.
- Lo que se mueve o reintenta en la página vive en la pestaña y se pierde al recargar.

## Estructura

```
src/casilleros/   reglas, plantillas, generador de datos y línea de comandos
web/              aplicación estática (HTML, CSS y JavaScript) y datos generados
tests/            pruebas en Python y en Node
```
