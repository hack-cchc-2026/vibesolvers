# ATALAYA · Guía de identidad

![Identidad de ATALAYA](identidad.png)

**La postventa inmobiliaria que se anticipa.** La torre de observación resume la tarea de postventa. Mirar el edificio completo ayuda a detectar cuándo un aviso en una vivienda puede afectar a otra.

## Elegir el archivo

| Uso | Archivo |
| --- | --- |
| Barra de navegación, documentos y fondos claros | [Marca principal SVG](atalaya.svg) · [PNG transparente](atalaya.png) |
| Fondo Noche o violeta | [Versión blanca SVG](atalaya-inverso.svg) · [PNG transparente](atalaya-inverso.png) |
| Impresión a una tinta | [Versión monocroma](atalaya-monocromo.svg) · [PNG](atalaya-monocromo.png) |
| Menú contraído, navegador o acceso directo | [Torre SVG](simbolo.svg) · [Torre PNG](simbolo.png) · [Favicon](favicon.svg) · [Icono PNG](icono.png) |
| Cabecera del repositorio o presentación | [Portada 1800 × 720](portada.png) · [Formato vertical](movil.png) |
| Ilustración editorial | [Cordillera y balcones](cordillera.png) |
| Diseño web | [Vista adaptable](index.html) · [Variables de estilo](marca.css) |

## Construcción y legibilidad

La cubierta separada, el mirador abierto y el arco de entrada distinguen la torre. La palabra ATALAYA se dibujó en siete contornos vectoriales. Las cuatro A comparten forma y altura. La torre y las letras apoyan sobre la misma línea base. El borde inferior del techo coincide con la altura de las mayúsculas. En la versión C, las letras miden 60 unidades y el techo añade 18. La torre completa mide 78 unidades. El espacio entre letras se ajustó según sus diagonales. Usa el archivo completo para conservar esos ajustes.

- Deja libre alrededor de la firma al menos media altura de una A.
- En web usa la firma a partir de 140 px de ancho. Para espacios menores, usa la torre. Reserva el favicon para 16–32 px.
- Mantén las proporciones. Evita sombras, contornos, giros y fondos con detalle detrás de la marca.
- Sobre la ilustración, coloca la marca en un área lisa separada como en la portada.

## Color

| Color | HEX | Función |
| --- | --- | --- |
| Iris | `#5B49E4` | Acción principal, foco y símbolo |
| Sombra | `#39299C` | Enlaces y texto sobre Bruma |
| Noche | `#211939` | Texto, marca a una tinta y fondo oscuro |
| Lavanda | `#AA9AFF` | Acento sobre Noche |
| Sol | `#FFC399` | Voz, luz de ventanas y detalles editoriales |
| Papel | `#FBFAF8` | Fondo principal |
| Bruma | `#EEEBFC` | Selecciones y superficies secundarias |

Noche sobre Papel ofrece un contraste de 15,94 a 1. Blanco sobre Iris alcanza 5,97 a 1. Para Sol y Lavanda usa texto Noche. Conserva colores semánticos propios para las alertas y acompaña cada estado con texto.

## Tipografía y tono

Usa Geist en títulos y lectura (títulos grandes en peso 400, apretados) y Geist Mono para rótulos en mayúsculas, folios y cifras. Las páginas cargan las dos desde Google Fonts y tienen alternativas locales. Los logotipos funcionan sin fuentes instaladas.

La interfaz va en blanco, con esquinas rectas, baldosas grises separadas por 4 px y rótulos en Noche («:: OPERACIÓN»). Iris queda para la acción principal y el foco; Lavanda y Sol, para la baldosa que se destaca. Las pantallas de trabajo van siempre en claro; solo la bienvenida sigue el modo oscuro del equipo.

En mensajes de postventa, explica el hecho confirmado y el siguiente paso. Por ejemplo, «Registramos tu aviso. La constructora todavía debe confirmar la visita». Usa verbos concretos en los controles, como «Revisar aviso» o «Ver historial».

## Uso en el repositorio

Para insertar la portada en el README raíz:

```md
![ATALAYA. La postventa inmobiliaria que se anticipa](ATALAYA/identidad/portada.png)
```

Abre `index.html` para revisar la composición y un ejemplo estático de interfaz. La ilustración es una pieza generada con ChatGPT (OpenAI) para la marca, según los metadatos C2PA de `cordillera.png`. El caso de filtración es ilustrativo. La guía no activa funciones de postventa.

