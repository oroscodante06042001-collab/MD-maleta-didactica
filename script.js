const asignatura =
    document.getElementById(
        "asignatura"
    );

const docente =
    document.getElementById(
        "docente"
    );

const zona =
    document.getElementById(
        "zona"
    );

const enfoque =
    document.getElementById(
        "enfoque"
    );

const actividades =
    document.getElementById(
        "actividades"
    );

const examenes =
    document.getElementById(
        "examenes"
    );

const programa =
    document.getElementById(
        "programa"
    );

const pdfPrograma =
    document.getElementById(
        "pdfPrograma"
    );

const nombreArchivo =
    document.getElementById(
        "nombreArchivo"
    );

const btnGenerar =
    document.getElementById(
        "btnGenerar"
    );

const btnLimpiar =
    document.getElementById(
        "btnLimpiar"
    );

const btnPDF =
    document.getElementById(
        "btnPDF"
    );

const btnWord =
    document.getElementById(
        "btnWord"
    );

const cargando =
    document.getElementById(
        "cargando"
    );

const resultado =
    document.getElementById(
        "resultado"
    );

const documentoPDF =
    document.getElementById(
        "documentoPDF"
    );

const cajaError =
    document.getElementById(
        "error"
    );

function escapar(valor) {
    return String(valor ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function arraySeguro(valor) {
    return Array.isArray(valor)
        ? valor
        : [];
}

function numero(
    valor,
    defecto = 0
) {
    const n =
        Number(valor);

    return Number.isFinite(n)
        ? n
        : defecto;
}

function entero(valor) {
    return String(
        Math.round(
            numero(valor)
        )
    );
}

function limpiarNombre(texto) {
    return String(
        texto ||
        "Maleta_Didactica"
    )
        .normalize("NFD")
        .replace(
            /[\u0300-\u036f]/g,
            ""
        )
        .replace(
            /[^a-zA-Z0-9_-]/g,
            "_"
        )
        .replace(
            /_+/g,
            "_"
        )
        .substring(0, 60);
}

function mostrarError(mensaje) {
    cajaError.textContent =
        mensaje;

    cajaError.classList
        .remove("oculto");
}

function ocultarError() {
    cajaError.textContent =
        "";

    cajaError.classList
        .add("oculto");
}

function iniciarCarga() {
    btnGenerar.disabled =
        true;

    btnLimpiar.disabled =
        true;

    cargando.classList
        .remove("oculto");
}

function terminarCarga() {
    btnGenerar.disabled =
        false;

    btnLimpiar.disabled =
        false;

    cargando.classList
        .add("oculto");
}

pdfPrograma.addEventListener(
    "change",
    () => {
        ocultarError();

        const archivo =
            pdfPrograma.files[0];

        if (!archivo) {
            nombreArchivo.textContent =
                "";

            return;
        }

        if (
            archivo.type !==
            "application/pdf"
        ) {
            mostrarError(
                "El archivo seleccionado debe ser PDF."
            );

            pdfPrograma.value =
                "";

            nombreArchivo.textContent =
                "";

            return;
        }

        nombreArchivo.textContent =
            `✓ Programa seleccionado: ${archivo.name}`;
    }
);

btnGenerar.addEventListener(
    "click",
    async () => {
        ocultarError();

        const archivo =
            pdfPrograma.files[0];

        if (
            !asignatura.value.trim() &&
            !programa.value.trim() &&
            !archivo
        ) {
            mostrarError(
                "Debes proporcionar información académica o adjuntar un PDF."
            );

            return;
        }

        const totalActividades =
            Number.parseInt(
                actividades.value
            );

        const totalExamenes =
            Number.parseInt(
                examenes.value
            );

        if (
            Number.isNaN(
                totalActividades
            ) ||
            totalActividades < 2
        ) {
            mostrarError(
                "Debe existir un mínimo de 2 actividades."
            );

            return;
        }

        if (
            Number.isNaN(
                totalExamenes
            ) ||
            totalExamenes < 0 ||
            totalExamenes >=
                totalActividades
        ) {
            mostrarError(
                "La cantidad de exámenes debe ser menor al total de actividades."
            );

            return;
        }

        iniciarCarga();

        try {
            const datos =
                new FormData();

            datos.append(
                "asignatura",
                asignatura.value.trim()
            );

            datos.append(
                "docente",
                docente.value.trim()
            );

            datos.append(
                "zona",
                zona.value.trim()
            );

            datos.append(
                "enfoque",
                enfoque.value.trim()
            );

            datos.append(
                "actividades",
                actividades.value
            );

            datos.append(
                "examenes",
                examenes.value
            );

            datos.append(
                "programa",
                programa.value.trim()
            );

            if (archivo) {
                datos.append(
                    "pdfPrograma",
                    archivo
                );
            }

            const respuesta =
                await fetch(
                    "/api/generar",
                    {
                        method:
                            "POST",

                        body:
                            datos
                    }
                );

            let respuestaJSON;

            try {
                respuestaJSON =
                    await respuesta.json();

            } catch {
                throw new Error(
                    "El servidor devolvió una respuesta no válida."
                );
            }

            if (!respuesta.ok) {
                throw new Error(
                    respuestaJSON.error ||
                    "No se pudo generar la maleta."
                );
            }

            if (
                !respuestaJSON.maleta
            ) {
                throw new Error(
                    "El servidor no devolvió una planificación válida."
                );
            }

            renderizarMaleta(
                respuestaJSON.maleta
            );

            resultado.classList
                .remove("oculto");

            setTimeout(
                () => {
                    resultado.scrollIntoView({
                        behavior:
                            "smooth",

                        block:
                            "start"
                    });
                },
                120
            );

        } catch (error) {
            console.error(error);

            mostrarError(
                error.message ||
                "No se pudo completar la generación."
            );

        } finally {
            terminarCarga();
        }
    }
);

btnLimpiar.addEventListener(
    "click",
    () => {
        asignatura.value = "";
        docente.value = "";
        zona.value = "";
        enfoque.value = "";

        actividades.value =
            "7";

        examenes.value =
            "2";

        programa.value = "";
        pdfPrograma.value = "";

        nombreArchivo.textContent =
            "";

        documentoPDF.innerHTML =
            "";

        resultado.classList
            .add("oculto");

        ocultarError();

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }
);

btnPDF.addEventListener(
    "click",
    async () => {

        if (
            !documentoPDF
                .innerHTML
                .trim()
        ) {
            return;
        }

        btnPDF.disabled =
            true;

        ocultarError();

        const nombre =
            limpiarNombre(
                asignatura.value ||
                "Maleta_Didactica"
            );

        const documentoExportar =
            documentoPDF.querySelector(
                ".documento-maleta"
            ) ||
            documentoPDF;

        try {
            documentoPDF
                .classList
                .add(
                    "modo-exportacion"
                );

            await new Promise(
                resolve => {
                    requestAnimationFrame(
                        () => {
                            requestAnimationFrame(
                                resolve
                            );
                        }
                    );
                }
            );

            const opciones = {
                margin: [
                    9,
                    9,
                    10,
                    9
                ],

                filename:
                    `${nombre}_Maleta_Didactica.pdf`,

                image: {
                    type:
                        "jpeg",

                    quality:
                        0.98
                },

                html2canvas: {
                    scale:
                        2,

                    useCORS:
                        true,

                    allowTaint:
                        false,

                    letterRendering:
                        true,

                    logging:
                        false,

                    backgroundColor:
                        "#ffffff",

                    scrollX:
                        0,

                    scrollY:
                        0
                },

                jsPDF: {
                    unit:
                        "mm",

                    format:
                        "a4",

                    orientation:
                        "portrait",

                    compress:
                        true
                },

                pagebreak: {
                    mode: [
                        "css",
                        "legacy"
                    ],

                    before: [
                        ".contenido-documento"
                    ],

                    avoid: [
                        ".titulo-seccion-doc",
                        ".ficha-cabecera",
                        ".ficha-identificacion",
                        ".rubrica-encabezado",
                        ".rubrica-indicador-titulo",
                        ".nivel-rubrica",
                        ".referencia-rubrica",
                        ".bloque-fundamento",
                        ".fila-matriz"
                    ]
                }
            };

            await html2pdf()
                .set(
                    opciones
                )
                .from(
                    documentoExportar
                )
                .save();

        } catch (error) {
            console.error(
                error
            );

            mostrarError(
                "No se pudo generar el PDF."
            );

        } finally {
            documentoPDF
                .classList
                .remove(
                    "modo-exportacion"
                );

            btnPDF.disabled =
                false;
        }
    }
);
function textoWord(valor) {
    return String(valor ?? "")
        .replace(/\u00a0/g, " ")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function parrafoWord(
    texto,
    opciones = {}
) {
    const {
        Paragraph,
        TextRun,
        HeadingLevel,
        AlignmentType
    } = window.docx;

    const limpio =
        textoWord(
            texto
        );

    if (!limpio) {
        return null;
    }

    const niveles = {
        1:
            HeadingLevel.TITLE,

        2:
            HeadingLevel.HEADING_1,

        3:
            HeadingLevel.HEADING_2,

        4:
            HeadingLevel.HEADING_3
    };

    return new Paragraph({
        heading:
            opciones.nivel
                ? niveles[
                    opciones.nivel
                ]
                : undefined,

        alignment:
            opciones.centrado
                ? AlignmentType.CENTER
                : undefined,

        spacing: {
            after:
                opciones.nivel
                    ? 180
                    : 100,

            line:
                260
        },

        children: [
            new TextRun({
                text:
                    limpio,

                bold:
                    Boolean(
                        opciones.negrita
                    ),

                size:
                    opciones.tamano ||
                    (
                        opciones.nivel
                            ? 26
                            : 20
                    ),

                color:
                    opciones.color ||
                    "273849"
            })
        ]
    });
}

function tablaWord(
    tablaHTML
) {
    const {
        Table,
        TableRow,
        TableCell,
        Paragraph,
        TextRun,
        WidthType,
        BorderStyle,
        VerticalAlign
    } = window.docx;

    const filasHTML =
        Array.from(
            tablaHTML.rows ||
            []
        );

    if (!filasHTML.length) {
        return null;
    }

    const filas =
        filasHTML.map(
            (
                filaHTML,
                indiceFila
            ) => {

                const celdas =
                    Array.from(
                        filaHTML.cells ||
                        []
                    )
                        .map(
                            celdaHTML => {

                                const esCabecera =
                                    celdaHTML
                                        .tagName
                                        .toLowerCase() ===
                                        "th" ||
                                    (
                                        indiceFila === 0 &&
                                        tablaHTML
                                            .querySelector(
                                                "thead"
                                            )
                                    );

                                return new TableCell({
                                    verticalAlign:
                                        VerticalAlign.TOP,

                                    shading:
                                        esCabecera
                                            ? {
                                                fill:
                                                    "082B4F"
                                            }
                                            : undefined,

                                    margins: {
                                        top:
                                            80,

                                        bottom:
                                            80,

                                        left:
                                            90,

                                        right:
                                            90
                                    },

                                    children: [
                                        new Paragraph({
                                            spacing: {
                                                after:
                                                    0,

                                                line:
                                                    220
                                            },

                                            children: [
                                                new TextRun({
                                                    text:
                                                        textoWord(
                                                            celdaHTML
                                                                .innerText
                                                        ) ||
                                                        " ",

                                                    bold:
                                                        esCabecera,

                                                    color:
                                                        esCabecera
                                                            ? "FFFFFF"
                                                            : "273849",

                                                    size:
                                                        16
                                                })
                                            ]
                                        })
                                    ]
                                });
                            }
                        );

                return new TableRow({
                    cantSplit:
                        true,

                    children:
                        celdas
                });
            }
        );

    return new Table({
        width: {
            size:
                100,

            type:
                WidthType.PERCENTAGE
        },

        borders: {
            top: {
                style:
                    BorderStyle.SINGLE,

                size:
                    2,

                color:
                    "CBD5DC"
            },

            bottom: {
                style:
                    BorderStyle.SINGLE,

                size:
                    2,

                color:
                    "CBD5DC"
            },

            left: {
                style:
                    BorderStyle.SINGLE,

                size:
                    2,

                color:
                    "CBD5DC"
            },

            right: {
                style:
                    BorderStyle.SINGLE,

                size:
                    2,

                color:
                    "CBD5DC"
            },

            insideHorizontal: {
                style:
                    BorderStyle.SINGLE,

                size:
                    1,

                color:
                    "D6E0E8"
            },

            insideVertical: {
                style:
                    BorderStyle.SINGLE,

                size:
                    1,

                color:
                    "D6E0E8"
            }
        },

        rows:
            filas
    });
}

function convertirWord(
    elemento
) {
    if (
        !elemento ||
        elemento.nodeType !== 1
    ) {
        return [];
    }

    const tag =
        elemento.tagName
            .toLowerCase();

    if (
        tag ===
        "table"
    ) {
        const tabla =
            tablaWord(
                elemento
            );

        return tabla
            ? [tabla]
            : [];
    }

    if (
        /^h[1-4]$/
            .test(
                tag
            )
    ) {
        const parrafo =
            parrafoWord(
                elemento.innerText,
                {
                    nivel:
                        Number(
                            tag.substring(
                                1
                            )
                        ),

                    negrita:
                        true,

                    color:
                        "082B4F"
                }
            );

        return parrafo
            ? [parrafo]
            : [];
    }

    if (
        tag ===
        "p"
    ) {
        const parrafo =
            parrafoWord(
                elemento.innerText
            );

        return parrafo
            ? [parrafo]
            : [];
    }

    if (
        tag ===
        "li"
    ) {
        const {
            Paragraph,
            TextRun
        } = window.docx;

        const limpio =
            textoWord(
                elemento.innerText
            );

        if (!limpio) {
            return [];
        }

        return [
            new Paragraph({
                bullet: {
                    level:
                        0
                },

                spacing: {
                    after:
                        60,

                    line:
                        240
                },

                children: [
                    new TextRun({
                        text:
                            limpio,

                        size:
                            19,

                        color:
                            "273849"
                    })
                ]
            })
        ];
    }

    if (
        tag === "ul" ||
        tag === "ol"
    ) {
        return Array.from(
            elemento.children
        )
            .flatMap(
                convertirWord
            );
    }

    const hijos =
        Array.from(
            elemento.children
        );

    const bloques =
        new Set([
            "div",
            "section",
            "article",
            "header",
            "footer",
            "main",
            "table",
            "ul",
            "ol",
            "p",
            "h1",
            "h2",
            "h3",
            "h4"
        ]);

    const tieneBloques =
        hijos.some(
            hijo =>
                bloques.has(
                    hijo.tagName
                        .toLowerCase()
                )
        );

    if (!tieneBloques) {
        const limpio =
            textoWord(
                elemento.innerText
            );

        if (!limpio) {
            return [];
        }

        const parrafo =
            parrafoWord(
                limpio,
                {
                    negrita:
                        tag === "strong" ||
                        tag === "b"
                }
            );

        return parrafo
            ? [parrafo]
            : [];
    }

    return hijos.flatMap(
        convertirWord
    );
}

async function descargarWord() {
    if (
        !documentoPDF
            .innerHTML
            .trim()
    ) {
        return;
    }

    if (!window.docx) {
        mostrarError(
            "No se pudo cargar el generador de Word."
        );

        return;
    }

    btnWord.disabled =
        true;

    ocultarError();

    try {
        const {
            Document,
            Packer,
            Paragraph,
            TextRun,
            PageBreak,
            AlignmentType
        } = window.docx;

        const documento =
            documentoPDF
                .querySelector(
                    ".documento-maleta"
                ) ||
            documentoPDF;

        const portada =
            documento
                .querySelector(
                    ".doc-portada"
                );

        const contenido =
            documento
                .querySelector(
                    ".contenido-documento"
                );

        const elementosWord =
            [];

        if (portada) {
            const titulo =
                portada
                    .querySelector(
                        "h1"
                    )
                    ?.innerText ||
                "Maleta Didáctica";

            const descripcion =
                portada
                    .querySelector(
                        ".doc-portada-descripcion"
                    )
                    ?.innerText ||
                "Planificación académica";

            elementosWord.push(
                new Paragraph({
                    alignment:
                        AlignmentType.CENTER,

                    spacing: {
                        before:
                            1500,

                        after:
                            260
                    },

                    children: [
                        new TextRun({
                            text:
                                "UNIVERSIDAD PRIVADA DOMINGO SAVIO",

                            bold:
                                true,

                            size:
                                25,

                            color:
                                "082B4F"
                        })
                    ]
                }),

                new Paragraph({
                    alignment:
                        AlignmentType.CENTER,

                    spacing: {
                        before:
                            450,

                        after:
                            220
                    },

                    children: [
                        new TextRun({
                            text:
                                textoWord(
                                    titulo
                                ),

                            bold:
                                true,

                            size:
                                40,

                            color:
                                "082B4F"
                        })
                    ]
                }),

                new Paragraph({
                    alignment:
                        AlignmentType.CENTER,

                    spacing: {
                        after:
                            500
                    },

                    children: [
                        new TextRun({
                            text:
                                textoWord(
                                    descripcion
                                ),

                            size:
                                22,

                            color:
                                "657586"
                        })
                    ]
                })
            );

            Array.from(
                portada.querySelectorAll(
                    ".doc-dato"
                )
            )
                .forEach(
                    dato => {

                        const etiqueta =
                            textoWord(
                                dato
                                    .querySelector(
                                        "span"
                                    )
                                    ?.innerText
                            );

                        const valor =
                            textoWord(
                                dato
                                    .querySelector(
                                        "strong"
                                    )
                                    ?.innerText
                            );

                        if (
                            etiqueta ||
                            valor
                        ) {
                            elementosWord.push(
                                new Paragraph({
                                    spacing: {
                                        after:
                                            100
                                    },

                                    children: [
                                        new TextRun({
                                            text:
                                                etiqueta
                                                    ? `${etiqueta}: `
                                                    : "",

                                            bold:
                                                true,

                                            size:
                                                19,

                                            color:
                                                "176DA8"
                                        }),

                                        new TextRun({
                                            text:
                                                valor,

                                            size:
                                                19,

                                            color:
                                                "273849"
                                        })
                                    ]
                                })
                            );
                        }
                    }
                );

            elementosWord.push(
                new Paragraph({
                    children: [
                        new PageBreak()
                    ]
                })
            );
        }

        if (contenido) {
            Array.from(
                contenido.children
            )
                .forEach(
                    hijo => {
                        elementosWord.push(
                            ...convertirWord(
                                hijo
                            )
                        );
                    }
                );
        }

        const archivoWord =
            new Document({
                creator:
                    "Universidad Privada Domingo Savio",

                title:
                    "Maleta Didáctica",

                description:
                    "Planificación académica",

                sections: [
                    {
                        properties: {
                            page: {
                                size: {
                                    width:
                                        11906,

                                    height:
                                        16838
                                },

                                margin: {
                                    top:
                                        900,

                                    right:
                                        850,

                                    bottom:
                                        900,

                                    left:
                                        850
                                }
                            }
                        },

                        children:
                            elementosWord
                    }
                ]
            });

        const blob =
            await Packer
                .toBlob(
                    archivoWord
                );

        const enlace =
            document
                .createElement(
                    "a"
                );

        const url =
            URL
                .createObjectURL(
                    blob
                );

        const nombre =
            limpiarNombre(
                asignatura.value ||
                "Maleta_Didactica"
            );

        enlace.href =
            url;

        enlace.download =
            `${nombre}_Maleta_Didactica.docx`;

        document.body
            .appendChild(
                enlace
            );

        enlace.click();

        enlace.remove();

        setTimeout(
            () => {
                URL.revokeObjectURL(
                    url
                );
            },
            1000
        );

    } catch (error) {
        console.error(
            error
        );

        mostrarError(
            "No se pudo generar el documento Word."
        );

    } finally {
        btnWord.disabled =
            false;
    }
}

btnWord.addEventListener(
    "click",
    descargarWord
);
function tituloSeccion(
    numero,
    titulo
) {
    return `
        <div class="titulo-seccion-doc">
            <span>
                ${escapar(numero)}
            </span>
            <div>
                <small>
                    UPDS · MALETA DIDÁCTICA
                </small>
                <h2>
                    ${escapar(titulo)}
                </h2>
            </div>
        </div>
    `;
}

function listaHTML(lista) {
    const elementos =
        arraySeguro(lista)
            .filter(Boolean);

    if (!elementos.length) {
        return "<p>—</p>";
    }

    return `
        <ul class="lista-doc">
            ${elementos
                .map(
                    elemento => `
                        <li>
                            ${escapar(elemento)}
                        </li>
                    `
                )
                .join("")
            }
        </ul>
    `;
}

function listaCompacta(lista) {
    const elementos =
        arraySeguro(lista)
            .filter(Boolean);

    if (!elementos.length) {
        return "—";
    }

    return `
        <ul class="lista-compacta">
            ${elementos
                .map(
                    elemento => `
                        <li>
                            ${escapar(elemento)}
                        </li>
                    `
                )
                .join("")
            }
        </ul>
    `;
}

function nombreTipo(tipo) {
    if (
        tipo ===
        "EXAMEN"
    ) {
        return "Valoración / Examen escrito";
    }

    if (
        tipo ===
        "TFI"
    ) {
        return "Trabajo Final Integrador";
    }

    return "Actividad de aprendizaje";
}

function criterioActividad(
    actividad
) {
    const anterior =
        arraySeguro(
            actividad.criterios
        )[0];

    if (anterior) {
        return anterior;
    }

    if (
        actividad.criterio_codigo ||
        actividad.criterio_texto
    ) {
        return {
            codigo:
                actividad
                    .criterio_codigo ||
                (
                    actividad
                        .criterio_numero
                        ? `C#${actividad.criterio_numero}`
                        : ""
                ),

            criterio:
                actividad
                    .criterio_texto ||
                "",

            descripcion:
                actividad
                    .criterio_texto ||
                ""
        };
    }

    return {};
}

function sumaPuntajes(lista) {
    return arraySeguro(lista)
        .reduce(
            (
                total,
                actividad
            ) =>
                total +
                Math.round(
                    numero(
                        actividad.puntaje
                    )
                ),
            0
        );
}

function renderizarMaleta(
    maleta
) {
    const criterios =
        arraySeguro(
            maleta.criterios_programa
        );

    const lista =
        arraySeguro(
            maleta.actividades
        );

    documentoPDF.innerHTML = `
        <div class="documento-maleta">
            ${renderPortada(
                maleta,
                lista
            )}
            <div class="contenido-documento">
                ${renderFundamentos(
                    maleta
                )}
                ${renderCriterios(
                    criterios
                )}
                ${renderSecuencia(
                    lista
                )}
                ${renderFichas(
                    lista
                )}
                ${renderMatrizEvaluacion(
                    lista
                )}
                ${renderValidacionFinal(
                    maleta,
                    criterios,
                    lista
                )}
            </div>
        </div>
    `;
}

function renderPortada(
    maleta,
    lista
) {
    const totalPuntos =
        sumaPuntajes(
            lista
        );

    const totalExamenes =
        lista.filter(
            actividad =>
                actividad.tipo ===
                "EXAMEN"
        ).length;

    return `
        <section class="doc-portada">
            <div class="doc-portada-superior">
                <div class="doc-marca">
                    <div class="doc-marca-icono">
                        UPDS
                    </div>
                    <div>
                        <strong>
                            UNIVERSIDAD PRIVADA
                            DOMINGO SAVIO
                        </strong>
                        <span>
                            MALETA DIDÁCTICA
                        </span>
                    </div>
                </div>
                <div class="doc-portada-etiqueta">
                    PROYECTO FORMATIVO
                </div>
            </div>

            <div class="doc-portada-linea"></div>

            <div class="doc-portada-centro">
                <span class="doc-portada-kicker">
                    PLANIFICACIÓN ACADÉMICA
                </span>
                <h1>
                    ${escapar(
                        maleta.titulo_proyecto ||
                        "Proyecto Formativo"
                    )}
                </h1>
                <p class="doc-portada-descripcion">
                    Documento académico estructurado
                    bajo enfoque socioformativo para
                    la planificación, desarrollo y
                    evaluación de actividades de
                    aprendizaje.
                </p>
            </div>

            <div class="doc-datos">
                <div class="doc-dato">
                    <span>
                        ASIGNATURA
                    </span>
                    <strong>
                        ${escapar(
                            asignatura.value ||
                            "—"
                        )}
                    </strong>
                </div>

                <div class="doc-dato">
                    <span>
                        DOCENTE
                    </span>
                    <strong>
                        ${escapar(
                            docente.value ||
                            "—"
                        )}
                    </strong>
                </div>

                <div class="doc-dato">
                    <span>
                        CONTEXTO
                    </span>
                    <strong>
                        ${escapar(
                            zona.value ||
                            "—"
                        )}
                    </strong>
                </div>

                <div class="doc-dato">
                    <span>
                        ACTIVIDADES
                    </span>
                    <strong>
                        ${lista.length}
                    </strong>
                </div>

                <div class="doc-dato">
                    <span>
                        VALORACIONES ESCRITAS
                    </span>
                    <strong>
                        ${totalExamenes}
                    </strong>
                </div>

                <div class="doc-dato">
                    <span>
                        PUNTAJE TOTAL
                    </span>
                    <strong>
                        ${totalPuntos} pts
                    </strong>
                </div>
            </div>

            <div class="doc-portada-pie">
                <span>
                    UNIVERSIDAD PRIVADA
                    DOMINGO SAVIO
                </span>
                <span>
                    ROBÓTICA · PLANIFICACIÓN ACADÉMICA
                </span>
            </div>
        </section>
    `;
}

function renderFundamentos(
    maleta
) {
    return `
        <section class="
            seccion-documento
            seccion-fundamentos
        ">
            ${tituloSeccion(
                "01",
                "Fundamentos del proyecto formativo"
            )}

            <div class="fundamentos-grid">
                <article class="
                    bloque-fundamento
                    bloque-fundamento-destacado
                ">
                    <span class="etiqueta-bloque">
                        TÍTULO DEL PROYECTO FORMATIVO
                    </span>

                    <h3>
                        ${escapar(
                            maleta.titulo_proyecto ||
                            "—"
                        )}
                    </h3>
                </article>

                <article class="
                    bloque-fundamento
                    bloque-problema-contexto
                ">
                    <span class="etiqueta-bloque">
                        PROBLEMA DEL CONTEXTO
                    </span>

                    <p>
                        ${escapar(
                            maleta.problema_contexto ||
                            "—"
                        )}
                    </p>
                </article>
            </div>
        </section>
    `;
}

function renderCriterios(
    criterios
) {
    const lista =
        arraySeguro(
            criterios
        );

    return `
        <section class="
            seccion-documento
            seccion-criterios
        ">
            ${tituloSeccion(
                "02",
                "Criterios de verificación"
            )}

            <div class="criterios-lista">
                ${lista
                    .map(
                        (
                            criterio,
                            indice
                        ) => {
                            const numeroCriterio =
                                criterio.numero ||
                                indice + 1;

                            return `
                                <article class="criterio-card">
                                    <div class="criterio-card-codigo">
                                        <span>
                                            CRITERIO
                                        </span>
                                        <strong>
                                            C#${escapar(
                                                numeroCriterio
                                            )}
                                        </strong>
                                    </div>

                                    <div class="criterio-card-contenido">
                                        <p>
                                            ${escapar(
                                                criterio.criterio ||
                                                criterio.descripcion ||
                                                "—"
                                            )}
                                        </p>
                                    </div>

                                    <div class="criterio-card-peso">
                                        <span>
                                            PESO
                                        </span>
                                        <strong>
                                            ${entero(
                                                criterio.peso
                                            )}%
                                        </strong>
                                    </div>
                                </article>
                            `;
                        }
                    )
                    .join("")
                }
            </div>

            <div class="criterios-total">
                <span>
                    PONDERACIÓN TOTAL
                </span>
                <strong>
                    ${entero(
                        lista.reduce(
                            (
                                total,
                                criterio
                            ) =>
                                total +
                                numero(
                                    criterio.peso
                                ),
                            0
                        )
                    )}%
                </strong>
            </div>
        </section>
    `;
}

function renderSecuencia(
    lista
) {
    const actividadesLista =
        arraySeguro(
            lista
        );

    return `
        <section class="
            seccion-documento
            seccion-secuencia
        ">
            ${tituloSeccion(
                "03",
                "Secuencia didáctica"
            )}

            <div class="tabla-contenedor">
                <table class="
                    tabla-academica
                    tabla-secuencia
                ">
                    <thead>
                        <tr>
                            <th class="col-numero">
                                N.º
                            </th>
                            <th>
                                ACTIVIDAD
                            </th>
                            <th>
                                TIPO
                            </th>
                            <th>
                                MODALIDAD
                            </th>
                            <th>
                                CRITERIO
                            </th>
                            <th class="col-puntos">
                                PTS
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        ${actividadesLista
                            .map(
                                actividad => {
                                    const criterio =
                                        criterioActividad(
                                            actividad
                                        );

                                    const codigo =
                                        actividad
                                            .criterio_codigo ||
                                        criterio.codigo ||
                                        (
                                            actividad
                                                .criterio_numero
                                                ? `C#${actividad.criterio_numero}`
                                                : "—"
                                        );

                                    return `
                                        <tr>
                                            <td class="celda-numero">
                                                ${escapar(
                                                    actividad.numero ||
                                                    "—"
                                                )}
                                            </td>

                                            <td class="celda-actividad">
                                                <strong>
                                                    ${escapar(
                                                        actividad.titulo ||
                                                        "—"
                                                    )}
                                                </strong>

                                                ${arraySeguro(
                                                    actividad
                                                        .temas_relacionados
                                                ).length
                                                    ? `
                                                        <small>
                                                            ${escapar(
                                                                actividad
                                                                    .temas_relacionados
                                                                    .join(
                                                                        " · "
                                                                    )
                                                            )}
                                                        </small>
                                                    `
                                                    : ""
                                                }
                                            </td>

                                            <td>
                                                <span class="
                                                    etiqueta-tipo
                                                    etiqueta-${escapar(
                                                        String(
                                                            actividad.tipo ||
                                                            "ACTIVIDAD"
                                                        )
                                                            .toLowerCase()
                                                    )}
                                                ">
                                                    ${escapar(
                                                        nombreTipo(
                                                            actividad.tipo
                                                        )
                                                    )}
                                                </span>
                                            </td>

                                            <td>
                                                ${escapar(
                                                    actividad.modalidad ||
                                                    "—"
                                                )}
                                            </td>

                                            <td class="celda-criterio">
                                                <strong>
                                                    ${escapar(
                                                        codigo
                                                    )}
                                                </strong>
                                            </td>

                                            <td class="celda-puntos">
                                                ${entero(
                                                    actividad.puntaje
                                                )}
                                            </td>
                                        </tr>
                                    `;
                                }
                            )
                            .join("")
                        }
                    </tbody>

                    <tfoot>
                        <tr>
                            <td
                                colspan="5"
                                class="tabla-total-etiqueta"
                            >
                                TOTAL
                            </td>
                            <td class="tabla-total-puntos">
                                ${entero(
                                    sumaPuntajes(
                                        actividadesLista
                                    )
                                )}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </section>
    `;
}

function renderFichas(
    lista
) {
    const actividadesLista =
        arraySeguro(
            lista
        );

    return `
        <section class="
            seccion-documento
            seccion-fichas
        ">
            ${tituloSeccion(
                "04",
                "Fichas guía y rúbricas"
            )}

            <div class="fichas-lista">
                ${actividadesLista
                    .map(
                        (
                            actividad,
                            indice
                        ) =>
                            renderFichaActividad(
                                actividad,
                                indice
                            )
                    )
                    .join("")
                }
            </div>
        </section>
    `;
}

function renderFichaActividad(
    actividad,
    indice
) {
    const criterio =
        criterioActividad(
            actividad
        );

    const codigoCriterio =
        actividad.criterio_codigo ||
        criterio.codigo ||
        (
            actividad
                .criterio_numero
                ? `C#${actividad.criterio_numero}`
                : "—"
        );

    const textoCriterio =
        actividad.criterio_texto ||
        criterio.criterio ||
        criterio.descripcion ||
        "—";

    const material =
        arraySeguro(
            actividad.material_apoyo
        );

    const instrucciones =
        arraySeguro(
            actividad.instrucciones
        );

    return `
        <article
            class="
                ficha-actividad
                ficha-${escapar(
                    String(
                        actividad.tipo ||
                        "ACTIVIDAD"
                    ).toLowerCase()
                )}
            "
            data-actividad="${indice + 1}"
        >
            <header class="ficha-cabecera">
                <div class="ficha-numero">
                    <span>
                        ACTIVIDAD
                    </span>

                    <strong>
                        ${String(
                            actividad.numero ||
                            indice + 1
                        ).padStart(
                            2,
                            "0"
                        )}
                    </strong>
                </div>

                <div class="ficha-titulo">
                    <span>
                        ${escapar(
                            nombreTipo(
                                actividad.tipo
                            )
                        )}
                    </span>

                    <h3>
                        ${escapar(
                            actividad.titulo ||
                            `Actividad ${indice + 1}`
                        )}
                    </h3>
                </div>

                <div class="ficha-puntaje">
                    <span>
                        PUNTAJE
                    </span>

                    <strong>
                        ${entero(
                            actividad.puntaje
                        )}
                    </strong>

                    <small>
                        pts
                    </small>
                </div>
            </header>

            <div class="ficha-identificacion">
                <div>
                    <span>
                        MODALIDAD
                    </span>
                    <strong>
                        ${escapar(
                            actividad.modalidad ||
                            "—"
                        )}
                    </strong>
                </div>

                <div>
                    <span>
                        CRITERIO
                    </span>
                    <strong>
                        ${escapar(
                            codigoCriterio
                        )}
                    </strong>
                </div>

                <div>
                    <span>
                        ENTREGA
                    </span>
                    <strong>
                        ${escapar(
                            actividad.fecha_entrega ||
                            "—"
                        )}
                    </strong>
                </div>
            </div>

            <div class="ficha-cuerpo">
                <section class="
                    ficha-bloque
                    ficha-criterio
                ">
                    <span class="ficha-label">
                        CRITERIO DE VERIFICACIÓN
                    </span>

                    <p>
                        <strong>
                            ${escapar(
                                codigoCriterio
                            )}
                        </strong>

                        ${escapar(
                            textoCriterio
                        )}
                    </p>
                </section>

                <section class="ficha-bloque">
                    <span class="ficha-label">
                        TEMAS RELACIONADOS
                    </span>

                    ${listaHTML(
                        actividad
                            .temas_relacionados
                    )}
                </section>

                <section class="ficha-bloque">
                    <span class="ficha-label">
                        OBJETIVO DE LA ACTIVIDAD
                    </span>

                    <p>
                        ${escapar(
                            actividad.objetivo ||
                            "—"
                        )}
                    </p>
                </section>

                <section class="ficha-bloque">
                    <span class="ficha-label">
                        DESCRIPCIÓN
                    </span>

                    <p>
                        ${escapar(
                            actividad.descripcion ||
                            "—"
                        )}
                    </p>
                </section>

                <section class="
                    ficha-bloque
                    ficha-consigna
                ">
                    <span class="ficha-label">
                        CONSIGNA
                    </span>

                    <p>
                        ${escapar(
                            actividad.consigna ||
                            "—"
                        )}
                    </p>
                </section>

                <section class="ficha-bloque">
                    <span class="ficha-label">
                        INSTRUCCIONES
                    </span>

                    ${listaHTML(
                        instrucciones
                    )}
                </section>

                <section class="
                    ficha-bloque
                    ficha-producto
                ">
                    <span class="ficha-label">
                        PRODUCTO / EVIDENCIA
                    </span>

                    <p>
                        ${escapar(
                            actividad.producto ||
                            "—"
                        )}
                    </p>
                </section>

                <div class="ficha-doble">
                    <section class="
                        ficha-bloque
                        ficha-bloque-compacto
                    ">
                        <span class="ficha-label">
                            EJE TRANSVERSAL
                        </span>

                        <p>
                            ${escapar(
                                actividad.eje_transversal ||
                                "—"
                            )}
                        </p>
                    </section>

                    <section class="
                        ficha-bloque
                        ficha-bloque-compacto
                    ">
                        <span class="ficha-label">
                            ODS VINCULADO
                        </span>

                        <p>
                            ${escapar(
                                actividad.ods_vinculado ||
                                "—"
                            )}
                        </p>
                    </section>
                </div>

                <section class="ficha-bloque">
                    <span class="ficha-label">
                        MATERIAL DE APOYO
                    </span>

                    ${listaHTML(
                        material
                    )}
                </section>

                <section class="ficha-bloque">
                    <span class="ficha-label">
                        FORMATO DE ENTREGA
                    </span>

                    <p>
                        ${escapar(
                            actividad.formato_entrega ||
                            "—"
                        )}
                    </p>
                </section>

                <section class="
                    ficha-bloque
                    ficha-investigacion
                ">
                    <span class="ficha-label">
                        INVESTIGACIÓN / IMRyD
                    </span>

                    <p>
                        ${escapar(
                            actividad.investigacion ||
                            (
                                actividad.es_investigacion
                                    ? "Trabajo de investigación con estructura IMRyD."
                                    : "No aplica."
                            )
                        )}
                    </p>
                </section>

                <section class="
                    ficha-bloque
                    referencia-rubrica
                ">
                    <span class="ficha-label">
                        REFERENCIA DE EVALUACIÓN
                    </span>

                    <p>
                        ${escapar(
                            actividad.referencia_rubrica ||
                            "Rúbrica disponible en Moodle dentro de la tarea correspondiente."
                        )}
                    </p>
                </section>

                ${renderRubricaActividad(
                    actividad
                )}
            </div>
        </article>
    `;
}
function renderRubricaActividad(
    actividad
) {
    const rubrica =
        arraySeguro(
            actividad.rubrica
        );

    if (!rubrica.length) {
        return "";
    }

    const niveles = [
        {
            clave:
                "no_presento",

            etiqueta:
                "No presentó",

            porcentaje:
                0
        },

        {
            clave:
                "preformal",

            etiqueta:
                "Preformal",

            porcentaje:
                20
        },

        {
            clave:
                "receptivo",

            etiqueta:
                "Receptivo",

            porcentaje:
                50
        },

        {
            clave:
                "resolutivo",

            etiqueta:
                "Resolutivo",

            porcentaje:
                70
        },

        {
            clave:
                "autonomo",

            etiqueta:
                "Autónomo",

            porcentaje:
                80
        },

        {
            clave:
                "estrategico",

            etiqueta:
                "Estratégico",

            porcentaje:
                100
        }
    ];

    const puntajeActividad =
        entero(
            actividad.puntaje
        );

    const puntajeIndicador =
        rubrica.length
            ? puntajeActividad /
                rubrica.length
            : 0;

    const calcularPuntosNivel =
        porcentaje => {
            const puntos =
                puntajeIndicador *
                (
                    porcentaje /
                    100
                );

            return Number(
                puntos.toFixed(
                    1
                )
            );
        };

    return `
        <section class="rubrica-actividad">
            <div class="rubrica-encabezado">
                <div>
                    <span>
                        INSTRUMENTO DE EVALUACIÓN
                    </span>

                    <strong>
                        Rúbrica socioformativa
                    </strong>

                    <small>
                        ${rubrica.length}
                        indicadores ·
                        6 niveles de desempeño
                    </small>
                </div>

                <b>
                    ${puntajeActividad} pts
                </b>
            </div>

            <div class="rubrica-tabla-contenedor">
                <table class="rubrica-tabla">
                    <colgroup>
                        <col class="rubrica-col-indicador">

                        ${niveles
                            .map(
                                () =>
                                    `<col class="rubrica-col-nivel">`
                            )
                            .join("")
                        }
                    </colgroup>

                    <thead>
                        <tr>
                            <th class="rubrica-th-indicador">
                                Indicador
                            </th>

                            ${niveles
                                .map(
                                    nivel => `
                                        <th
                                            class="
                                                rubrica-th-nivel
                                                rubrica-th-${nivel.clave}
                                            "
                                        >
                                            ${escapar(
                                                nivel.etiqueta
                                            )}
                                        </th>
                                    `
                                )
                                .join("")
                            }
                        </tr>
                    </thead>

                    <tbody>
                        ${rubrica
                            .map(
                                (
                                    fila,
                                    indice
                                ) => `
                                    <tr class="rubrica-fila">
                                        <th
                                            scope="row"
                                            class="rubrica-indicador-celda"
                                        >
                                            <span>
                                                INDICADOR
                                                ${indice + 1}
                                            </span>

                                            <strong>
                                                ${escapar(
                                                    fila.indicador ||
                                                    "—"
                                                )}
                                            </strong>
                                        </th>

                                        ${niveles
                                            .map(
                                                nivel => {
                                                    const puntos =
                                                        calcularPuntosNivel(
                                                            nivel.porcentaje
                                                        );

                                                    return `
                                                        <td
                                                            class="
                                                                rubrica-desempeno-celda
                                                                rubrica-celda-${nivel.clave}
                                                            "
                                                        >
                                                            <p>
                                                                ${escapar(
                                                                    fila[
                                                                        nivel.clave
                                                                    ] ||
                                                                    "—"
                                                                )}
                                                            </p>

                                                            <div class="rubrica-puntos">
                                                                <strong>
                                                                    ${puntos}
                                                                </strong>

                                                                <span>
                                                                    puntos
                                                                </span>
                                                            </div>
                                                        </td>
                                                    `;
                                                }
                                            )
                                            .join("")
                                        }
                                    </tr>
                                `
                            )
                            .join("")
                        }
                    </tbody>
                </table>
            </div>
        </section>
    `;
}

function renderMatrizEvaluacion(
    lista
) {
    const actividadesLista =
        arraySeguro(
            lista
        );

    return `
        <section
            class="
                seccion-documento
                matriz-evaluacion
            "
        >
            ${tituloSeccion(
                "05",
                "Matriz consolidada de evaluación"
            )}

            <div class="tabla-contenedor">
                <table
                    class="
                        tabla-academica
                        tabla-matriz
                    "
                >
                    <thead>
                        <tr>
                            <th class="col-numero">
                                N.º
                            </th>

                            <th>
                                ACTIVIDAD
                            </th>

                            <th>
                                TIPO
                            </th>

                            <th>
                                CRITERIO
                            </th>

                            <th>
                                EVIDENCIA
                            </th>

                            <th class="col-puntos">
                                PTS
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        ${actividadesLista
                            .map(
                                actividad => {
                                    const criterio =
                                        criterioActividad(
                                            actividad
                                        );

                                    const codigo =
                                        actividad
                                            .criterio_codigo ||
                                        criterio.codigo ||
                                        (
                                            actividad
                                                .criterio_numero
                                                ? `C#${actividad.criterio_numero}`
                                                : "—"
                                        );

                                    return `
                                        <tr class="fila-matriz">
                                            <td class="celda-numero">
                                                ${escapar(
                                                    actividad.numero ||
                                                    "—"
                                                )}
                                            </td>

                                            <td class="celda-actividad">
                                                <strong>
                                                    ${escapar(
                                                        actividad.titulo ||
                                                        "—"
                                                    )}
                                                </strong>
                                            </td>

                                            <td>
                                                ${escapar(
                                                    nombreTipo(
                                                        actividad.tipo
                                                    )
                                                )}
                                            </td>

                                            <td class="celda-criterio">
                                                <strong>
                                                    ${escapar(
                                                        codigo
                                                    )}
                                                </strong>
                                            </td>

                                            <td>
                                                ${escapar(
                                                    actividad.producto ||
                                                    "—"
                                                )}
                                            </td>

                                            <td class="celda-puntos">
                                                ${entero(
                                                    actividad.puntaje
                                                )}
                                            </td>
                                        </tr>
                                    `;
                                }
                            )
                            .join("")
                        }
                    </tbody>

                    <tfoot>
                        <tr>
                            <td
                                colspan="5"
                                class="tabla-total-etiqueta"
                            >
                                TOTAL
                            </td>

                            <td class="tabla-total-puntos">
                                ${entero(
                                    sumaPuntajes(
                                        actividadesLista
                                    )
                                )}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </section>
    `;
}

function renderValidacionFinal(
    maleta,
    criterios,
    lista
) {
    const validacion =
        maleta.validacion ||
        {};

    const totalActividades =
        lista.length;

    const totalExamenes =
        lista.filter(
            actividad =>
                actividad.tipo ===
                "EXAMEN"
        ).length;

    const totalTFI =
        lista.filter(
            actividad =>
                actividad.tipo ===
                "TFI"
        ).length;

    const totalPuntos =
        sumaPuntajes(
            lista
        );

    const criteriosValidacion =
        arraySeguro(
            validacion.criterios
        );

    return `
        <section
            class="
                seccion-documento
                validacion-final
            "
        >
            ${tituloSeccion(
                "06",
                "Validación técnica"
            )}

            <div class="validacion-resumen">
                <article class="validacion-card">
                    <span>
                        ACTIVIDADES
                    </span>

                    <strong>
                        ${totalActividades}
                    </strong>

                    <small>
                        Total generado
                    </small>
                </article>

                <article class="validacion-card">
                    <span>
                        EXÁMENES
                    </span>

                    <strong>
                        ${totalExamenes}
                    </strong>

                    <small>
                        Valoraciones escritas
                    </small>
                </article>

                <article class="validacion-card">
                    <span>
                        TFI
                    </span>

                    <strong>
                        ${totalTFI}
                    </strong>

                    <small>
                        Trabajo Final Integrador
                    </small>
                </article>

                <article class="validacion-card">
                    <span>
                        PUNTAJE
                    </span>

                    <strong>
                        ${totalPuntos}
                    </strong>

                    <small>
                        Puntos acumulados
                    </small>
                </article>
            </div>

            <div class="validacion-criterios">
                <div class="validacion-subtitulo">
                    <div>
                        <span>
                            CONTROL MATEMÁTICO
                        </span>

                        <strong>
                            Distribución por criterio
                        </strong>
                    </div>

                    <b>
                        100 pts
                    </b>
                </div>

                <div class="validacion-criterios-lista">
                    ${arraySeguro(
                        criterios
                    )
                        .map(
                            (
                                criterio,
                                indice
                            ) => {
                                const numeroCriterio =
                                    criterio.numero ||
                                    indice + 1;

                                const codigo =
                                    `C#${numeroCriterio}`;

                                const sumaCalculada =
                                    lista
                                        .filter(
                                            actividad =>
                                                Number(
                                                    actividad
                                                        .criterio_numero
                                                ) ===
                                                Number(
                                                    numeroCriterio
                                                )
                                        )
                                        .reduce(
                                            (
                                                total,
                                                actividad
                                            ) =>
                                                total +
                                                numero(
                                                    actividad
                                                        .puntaje
                                                ),
                                            0
                                        );

                                const validacionServidor =
                                    criteriosValidacion
                                        .find(
                                            item =>
                                                item.codigo ===
                                                codigo
                                        );

                                const suma =
                                    validacionServidor
                                        ? numero(
                                            validacionServidor
                                                .suma_actividades
                                        )
                                        : sumaCalculada;

                                const peso =
                                    numero(
                                        criterio.peso
                                    );

                                const valido =
                                    suma ===
                                    peso;

                                return `
                                    <article
                                        class="
                                            validacion-criterio
                                            ${
                                                valido
                                                    ? "validacion-correcta"
                                                    : "validacion-error"
                                            }
                                        "
                                    >
                                        <div class="validacion-criterio-codigo">
                                            <span>
                                                CRITERIO
                                            </span>

                                            <strong>
                                                ${escapar(
                                                    codigo
                                                )}
                                            </strong>
                                        </div>

                                        <div class="validacion-criterio-texto">
                                            <strong>
                                                ${entero(
                                                    peso
                                                )} puntos esperados
                                            </strong>

                                            <small>
                                                ${entero(
                                                    suma
                                                )} puntos distribuidos
                                            </small>
                                        </div>

                                        <div class="validacion-estado">
                                            <strong>
                                                ${
                                                    valido
                                                        ? "✓"
                                                        : "!"
                                                }
                                            </strong>

                                            <span>
                                                ${
                                                    valido
                                                        ? "CORRECTO"
                                                        : "REVISAR"
                                                }
                                            </span>
                                        </div>
                                    </article>
                                `;
                            }
                        )
                        .join("")
                    }
                </div>
            </div>

            <div class="
                validacion-global
                ${
                    (
                        totalPuntos ===
                            100 &&
                        totalTFI ===
                            1
                    )
                        ? "validacion-global-ok"
                        : "validacion-global-error"
                }
            ">
                <div>
                    <span>
                        ESTADO DE LA PLANIFICACIÓN
                    </span>

                    <strong>
                        ${
                            (
                                totalPuntos ===
                                    100 &&
                                totalTFI ===
                                    1
                            )
                                ? "VALIDACIÓN COMPLETADA"
                                : "REQUIERE REVISIÓN"
                        }
                    </strong>
                </div>

                <p>
                    ${
                        (
                            totalPuntos ===
                                100 &&
                            totalTFI ===
                                1
                        )
                            ? "La planificación cumple con la distribución total de 100 puntos y contiene un único Trabajo Final Integrador."
                            : "Se detectaron diferencias en la distribución de puntajes o en la estructura del Trabajo Final Integrador."
                    }
                </p>
            </div>
        </section>
    `;
}