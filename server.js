import express from "express";
import multer from "multer";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import { PDFParse } from "pdf-parse";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const __filename =
    fileURLToPath(import.meta.url);

const __dirname =
    path.dirname(__filename);

if (!process.env.GROQ_API_KEY) {
    console.error(
        "ERROR: falta GROQ_API_KEY en .env"
    );

    process.exit(1);
}

const groq =
    new Groq({
        apiKey:
            process.env.GROQ_API_KEY,

        timeout:
            120000,

        maxRetries:
            0
    });

app.use(
    express.json({
        limit: "5mb"
    })
);

app.use(
    express.urlencoded({
        extended: true
    })
);

app.use(
    express.static(__dirname)
);

const upload =
    multer({
        storage:
            multer.memoryStorage(),

        limits: {
            fileSize:
                15 *
                1024 *
                1024
        },

        fileFilter:
            (
                _req,
                file,
                cb
            ) => {

                if (
                    file.mimetype ===
                    "application/pdf"
                ) {
                    return cb(
                        null,
                        true
                    );
                }

                cb(
                    new Error(
                        "Solo se permiten archivos PDF."
                    )
                );
            }
    });


/* =========================================================
   UTILIDADES
========================================================= */

function esperar(ms) {

    return new Promise(
        resolve =>
            setTimeout(
                resolve,
                ms
            )
    );
}


function texto(valor) {

    return String(
        valor ?? ""
    ).trim();
}


function array(valor) {

    return Array.isArray(
        valor
    )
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


function palabras(valor) {

    return texto(valor)
        .split(/\s+/)
        .filter(Boolean);
}


function sinAcentos(valor) {

    return texto(valor)
        .normalize("NFD")
        .replace(
            /[\u0300-\u036f]/g,
            ""
        );
}


function normalizarComparacion(valor) {

    return sinAcentos(valor)
        .toLowerCase()
        .replace(
            /[“”"'`´]/g,
            ""
        )
        .replace(
            /[^a-z0-9%#\s]/g,
            " "
        )
        .replace(
            /\s+/g,
            " "
        )
        .trim();
}


function normalizarLiteral(valor) {

    return sinAcentos(valor)
        .toLowerCase()
        .replace(
            /\s+/g,
            " "
        )
        .replace(
            /\s+([,.;:])/g,
            "$1"
        )
        .trim();
}


function similitudTexto(
    a,
    b
) {

    const A =
        new Set(
            normalizarComparacion(a)
                .split(" ")
                .filter(
                    p =>
                        p.length > 3
                )
        );

    const B =
        new Set(
            normalizarComparacion(b)
                .split(" ")
                .filter(
                    p =>
                        p.length > 3
                )
        );

    if (
        !A.size ||
        !B.size
    ) {
        return 0;
    }

    const comunes =
        [...A]
            .filter(
                p =>
                    B.has(p)
            )
            .length;

    const union =
        new Set([
            ...A,
            ...B
        ]).size;

    return union
        ? comunes / union
        : 0;
}


/* =========================================================
   PDF
========================================================= */

async function leerPDF(buffer) {

    const parser =
        new PDFParse({
            data:
                buffer
        });

    try {

        const resultado =
            await parser
                .getText();

        return String(
            resultado.text || ""
        )
            .replace(
                /\0/g,
                ""
            )
            .replace(
                /\r/g,
                ""
            )
            .replace(
                /[ \t]+/g,
                " "
            )
            .replace(
                /\n{4,}/g,
                "\n\n"
            )
            .trim();

    } finally {

        await parser.destroy();
    }
}


function reducirTexto(
    contenido,
    maximo = 1800
) {

    const limpio =
        texto(contenido);

    if (
        limpio.length <=
        maximo
    ) {
        return limpio;
    }

    const mitad =
        Math.floor(
            maximo / 2
        );

    return (
        limpio.slice(
            0,
            mitad
        ) +

        "\n[...]\n" +

        limpio.slice(
            -mitad
        )
    );
}


function priorizarPrograma(
    contenido,
    maximo = 6500
) {

    const limpio =
        texto(contenido);

    if (!limpio) {
        return "";
    }

    if (
        limpio.length <=
        maximo
    ) {
        return limpio;
    }

    const lineas =
        limpio
            .split("\n")
            .map(
                linea =>
                    linea.trim()
            )
            .filter(Boolean);

    const claves = [

        "criterio",
        "peso",
        "ponderación",
        "ponderacion",
        "porcentaje",
        "%",

        "competencia",
        "microcompetencia",

        "evaluación",
        "evaluacion",

        "contenido",
        "unidad",

        "resultado",
        "aprendizaje",

        "evidencia",

        "actividad",
        "examen",

        "trabajo final",
        "tfi"
    ];

    const indices =
        new Set();

    lineas.forEach(
        (
            linea,
            i
        ) => {

            const min =
                linea
                    .toLowerCase();

            if (
                !claves.some(
                    clave =>
                        min.includes(
                            clave
                        )
                )
            ) {
                return;
            }

            for (
                let j =
                    Math.max(
                        0,
                        i - 3
                    );

                j <=
                Math.min(
                    lineas.length - 1,
                    i + 6
                );

                j++
            ) {
                indices.add(j);
            }
        }
    );

    const partes = [

        ...lineas.slice(
            0,
            25
        ),

        ...[...indices]
            .sort(
                (
                    a,
                    b
                ) =>
                    a - b
            )
            .map(
                i =>
                    lineas[i]
            ),

        ...lineas.slice(
            -15
        )
    ];

    const usados =
        new Set();

    const salida = [];

    for (
        const linea
        of partes
    ) {

        if (
            usados.has(
                linea
            )
        ) {
            continue;
        }

        usados.add(linea);

        salida.push(
            linea
        );
    }

    return salida
        .join("\n")
        .slice(
            0,
            maximo
        );
}


function zonaCriterios(
    contenido,
    maximo = 9000
) {

    const limpio =
        texto(contenido);

    if (!limpio) {
        return "";
    }

    const lineas =
        limpio
            .split("\n")
            .map(
                linea =>
                    linea.trim()
            )
            .filter(Boolean);

    const indices = [];

    lineas.forEach(
        (
            linea,
            i
        ) => {

            const n =
                normalizarComparacion(
                    linea
                );

            if (
                n.includes(
                    "criterio"
                ) ||

                /(?:^|\s)(100|[1-9]?\d)\s*%/
                    .test(
                        linea
                    )
            ) {
                indices.push(i);
            }
        }
    );

    if (
        !indices.length
    ) {

        return priorizarPrograma(
            limpio,
            maximo
        );
    }

    const seleccion =
        new Set();

    for (
        const i
        of indices
    ) {

        for (
            let j =
                Math.max(
                    0,
                    i - 5
                );

            j <=
            Math.min(
                lineas.length - 1,
                i + 12
            );

            j++
        ) {
            seleccion.add(j);
        }
    }

    return [...seleccion]
        .sort(
            (
                a,
                b
            ) =>
                a - b
        )
        .map(
            i =>
                lineas[i]
        )
        .join("\n")
        .slice(
            0,
            maximo
        );
}


/* =========================================================
   CRITERIOS REALES DEL PROGRAMA
========================================================= */

function obtenerPorcentaje(
    linea
) {

    const coincidencia =
        texto(linea)
            .match(
                /(?:^|\s|\()((?:100)|(?:[1-9]?\d))(?:[.,]0+)?\s*%/
            );

    if (
        !coincidencia
    ) {
        return null;
    }

    const peso =
        Number(
            coincidencia[1]
        );

    if (
        !Number.isInteger(
            peso
        ) ||
        peso <= 0 ||
        peso > 100
    ) {
        return null;
    }

    return {
        peso,
        coincidencia:
            coincidencia[0]
    };
}


function limpiarDescripcionCriterio(
    valor
) {

    return texto(valor)
        .replace(
            /^\s*(?:c\s*#?\s*\d+|criterio\s*\d+|criterio)\s*[:.)\-–—]?\s*/i,
            ""
        )
        .replace(
            /^\s*[-–—:;|]+\s*/,
            ""
        )
        .replace(
            /\s+/g,
            " "
        )
        .trim();
}


function validarCriteriosExtraidos(
    criterios
) {

    if (
        !Array.isArray(
            criterios
        ) ||

        criterios.length < 2 ||

        criterios.length > 10
    ) {
        return [];
    }

    const limpios =
        criterios
            .map(
                (
                    criterio,
                    i
                ) => ({

                    numero:
                        i + 1,

                    criterio:
                        limpiarDescripcionCriterio(
                            criterio
                                .criterio ??
                            criterio
                                .descripcion
                        ),

                    peso:
                        Math.round(
                            numero(
                                criterio
                                    .peso
                            )
                        ),

                    fuente:
                        "PROGRAMA"
                })
            )
            .filter(
                criterio =>

                    criterio.peso > 0 &&

                    palabras(
                        criterio
                            .criterio
                    ).length >= 5
            );

    if (
        limpios.length !==
        criterios.length
    ) {
        return [];
    }

    const suma =
        limpios.reduce(
            (
                total,
                criterio
            ) =>
                total +
                criterio.peso,
            0
        );

    if (
        suma !== 100
    ) {
        return [];
    }

    return limpios;
}


/* =========================================================
   EXTRACCIÓN LOCAL DE CRITERIOS
========================================================= */

function extraerCriteriosDeterminista(
    contenido
) {

    const lineas =
        texto(contenido)
            .split("\n")
            .map(
                linea =>
                    linea
                        .replace(
                            /\s+/g,
                            " "
                        )
                        .trim()
            )
            .filter(Boolean);

    const candidatos = [];

    let actual =
        null;

    for (
        const linea
        of lineas
    ) {

        const porcentaje =
            obtenerPorcentaje(
                linea
            );

        if (porcentaje) {

            if (
                actual &&
                palabras(
                    actual.criterio
                ).length >= 5
            ) {

                candidatos.push(
                    actual
                );
            }

            const restante =
                limpiarDescripcionCriterio(
                    linea.replace(
                        porcentaje
                            .coincidencia,
                        " "
                    )
                );

            actual = {
                peso:
                    porcentaje.peso,

                criterio:
                    restante
            };

            continue;
        }

        if (actual) {

            if (
                /^(competencia|microcompetencia|contenidos?|unidades?|bibliograf[ií]a|metodolog[ií]a|actividades?|plan de avance)\b/i
                    .test(
                        linea
                    )
            ) {

                if (
                    palabras(
                        actual.criterio
                    ).length >= 5
                ) {

                    candidatos.push(
                        actual
                    );
                }

                actual =
                    null;

                break;
            }

            actual.criterio =
                limpiarDescripcionCriterio(
                    `${actual.criterio} ${linea}`
                );
        }
    }

    if (
        actual &&
        palabras(
            actual.criterio
        ).length >= 5
    ) {

        candidatos.push(
            actual
        );
    }

    const validos =
        validarCriteriosExtraidos(
            candidatos
        );

    if (
        validos.length
    ) {
        return validos;
    }


    /*
        CASO ESPECIAL:

        PDF extraído así:

        30%
        40%
        30%

        Analiza...
        Diseña...
        Presenta...
    */

    const pesos = [];

    for (
        const linea
        of lineas
    ) {

        const porcentaje =
            obtenerPorcentaje(
                linea
            );

        if (
            porcentaje &&

            palabras(
                linea.replace(
                    porcentaje
                        .coincidencia,
                    ""
                )
            ).length <= 2
        ) {

            pesos.push(
                porcentaje.peso
            );
        }

        if (
            pesos.length >= 2 &&

            pesos.reduce(
                (
                    a,
                    b
                ) =>
                    a + b,
                0
            ) === 100
        ) {

            break;
        }
    }

    if (
        pesos.length < 2 ||

        pesos.reduce(
            (
                a,
                b
            ) =>
                a + b,
            0
        ) !== 100
    ) {

        return [];
    }

    const descripciones =
    lineas.filter(
        linea =>

            !obtenerPorcentaje(
                linea
            ) &&

            palabras(
                linea
            ).length >= 8 &&

            !/^(criterios?|peso|descripci[oó]n)$/i
                .test(
                    linea
                )
    );


for (
    let i = 0;

    i <=
    descripciones.length -
    pesos.length;

    i++
) {

    const tramo =
        descripciones.slice(
            i,
            i +
            pesos.length
        );

    const verbos =
        tramo.filter(
            descripcion =>

                /^(analiza|aplica|diseña|disena|estima|verifica|presenta|interpreta|eval[uú]a|resuelve|formula|determina|identifica|comunica|integra)\b/i
                    .test(
                        descripcion
                    )
        )
        .length;

    if (
        verbos <
        Math.ceil(
            pesos.length / 2
        )
    ) {
        continue;
    }

    const validado =
        validarCriteriosExtraidos(

            tramo.map(
                (
                    criterio,
                    j
                ) => ({

                    criterio,

                    peso:
                        pesos[j]
                })
            )
        );

    if (
        validado.length
    ) {

        return validado;
    }
}

return [];
}


/* =========================================================
   EXTRACTOR IA EXCLUSIVO DE CRITERIOS
========================================================= */

const esquemaExtraccionCriterios = {

    type:
        "object",

    properties: {

        encontrados: {
            type:
                "boolean"
        },

        criterios: {

            type:
                "array",

            items: {

                type:
                    "object",

                properties: {

                    peso: {
                        type:
                            "integer"
                    },

                    criterio: {
                        type:
                            "string"
                    }
                },

                required: [
                    "peso",
                    "criterio"
                ],

                additionalProperties:
                    false
            }
        }
    },

    required: [
        "encontrados",
        "criterios"
    ],

    additionalProperties:
        false
};


function criterioRespaldadoPorFuente(
    criterio,
    fuente
) {

    const fuenteNormalizada =
        normalizarLiteral(
            fuente
        );

    const criterioNormalizado =
        normalizarLiteral(
            criterio
        );

    if (
        !criterioNormalizado ||
        !fuenteNormalizada
    ) {
        return false;
    }

    if (
        fuenteNormalizada.includes(
            criterioNormalizado
        )
    ) {
        return true;
    }

    const palabrasCriterio =
        normalizarComparacion(
            criterio
        )
            .split(" ")
            .filter(
                palabra =>
                    palabra.length > 3
            );

    if (
        palabrasCriterio.length < 5
    ) {
        return false;
    }

    const palabrasFuente =
        new Set(
            normalizarComparacion(
                fuente
            )
                .split(" ")
        );

    const presentes =
        palabrasCriterio
            .filter(
                palabra =>
                    palabrasFuente
                        .has(
                            palabra
                        )
            )
            .length;

    return (
        presentes /
        palabrasCriterio.length
    ) >= 0.92;
}


function pesoRespaldadoPorFuente(
    peso,
    fuente
) {

    const expresion =
        new RegExp(
            `(?:^|\\s|\\()${peso}(?:[.,]0+)?\\s*%`
        );

    return expresion.test(
        fuente
    );
}


async function extraerCriteriosConIA(
    fuente
) {

    const zona =
        zonaCriterios(
            fuente,
            9000
        );

    if (!zona) {
        return [];
    }

    const prompt = `

Extrae únicamente los criterios de verificación que estén explícitamente escritos en el texto fuente.

REGLAS ABSOLUTAS:

- Copia la descripción con las MISMAS PALABRAS del texto fuente.
- NO resumas.
- NO reformules.
- NO mejores la redacción.
- Copia el porcentaje exacto asociado a cada criterio.
- No inventes criterios.
- No inventes porcentajes.

Solo devuelve encontrados=true si:

1. existen al menos 2 criterios;
2. cada criterio tiene porcentaje explícito;
3. todos los porcentajes suman exactamente 100.

Si existe cualquier duda:

encontrados=false
criterios=[]


TEXTO FUENTE:

${zona}
`;

    try {

        const completion =
            await groq
                .chat
                .completions
                .create({

                    model:
                        "openai/gpt-oss-20b",

                    messages: [

                        {
                            role:
                                "system",

                            content:
                                "Eres un extractor literal de tablas académicas. No interpretas, no resumes y no reescribes."
                        },

                        {
                            role:
                                "user",

                            content:
                                prompt
                        }
                    ],

                    temperature:
                        0,

                    reasoning_effort:
                        "low",

                    max_completion_tokens:
                        1200,

                    response_format: {

                        type:
                            "json_schema",

                        json_schema: {

                            name:
                                "extraccion_criterios",

                            strict:
                                true,

                            schema:
                                esquemaExtraccionCriterios
                        }
                    }
                });

        const contenido =
            completion
                ?.choices?.[0]
                ?.message
                ?.content;

        if (!contenido) {
            return [];
        }

        const datos =
            JSON.parse(
                contenido
            );

        if (
            !datos.encontrados
        ) {
            return [];
        }

        const validos =
            validarCriteriosExtraidos(
                datos.criterios
            );

        if (
            !validos.length
        ) {
            return [];
        }

        const todosRespaldados =
            validos.every(
                criterio =>

                    pesoRespaldadoPorFuente(
                        criterio.peso,
                        zona
                    ) &&

                    criterioRespaldadoPorFuente(
                        criterio.criterio,
                        zona
                    )
            );

        return todosRespaldados
            ? validos
            : [];

    } catch (error) {

        console.warn(
            "No se pudo usar el extractor IA de criterios:",
            error?.message ||
            error
        );

        return [];
    }
}


async function obtenerCriteriosOficiales(
    programaManual,
    pdfCompleto
) {

    const fuente = [

        texto(
            programaManual
        ),

        texto(
            pdfCompleto
        )

    ]
        .filter(Boolean)
        .join("\n\n");

    if (!fuente) {
        return [];
    }

    /*
        PRIMERO:
        extracción local.
    */

    const deterministas =
        extraerCriteriosDeterminista(

            zonaCriterios(
                fuente,
                12000
            )
        );

    if (
        deterministas.length
    ) {
        return deterministas;
    }

    /*
        SEGUNDO:
        extractor IA literal.

        Después verificamos que lo que
        devolvió realmente exista en el PDF.
    */

    return await extraerCriteriosConIA(
        fuente
    );
}


/* =========================================================
   ESQUEMA PRINCIPAL DE LA MALETA
========================================================= */

const esquemaMaleta = {

    type:
        "object",

    properties: {

        titulo_proyecto: {
            type:
                "string"
        },

        problema_contexto: {
            type:
                "string"
        },

        proposito_general: {
            type:
                "string"
        },

        analisis_programa: {

            type:
                "object",

            properties: {

                competencia: {
                    type:
                        "string"
                },

                microcompetencias: {

                    type:
                        "array",

                    items: {
                        type:
                            "string"
                    }
                },

                contenidos_detectados: {

                    type:
                        "array",

                    items: {
                        type:
                            "string"
                    }
                },

                sistema_evaluacion: {
                    type:
                        "string"
                }
            },

            required: [

                "competencia",

                "microcompetencias",

                "contenidos_detectados",

                "sistema_evaluacion"
            ],

            additionalProperties:
                false
        },

        criterios_programa: {

            type:
                "array",

            items: {

                type:
                    "object",

                properties: {

                    numero: {
                        type:
                            "integer"
                    },

                    criterio: {
                        type:
                            "string"
                    },

                    peso: {
                        type:
                            "number"
                    }
                },

                required: [
                    "numero",
                    "criterio",
                    "peso"
                ],

                additionalProperties:
                    false
            }
        },

        temas_avance: {

            type:
                "array",

            items: {

                type:
                    "object",

                properties: {

                    numero: {
                        type:
                            "integer"
                    },

                    tema: {
                        type:
                            "string"
                    },

                    horas: {
                        type:
                            "number"
                    },

                    subtemas: {

                        type:
                            "array",

                        items: {
                            type:
                                "string"
                        }
                    },

                    resultado_aprendizaje: {
                        type:
                            "string"
                    }
                },

                required: [

                    "numero",

                    "tema",

                    "horas",

                    "subtemas",

                    "resultado_aprendizaje"
                ],

                additionalProperties:
                    false
            }
        },

        actividades: {

            type:
                "array",

            items: {

                type:
                    "object",

                properties: {

                    numero: {
                        type:
                            "integer"
                    },

                    tipo: {

                        type:
                            "string",

                        enum: [

                            "ACTIVIDAD",

                            "EXAMEN",

                            "TFI"
                        ]
                    },

                    titulo: {
                        type:
                            "string"
                    },

                    modalidad: {
                        type:
                            "string"
                    },

                    temas_relacionados: {

                        type:
                            "array",

                        items: {
                            type:
                                "string"
                        }
                    },

                    objetivo: {
                        type:
                            "string"
                    },

                    descripcion: {
                        type:
                            "string"
                    },

                    consigna: {
                        type:
                            "string"
                    },

                    instrucciones: {

                        type:
                            "array",

                        items: {
                            type:
                                "string"
                        }
                    },

                    producto: {
                        type:
                            "string"
                    },

                    eje_transversal: {
                        type:
                            "string"
                    },

                    ods_vinculado: {
                        type:
                            "string"
                    },

                    formato_entrega: {
                        type:
                            "string"
                    },

                    es_investigacion: {
                        type:
                            "boolean"
                    },

                    preguntas_examen: {

                        type:
                            "array",

                        items: {
                            type:
                                "string"
                        }
                    },

                    indicadores_rubrica: {

                        type:
                            "array",

                        items: {
                            type:
                                "string"
                        }
                    }
                },

                required: [

                    "numero",

                    "tipo",

                    "titulo",

                    "modalidad",

                    "temas_relacionados",

                    "objetivo",

                    "descripcion",

                    "consigna",

                    "instrucciones",

                    "producto",

                    "eje_transversal",

                    "ods_vinculado",

                    "formato_entrega",

                    "es_investigacion",

                    "preguntas_examen",

                    "indicadores_rubrica"
                ],

                additionalProperties:
                    false
            }
        }
    },

    required: [

        "titulo_proyecto",

        "problema_contexto",

        "proposito_general",

        "analisis_programa",

        "criterios_programa",

        "temas_avance",

        "actividades"
    ],

    additionalProperties:
        false
};


/* =========================================================
   REPARTO ENTERO
========================================================= */

function repartirEnteros(
    total,
    pesos
) {

    if (
        !pesos.length
    ) {
        return [];
    }

    const base =
        pesos.map(
            valor =>
                Math.max(
                    0,
                    numero(valor)
                )
        );

    const suma =
        base.reduce(
            (
                a,
                b
            ) =>
                a + b,
            0
        );

    const usados =
        suma > 0
            ? base
            : base.map(
                () => 1
            );

    const sumaUsados =
        usados.reduce(
            (
                a,
                b
            ) =>
                a + b,
            0
        );

    const exactos =
        usados.map(
            valor =>
                valor *
                total /
                sumaUsados
        );

    const enteros =
        exactos.map(
            Math.floor
        );

    let faltan =
        total -
        enteros.reduce(
            (
                a,
                b
            ) =>
                a + b,
            0
        );

    const restos =
        exactos
            .map(
                (
                    valor,
                    i
                ) => ({

                    i,

                    r:
                        valor -
                        Math.floor(
                            valor
                        )
                })
            )
            .sort(
                (
                    a,
                    b
                ) =>
                    b.r -
                    a.r ||

                    a.i -
                    b.i
            );

    for (
        let k = 0;
        k < faltan;
        k++
    ) {

        enteros[
            restos[
                k %
                restos.length
            ].i
        ]++;
    }

    return enteros;
}


/* =========================================================
   CRITERIOS DE RESPALDO
========================================================= */

/*
    IMPORTANTE:

    ESTOS SON LOS TRES CRITERIOS EXACTOS
    SOLICITADOS.

    NO SE RESUMEN.
    NO SE REFORMULAN.
    NO SE MODIFICAN.
*/

function criteriosGenerados() {

    return [

        {
            numero:
                1,

            criterio:
                "Analiza el principio de conservación de la energía, la cantidad de movimiento y los sistemas en equilibrio estático y dinámico, identificando discrepancias entre resultados experimentales y modelos teóricos.",

            peso:
                30,

            fuente:
                "GENERADO"
        },

        {
            numero:
                2,

            criterio:
                "Diseña experimentos y protocolos de verificación, asegurando la correcta aplicación de ecuaciones y procedimientos, la selección pertinente de variables y la precisión en la medición y control de los datos en relación con los modelos teóricos.",

            peso:
                40,

            fuente:
                "GENERADO"
        },

        {
            numero:
                3,

            criterio:
                "Presenta resultados de análisis y experimentos de sistemas mecánicos, garantizando claridad en la comunicación, coherencia con los modelos teóricos y fundamentación técnica de propuestas de mejora orientadas a la reducción de fallas, optimización de la eficiencia y fortalecimiento de la seguridad operativa.",

            peso:
                30,

            fuente:
                "GENERADO"
        }
    ];
}
function normalizarCriteriosIA(
    criteriosIA
) {

    let criterios =
        array(
            criteriosIA
        )
            .filter(
                criterio =>
                    texto(
                        criterio.criterio
                    )
            )
            .slice(
                0,
                8
            )
            .map(
                (
                    criterio,
                    i
                ) => ({

                    numero:
                        i + 1,

                    criterio:
                        texto(
                            criterio.criterio
                        ),

                    peso:
                        Math.max(
                            0,
                            numero(
                                criterio.peso
                            )
                        ),

                    fuente:
                        "GENERADO"
                })
            );

    if (
        !criterios.length
    ) {

        return criteriosGenerados();
    }

    const pesos =
        repartirEnteros(

            100,

            criterios.map(
                criterio =>
                    criterio.peso > 0
                        ? criterio.peso
                        : 1
            )
        );

    return criterios.map(
        (
            criterio,
            i
        ) => ({

            ...criterio,

            numero:
                i + 1,

            peso:
                pesos[i],

            fuente:
                "GENERADO"
        })
    );
}


/* =========================================================
   CRITERIOS FINALES
========================================================= */

/*
    Se mantienen los parámetros originales
    para no afectar el resto del servidor.

    Pero el resultado final siempre utiliza
    los tres criterios indicados.
*/

function establecerCriterios(
    maleta,
    criteriosOficiales
) {

    maleta
        .criterios_programa =
        criteriosGenerados();
}


/* =========================================================
   TÍTULO / PROBLEMA / COMPETENCIA
========================================================= */

function tituloValido(
    titulo
) {

    const cantidad =
        palabras(
            titulo
        ).length;

    return (
        cantidad >= 10 &&
        cantidad <= 20
    );
}


function ajustarTitulo(
    maleta,
    contexto
) {

    if (
        tituloValido(
            maleta
                .titulo_proyecto
        )
    ) {
        return;
    }

    const asignatura =
        texto(
            contexto.asignatura
        ) ||
        "la asignatura";

    const zona =
        texto(
            contexto.zona
        ) ||
        "el contexto profesional local";

    let titulo =
        `Diseñar una solución aplicada de ${asignatura} para mejorar procesos y decisiones en ${zona}`;

    if (
        palabras(
            titulo
        ).length > 20
    ) {

        titulo =
            palabras(
                titulo
            )
                .slice(
                    0,
                    20
                )
                .join(" ");
    }

    maleta
        .titulo_proyecto =
        titulo;
}


function ajustarProblema(
    maleta,
    contexto
) {

    const zona =
        texto(
            contexto.zona
        ) ||
        "el contexto profesional local";

    const enfoque =
        texto(
            contexto.enfoque
        ) ||
        "la aplicación pertinente de los conocimientos";

    const respaldo =
        `En ${zona}, los actores vinculados al sector requieren fortalecer ${enfoque}. ` +

        "La situación limita la aplicación técnica de conocimientos, dificulta decisiones fundamentadas y puede afectar la calidad, productividad o efectividad de los procesos. " +

        "Por ello, se requiere una intervención formativa contextualizada que articule fundamentos, procedimientos, evidencias y evaluación para generar soluciones verificables y pertinentes.";

    let problema =
        texto(
            maleta
                .problema_contexto
        );

    if (
        palabras(
            problema
        ).length < 50
    ) {

        problema =
            `${problema} ${respaldo}`
                .trim();
    }

    let lista =
        palabras(
            problema
        );

    if (
        lista.length > 80
    ) {

        lista =
            lista.slice(
                0,
                80
            );
    }

    maleta
        .problema_contexto =
        lista.join(" ");
}


function diferenciarPropositoCompetencia(
    maleta,
    contexto
) {

    let competencia =
        texto(
            maleta
                .analisis_programa
                ?.competencia
        );

    if (
        !competencia
    ) {

        competencia =
            `Resuelve situaciones propias de ${contexto.asignatura || "la asignatura"} aplicando conocimientos, procedimientos y criterios técnicos con autonomía, precisión y responsabilidad.`;

        maleta
            .analisis_programa
            .competencia =
            competencia;
    }

    let proposito =
        texto(
            maleta
                .proposito_general
        );

    if (
        !proposito ||

        similitudTexto(
            proposito,
            competencia
        ) >= 0.48
    ) {

        proposito =
            `Desarrollar un proyecto formativo que articule los aprendizajes de ${contexto.asignatura || "la asignatura"} con necesidades reales de ${contexto.zona || "su contexto profesional"}, generando evidencias útiles para comprender el problema, fundamentar decisiones y plantear soluciones pertinentes.`;
    }

    maleta
        .proposito_general =
        proposito;
}


/* =========================================================
   PLAN DE AVANCE
========================================================= */

function asegurarTemas(
    maleta
) {

    let temas =
        array(
            maleta
                .temas_avance
        )
            .filter(
                tema =>
                    texto(
                        tema.tema
                    )
            );

    if (
        !temas.length
    ) {

        const contenidos =
            array(
                maleta
                    .analisis_programa
                    ?.contenidos_detectados
            )
                .filter(Boolean);

        const base =
            contenidos.length
                ? contenidos
                : [

                    "Fundamentos conceptuales",

                    "Procedimientos de aplicación",

                    "Resolución contextualizada",

                    "Integración de resultados"
                ];

        temas =
            base
                .slice(
                    0,
                    8
                )
                .map(
                    (
                        tema,
                        i
                    ) => ({

                        numero:
                            i + 1,

                        tema:
                            texto(
                                tema
                            ),

                        horas:
                            4,

                        subtemas: [
                            texto(
                                tema
                            )
                        ],

                        resultado_aprendizaje:
                            `Aplica los contenidos de ${texto(tema)} en situaciones académicas y profesionales.`
                    })
                );
    }

    maleta
        .temas_avance =
        temas.map(
            (
                tema,
                i
            ) => ({

                numero:
                    i + 1,

                tema:
                    texto(
                        tema.tema
                    ) ||
                    `Tema ${i + 1}`,

                horas:
                    Math.max(
                        1,
                        Math.round(
                            numero(
                                tema.horas,
                                4
                            )
                        )
                    ),

                subtemas:
                    array(
                        tema.subtemas
                    )
                        .filter(Boolean)
                        .slice(
                            0,
                            6
                        ),

                resultado_aprendizaje:
                    texto(
                        tema
                            .resultado_aprendizaje
                    ) ||
                    `Aplica los contenidos de ${texto(tema.tema)} en una situación contextualizada.`
            })
        );
}


/* =========================================================
   EXÁMENES
========================================================= */

function posicionesExamenes(
    total,
    cantidad
) {

    if (
        cantidad <= 0
    ) {
        return [];
    }

    const utilizables =
        total - 1;

    const posiciones = [];

    for (
        let n = 1;
        n <= cantidad;
        n++
    ) {

        let indice =
            Math.round(
                (
                    n *
                    utilizables
                ) /
                (
                    cantidad + 1
                )
            ) - 1;

        indice =
            Math.max(
                0,
                Math.min(
                    utilizables - 1,
                    indice
                )
            );

        while (
            posiciones.includes(
                indice
            ) &&
            indice <
            utilizables - 1
        ) {

            indice++;
        }

        while (
            posiciones.includes(
                indice
            ) &&
            indice > 0
        ) {

            indice--;
        }

        posiciones.push(
            indice
        );
    }

    return posiciones.sort(
        (
            a,
            b
        ) =>
            a - b
    );
}


/* =========================================================
   MATERIAL INSTITUCIONAL
========================================================= */

function materialInstitucional(
    indice,
    tipo
) {

    if (
        tipo ===
        "EXAMEN"
    ) {

        return [

            "Carpeta: 1. Texto guía",

            "Carpeta: 2. Presentaciones de la asignatura"
        ];
    }

    if (
        tipo ===
        "TFI"
    ) {

        return [

            "Carpeta: 1. Texto guía",

            "Carpeta: 2. Presentaciones de la asignatura",

            "Carpeta: 4. Videos de apoyo para la asignatura"
        ];
    }

    const opciones = [

        [
            "Carpeta: 1. Texto guía",

            "Carpeta: 2. Presentaciones de la asignatura"
        ],

        [
            "Carpeta: 2. Presentaciones de la asignatura",

            "Carpeta: 4. Videos de apoyo para la asignatura"
        ],

        [
            "Carpeta: 1. Texto guía",

            "Carpeta: 4. Videos de apoyo para la asignatura"
        ]
    ];

    return opciones[
        indice %
        opciones.length
    ];
}


/* =========================================================
   FECHA DE ENTREGA
========================================================= */

function fechaEntregaActividad(
    indice,
    total
) {

    return (
        indice ===
        total - 1
    )
        ? `Semana ${total} del módulo · cierre del Trabajo Final Integrador`
        : `Semana ${indice + 1} del módulo`;
}


/* =========================================================
   ACTIVIDADES
========================================================= */

const variantesConsigna = [

    (
        tema,
        contexto
    ) =>
        `Analice una situación concreta de ${contexto} relacionada con ${tema}. Identifique el problema principal, los elementos involucrados y las condiciones que deben considerarse para su análisis. Aplique los fundamentos conceptuales y procedimentales correspondientes, seleccione una estrategia pertinente y justifique técnicamente cada decisión adoptada. Desarrolle el procedimiento de forma ordenada, interprete los resultados obtenidos y explique su utilidad dentro del contexto planteado. Finalmente, presente una evidencia académica verificable que incluya conclusiones fundamentadas y recomendaciones coherentes con el problema analizado.`,

    (
        tema,
        contexto
    ) =>
        `Desarrolle una solución aplicada para un caso profesional de ${contexto} en el que sea necesario utilizar conocimientos relacionados con ${tema}. Examine la situación planteada, identifique variables, requerimientos y posibles limitaciones, y determine el procedimiento más adecuado para abordarla. Compare alternativas cuando corresponda, argumente la selección realizada y ejecute el proceso de manera ordenada. Interprete críticamente los resultados obtenidos, verifique su coherencia con los fundamentos estudiados y presente una conclusión técnica que explique el impacto de la solución propuesta dentro del contexto analizado.`,

    (
        tema,
        contexto
    ) =>
        `A partir de una situación real o simulada correspondiente a ${contexto}, elabore una evidencia práctica que demuestre el dominio de ${tema}. Organice la información disponible, identifique los aspectos relevantes del problema y establezca un procedimiento de análisis o resolución técnicamente fundamentado. Desarrolle cada etapa de manera clara, registre los resultados obtenidos y analice su significado en relación con los contenidos estudiados. Justifique las decisiones realizadas durante el proceso y formule conclusiones que permitan explicar cómo los resultados contribuyen a comprender, resolver o mejorar la situación planteada.`,

    (
        tema,
        contexto
    ) =>
        `Resuelva un escenario aplicado de ${contexto} utilizando los conocimientos y procedimientos relacionados con ${tema}. Inicie identificando el problema, sus características principales y la información necesaria para abordarlo. Seleccione los conceptos, métodos o técnicas más pertinentes y explique por qué resultan adecuados para la situación. Desarrolle el procedimiento de forma secuencial y verificable, analice los resultados y determine si responden correctamente a las condiciones del problema. Presente la evidencia final de manera organizada, incorporando una interpretación técnica, conclusiones fundamentadas y posibles acciones de mejora.`,

    (
        tema,
        contexto
    ) =>
        `Integre los conocimientos desarrollados sobre ${tema} para responder a una necesidad identificada en ${contexto}. Analice detalladamente la situación, identifique sus causas, variables o factores relevantes y establezca los criterios que orientarán la resolución del problema. Diseñe y ejecute un procedimiento técnicamente sustentado, documentando las principales decisiones y los resultados obtenidos. Posteriormente, valore la calidad y las limitaciones de la solución desarrollada, contraste los resultados con los fundamentos estudiados y formule una propuesta de mejora acompañada de conclusiones claras, justificadas y aplicables al contexto planteado.`
];


function completarActividad(
    base,
    indice,
    tema,
    contexto
) {

    const nombreTema =
        texto(
            tema?.tema
        ) ||
        "Aplicación integradora";

    return {

        numero:
            indice + 1,

        tipo:
            "ACTIVIDAD",

        titulo:
            texto(
                base?.titulo
            ) ||
            `Aplicación contextualizada de ${nombreTema}`,

        modalidad:
            texto(
                base?.modalidad
            ) ||
            (
                indice %
                2 === 0
                    ? "Individual"
                    : "Grupal"
            ),

        temas_relacionados:

            array(
                base
                    ?.temas_relacionados
            )
                .filter(Boolean)
                .length

                ? array(
                    base
                        .temas_relacionados
                )
                    .filter(Boolean)

                : [
                    nombreTema
                ],

        objetivo:
            texto(
                base?.objetivo
            ) ||
            `Aplicar los conocimientos de ${nombreTema} para resolver una situación del contexto profesional.`,

        descripcion:
            texto(
                base?.descripcion
            ) ||
            `Actividad orientada a evidenciar el dominio conceptual y procedimental de ${nombreTema}.`,

        consigna:
            texto(
                base?.consigna
            ) ||
            variantesConsigna[
                indice %
                variantesConsigna.length
            ](
                nombreTema,
                contexto.zona ||
                "el contexto profesional"
            ),

        instrucciones:

            array(
                base
                    ?.instrucciones
            )
                .filter(Boolean)
                .length

                ? array(
                    base
                        .instrucciones
                )
                    .filter(Boolean)

                : [

                    "Analizar la situación e identificar los requerimientos principales.",

                    "Seleccionar los conceptos, métodos o procedimientos pertinentes.",

                    "Desarrollar la solución de forma ordenada y verificable.",

                    "Interpretar y justificar los resultados obtenidos.",

                    "Presentar la evidencia de acuerdo con las orientaciones de entrega."
                ],

        producto:
            texto(
                base?.producto
            ) ||
            `Evidencia académica aplicada sobre ${nombreTema}.`,

        eje_transversal:
            texto(
                base
                    ?.eje_transversal
            ) ||

            [

                "Pensamiento crítico: análisis fundamentado de información y toma de decisiones responsables.",

                "Innovación: búsqueda de alternativas pertinentes para resolver situaciones del contexto.",

                "Responsabilidad profesional: elaboración de evidencias confiables, éticas y técnicamente sustentadas."
            ][
                indice %
                3
            ],

        ods_vinculado:
            texto(
                base
                    ?.ods_vinculado
            ) ||

            [

                "ODS 4: Educación de calidad — desarrollo de competencias pertinentes y aprendizaje aplicado.",

                "ODS 9: Industria, innovación e infraestructura — fortalecimiento de capacidades técnicas e innovación.",

                "ODS 8: Trabajo decente y crecimiento económico — aplicación de conocimientos para mejorar procesos y decisiones profesionales."
            ][
                indice %
                3
            ],

        formato_entrega:
            texto(
                base
                    ?.formato_entrega
            ) ||

            "Entrega mediante Moodle en archivo PDF o formato técnico correspondiente. Incluir identificación, desarrollo, resultados, conclusiones y referencias utilizadas según APA 7.ª edición.",

        es_investigacion:
            Boolean(
                base
                    ?.es_investigacion
            ),

        preguntas_examen:
            array(
                base
                    ?.preguntas_examen
            )
                .filter(Boolean),

        indicadores_rubrica:
            array(
                base
                    ?.indicadores_rubrica
            )
                .map(texto)
                .filter(Boolean)
                .slice(
                    0,
                    3
                )
    };
}


/* =========================================================
   ELIMINAR TFI DE ACTIVIDADES INCORRECTAS
========================================================= */

function limpiarMarcaTFI(
    titulo
) {

    return texto(titulo)
        .replace(
            /^\s*trabajo\s+final\s+integrador\s*[:·\-–—]?\s*/i,
            ""
        )
        .replace(
            /^\s*tfi\s*[:·\-–—]?\s*/i,
            ""
        )
        .trim();
}


/* =========================================================
   CONSIGNAS REPETIDAS
========================================================= */

function corregirConsignasRepetidas(
    actividades,
    contexto
) {

    for (
        let i = 0;
        i < actividades.length;
        i++
    ) {

        for (
            let j = 0;
            j < i;
            j++
        ) {

            if (
                similitudTexto(

                    actividades[i]
                        .consigna,

                    actividades[j]
                        .consigna

                ) < 0.62
            ) {

                continue;
            }

            const tema =
                actividades[i]
                    .temas_relacionados[0] ||

                actividades[i]
                    .titulo;

            actividades[i]
                .consigna =
                variantesConsigna[
                    (
                        i + 2
                    ) %
                    variantesConsigna.length
                ](
                    tema,
                    contexto.zona ||
                    "el contexto profesional"
                );
        }
    }
}


/* =========================================================
   NORMALIZAR ACTIVIDADES
========================================================= */

function normalizarActividades(
    maleta,
    total,
    totalExamenes,
    contexto
) {    const temas =
        maleta
            .temas_avance;

    const originales =
        array(
            maleta
                .actividades
        );

    const lista = [];

    for (
        let i = 0;
        i < total;
        i++
    ) {

        const tema =
            temas[
                i %
                Math.max(
                    temas.length,
                    1
                )
            ];

        lista.push(

            completarActividad(

                originales[i],

                i,

                tema,

                contexto
            )
        );
    }

    const posiciones =
        posicionesExamenes(
            total,
            totalExamenes
        );

    lista.forEach(
        (
            actividad,
            i
        ) => {

            const esUltima =
                i ===
                lista.length - 1;

            actividad.numero =
                i + 1;


            /*
                ÚNICO TFI:
                SOLO la última.
            */

            if (
                esUltima
            ) {

                actividad.tipo =
                    "TFI";

                const tituloLimpio =
                    limpiarMarcaTFI(
                        actividad.titulo
                    );

                actividad.titulo =
                    tituloLimpio
                        ? `Trabajo Final Integrador · ${tituloLimpio}`
                        : "Trabajo Final Integrador";

            } else {

                actividad.tipo =
                    posiciones.includes(
                        i
                    )
                        ? "EXAMEN"
                        : "ACTIVIDAD";


                /*
                    Aunque Groq haya escrito
                    "Trabajo Final Integrador"
                    en una actividad anterior,
                    lo eliminamos.
                */

                const tituloLimpio =
                    limpiarMarcaTFI(
                        actividad.titulo
                    );

                actividad.titulo =
                    tituloLimpio ||

                    `Actividad ${String(
                        i + 1
                    ).padStart(
                        2,
                        "0"
                    )}`;
            }
        }
    );


    corregirConsignasRepetidas(
        lista,
        contexto
    );


    lista.forEach(
        (
            actividad,
            i
        ) => {

            actividad.material_apoyo =
                materialInstitucional(
                    i,
                    actividad.tipo
                );


            actividad.fecha_entrega =
                fechaEntregaActividad(
                    i,
                    total
                );


            actividad.referencia_rubrica =
                "Rúbrica: Disponible en Moodle dentro de la tarea correspondiente.";


            actividad.investigacion =

                actividad
                    .es_investigacion

                    ? "Trabajo de investigación: estructurar la evidencia mediante formato IMRyD — Introducción, Métodos, Resultados y Discusión."

                    : "No aplica. Si la actividad se convierte en trabajo de investigación, utilizar formato IMRyD.";


            if (
                actividad.tipo ===
                "EXAMEN"
            ) {

                const preguntas =
                    actividad
                        .preguntas_examen
                        .slice(
                            0,
                            5
                        );

                while (
                    preguntas.length <
                    5
                ) {

                    preguntas.push(

                        `Pregunta ${preguntas.length + 1}: analice y resuelva una situación relacionada con ${actividad.temas_relacionados[0] || "los contenidos desarrollados"}, justificando el procedimiento y la interpretación del resultado.`
                    );
                }

                actividad
                    .preguntas_examen =
                    preguntas;

            } else {

                actividad
                    .preguntas_examen =
                    [];
            }
        }
    );


    maleta.actividades =
        lista;
}


/* =========================================================
   DISTRIBUIR ACTIVIDADES POR CRITERIO
========================================================= */

function distribuirCantidadActividades(
    total,
    criterios
) {

    if (
        !criterios.length
    ) {
        return [];
    }

    if (
        total <
        criterios.length
    ) {

        return repartirEnteros(

            total,

            criterios.map(
                criterio =>
                    criterio.peso
            )
        );
    }

    const restantes =
        total -
        criterios.length;

    const adicionales =
        repartirEnteros(

            restantes,

            criterios.map(
                criterio =>
                    criterio.peso
            )
        );

    return adicionales.map(
        valor =>
            valor + 1
    );
}


/* =========================================================
   PUNTAJES + 1 CRITERIO POR ACTIVIDAD
========================================================= */

function asignarCriteriosYPuntajes(
    maleta
) {

    const criterios =
        maleta
            .criterios_programa;

    const actividades =
        maleta
            .actividades;

    const cantidades =
        distribuirCantidadActividades(
            actividades.length,
            criterios
        );

    let cursor = 0;


    criterios.forEach(
        (
            criterio,
            indiceCriterio
        ) => {

            const cantidad =
                cantidades[
                    indiceCriterio
                ] || 0;

            const bloque =
                actividades.slice(
                    cursor,
                    cursor +
                    cantidad
                );

            const pesosInternos =
                bloque.map(
                    actividad =>

                        actividad.tipo ===
                        "TFI"

                            ? 1.3

                            : actividad.tipo ===
                              "EXAMEN"

                                ? 1.15

                                : 1
                );

            const puntajes =
                repartirEnteros(
                    criterio.peso,
                    pesosInternos
                );

            bloque.forEach(
                (
                    actividad,
                    i
                ) => {

                    actividad
                        .criterio_numero =
                        criterio.numero;

                    actividad
                        .criterio_codigo =
                        `C#${criterio.numero}`;

                    actividad
                        .criterio_texto =
                        criterio.criterio;

                    actividad
                        .puntaje =
                        puntajes[i];
                }
            );

            cursor +=
                cantidad;
        }
    );
}


/* =========================================================
   VALIDACIÓN DE PUNTAJES
========================================================= */

function validarPuntajes(
    maleta
) {

    const sumaTotal =
        maleta
            .actividades
            .reduce(
                (
                    total,
                    actividad
                ) =>
                    total +
                    numero(
                        actividad.puntaje
                    ),
                0
            );

    if (
        sumaTotal !== 100
    ) {

        throw new Error(
            `La suma total de puntajes es ${sumaTotal} y debe ser 100.`
        );
    }


    for (
        const criterio
        of maleta.criterios_programa
    ) {

        const suma =
            maleta
                .actividades
                .filter(
                    actividad =>
                        actividad
                            .criterio_numero ===
                        criterio.numero
                )
                .reduce(
                    (
                        total,
                        actividad
                    ) =>
                        total +
                        numero(
                            actividad.puntaje
                        ),
                    0
                );

        if (
            suma !==
            criterio.peso
        ) {

            throw new Error(
                `El criterio C#${criterio.numero} suma ${suma} puntos y debería sumar ${criterio.peso}.`
            );
        }
    }
}


/* =========================================================
   RÚBRICA — 3 INDICADORES
========================================================= */

function indicadoresFallback(
    actividad
) {

    const tema =
        actividad
            .temas_relacionados[0] ||

        actividad
            .titulo;


    if (
        actividad.tipo ===
        "EXAMEN"
    ) {

        return [

            `Comprensión conceptual de ${tema}`,

            `Aplicación correcta de procedimientos relacionados con ${tema}`,

            "Interpretación y justificación técnica de las respuestas"
        ];
    }


    if (
        actividad.tipo ===
        "TFI"
    ) {

        return [

            "Integración pertinente de los conocimientos desarrollados",

            "Aplicación metodológica y calidad técnica de la solución",

            "Interpretación, comunicación y sustentación del producto final"
        ];
    }


    return [

        `Comprensión y aplicación de ${tema}`,

        "Desarrollo correcto del procedimiento o metodología",

        "Interpretación, argumentación y calidad de la evidencia"
    ];
}


function normalizarIndicadores(
    actividad
) {

    let indicadores =
        array(
            actividad
                .indicadores_rubrica
        )
            .map(texto)
            .filter(Boolean)
            .slice(
                0,
                3
            );

    const fallback =
        indicadoresFallback(
            actividad
        );

    while (
        indicadores.length <
        3
    ) {

        indicadores.push(
            fallback[
                indicadores.length
            ]
        );
    }

    actividad
        .indicadores_rubrica =
        indicadores;
}


/* =========================================================
   RÚBRICA — 6 NIVELES
   VERSIÓN COMPACTA

   Se conserva:
   - 3 indicadores.
   - 6 niveles.
   - diferenciación por tipo de indicador.

   Se reduce aproximadamente a la mitad
   la extensión de cada descriptor.
========================================================= */

function tipoIndicador(
    indicador
) {

    const n =
        normalizarComparacion(
            indicador
        );

    if (
        /interpret|argument|comunic|conclusion|present|resultado/
            .test(n)
    ) {

        return "COMUNICACION";
    }

    if (
        /aplica|proced|metod|calculo|disen|ejecut|experiment|resuel/
            .test(n)
    ) {

        return "APLICACION";
    }

    return "ANALISIS";
}


function crearDescriptor(
    indicador,
    nivel,
    actividad
) {

    const producto =
        texto(
            actividad.producto
        ) ||
        "la evidencia solicitada";

    const temas =
        array(
            actividad.temas_relacionados
        )
            .map(texto)
            .filter(Boolean)
            .join(", ") ||
        "los contenidos desarrollados";


    /*
        DESCRIPTORES COMPACTOS:

        Antes cada nivel tenía aproximadamente
        tres oraciones extensas.

        Ahora cada descriptor mantiene el sentido
        académico y evaluativo utilizando una
        extensión mucho menor.
    */

    const banco = {

        ANALISIS: {

            no_presento:
                `No presenta evidencia suficiente para valorar ${indicador}. No es posible verificar comprensión, análisis ni cumplimiento de la actividad.`,

            preformal:
                `Reconoce elementos básicos de ${indicador}, pero el análisis es superficial o presenta errores conceptuales. Requiere mayor organización y fundamentación.`,

            receptivo:
                `Identifica conceptos relevantes de ${temas} y comprende parcialmente la situación. La evidencia requiere mayor precisión, interpretación y justificación.`,

            resolutivo:
                `Analiza adecuadamente ${indicador}, relaciona conceptos pertinentes e interpreta la información disponible. Sustenta las principales decisiones con evidencia.`,

            autonomo:
                `Analiza ${indicador} con autonomía y precisión, relacionando conceptos, datos y variables. Justifica sus decisiones mediante fundamentos técnicos verificables.`,

            estrategico:
                `Integra críticamente ${indicador}, contrasta alternativas e identifica limitaciones. Formula conclusiones y mejoras técnicamente fundamentadas.`
        },


        APLICACION: {

            no_presento:
                `No desarrolla el procedimiento relacionado con ${indicador} ni presenta evidencia suficiente para verificar su aplicación.`,

            preformal:
                `Intenta aplicar ${indicador}, pero el procedimiento es incompleto o presenta errores relevantes. Requiere orientación para ejecutar correctamente el proceso.`,

            receptivo:
                `Aplica parcialmente ${indicador} siguiendo procedimientos establecidos. Obtiene resultados básicos, aunque presenta imprecisiones o dificultades de verificación.`,

            resolutivo:
                `Aplica correctamente ${indicador}, selecciona un procedimiento pertinente y obtiene resultados coherentes con las condiciones planteadas.`,

            autonomo:
                `Aplica ${indicador} con autonomía y precisión. Controla variables, verifica resultados y justifica técnicamente las decisiones adoptadas.`,

            estrategico:
                `Aplica ${indicador} estratégicamente, compara alternativas y optimiza el procedimiento. Propone mejoras que fortalecen la calidad de los resultados.`
        },


        COMUNICACION: {

            no_presento:
                `No presenta ${producto}, o la evidencia disponible no permite valorar ${indicador} ni las conclusiones obtenidas.`,

            preformal:
                `Comunica información básica sobre ${indicador}, pero presenta ideas fragmentadas o poco fundamentadas. Requiere mayor claridad y precisión técnica.`,

            receptivo:
                `Presenta una interpretación básica de ${indicador} y comunica los principales resultados. Algunos argumentos requieren mayor respaldo y coherencia.`,

            resolutivo:
                `Comunica e interpreta correctamente ${indicador}. Organiza los resultados con claridad y utiliza evidencia pertinente para sustentar sus conclusiones.`,

            autonomo:
                `Argumenta ${indicador} con autonomía y precisión técnica. Integra evidencia suficiente y presenta conclusiones coherentes y fundamentadas.`,

            estrategico:
                `Comunica ${indicador} con profundidad, integra evidencia y análisis crítico. Formula conclusiones sólidas y propuestas de mejora pertinentes.`
        }
    };


    return banco[
        tipoIndicador(
            indicador
        )
    ][
        nivel
    ];
}


function crearRubrica(
    actividad
) {

    normalizarIndicadores(
        actividad
    );


    actividad.rubrica =
        actividad
            .indicadores_rubrica
            .map(
                indicador => ({

                    indicador,

                    no_presento:
                        crearDescriptor(
                            indicador,
                            "no_presento",
                            actividad
                        ),

                    preformal:
                        crearDescriptor(
                            indicador,
                            "preformal",
                            actividad
                        ),

                    receptivo:
                        crearDescriptor(
                            indicador,
                            "receptivo",
                            actividad
                        ),

                    resolutivo:
                        crearDescriptor(
                            indicador,
                            "resolutivo",
                            actividad
                        ),

                    autonomo:
                        crearDescriptor(
                            indicador,
                            "autonomo",
                            actividad
                        ),

                    estrategico:
                        crearDescriptor(
                            indicador,
                            "estrategico",
                            actividad
                        )
                })
            );
}


/* =========================================================
   NORMALIZACIÓN FINAL
========================================================= */

function normalizarMaleta(
    maleta,
    totalActividades,
    totalExamenes,
    contexto,
    criteriosOficiales
) {

    if (
        !maleta ||
        typeof maleta !==
        "object"
    ) {

        maleta = {};
    }


    maleta.analisis_programa =
        maleta
            .analisis_programa ||
        {};


    maleta
        .analisis_programa
        .microcompetencias =
        array(
            maleta
                .analisis_programa
                .microcompetencias
        )
            .map(texto)
            .filter(Boolean);


    maleta
        .analisis_programa
        .contenidos_detectados =
        array(
            maleta
                .analisis_programa
                .contenidos_detectados
        )
            .map(texto)
            .filter(Boolean);


    maleta
        .analisis_programa
        .sistema_evaluacion =
        texto(
            maleta
                .analisis_programa
                .sistema_evaluacion
        );    ajustarTitulo(
        maleta,
        contexto
    );


    ajustarProblema(
        maleta,
        contexto
    );


    diferenciarPropositoCompetencia(
        maleta,
        contexto
    );


    asegurarTemas(
        maleta
    );


    establecerCriterios(
        maleta,
        criteriosOficiales
    );


    normalizarActividades(
        maleta,
        totalActividades,
        totalExamenes,
        contexto
    );


    asignarCriteriosYPuntajes(
        maleta
    );


    maleta.actividades.forEach(
        actividad => {

            crearRubrica(
                actividad
            );
        }
    );


    validarPuntajes(
        maleta
    );


    maleta.validacion = {

        total_actividades:
            maleta
                .actividades
                .length,

        total_examenes:
            maleta
                .actividades
                .filter(
                    actividad =>
                        actividad.tipo ===
                        "EXAMEN"
                )
                .length,

        total_tfi:
            maleta
                .actividades
                .filter(
                    actividad =>
                        actividad.tipo ===
                        "TFI"
                )
                .length,

        suma_puntajes:
            maleta
                .actividades
                .reduce(
                    (
                        total,
                        actividad
                    ) =>
                        total +
                        numero(
                            actividad.puntaje
                        ),
                    0
                ),

        criterios:
            maleta
                .criterios_programa
                .map(
                    criterio => {

                        const suma =
                            maleta
                                .actividades
                                .filter(
                                    actividad =>
                                        actividad
                                            .criterio_numero ===
                                        criterio.numero
                                )
                                .reduce(
                                    (
                                        total,
                                        actividad
                                    ) =>
                                        total +
                                        numero(
                                            actividad.puntaje
                                        ),
                                    0
                                );

                        return {

                            codigo:
                                `C#${criterio.numero}`,

                            peso:
                                criterio.peso,

                            suma_actividades:
                                suma,

                            valido:
                                suma ===
                                criterio.peso
                        };
                    }
                ),

        estado:
            "VALIDADO"
    };


    return maleta;
}


/* =========================================================
   PROMPT PRINCIPAL
========================================================= */

function construirPrompt({
    asignatura,
    docente,
    zona,
    enfoque,
    totalActividades,
    totalExamenes,
    programaManual,
    pdfTexto
}) {

    const programa =
        texto(
            programaManual
        );

    const pdf =
        priorizarPrograma(
            pdfTexto,
            6500
        );

    return `

Genera una MALETA DIDÁCTICA universitaria profesional y completa.

DATOS GENERALES

Asignatura:
${asignatura}

Docente:
${docente || "No especificado"}

Zona o contexto:
${zona || "Contexto profesional local"}

Enfoque socioformativo:
${enfoque || "Resolución de problemas del contexto mediante aplicación de conocimientos y generación de evidencias."}

Cantidad TOTAL de actividades:
${totalActividades}

Cantidad de valoraciones escritas:
${totalExamenes}


PROGRAMA ANALÍTICO ESCRITO POR EL USUARIO:

${programa || "No proporcionado."}


CONTENIDO RELEVANTE EXTRAÍDO DEL PDF:

${pdf || "No se proporcionó PDF."}


=========================================================
REGLAS OBLIGATORIAS
=========================================================

1. Genera exactamente ${totalActividades} actividades.

2. Las valoraciones escritas están incluidas dentro de esas ${totalActividades} actividades.

3. Deben existir exactamente ${totalExamenes} actividades de tipo EXAMEN.

4. La última actividad debe ser el Trabajo Final Integrador.

5. No generes más de un Trabajo Final Integrador.

6. Las actividades deben seguir una progresión académica coherente desde fundamentos hasta integración.

7. Utiliza los contenidos del programa analítico y del PDF como base temática.

8. No inventes datos institucionales que no aparezcan en la información proporcionada.

9. El título del proyecto formativo debe ser profesional, contextualizado y tener aproximadamente entre 10 y 20 palabras.

10. El problema del contexto debe explicar una necesidad real o verosímil relacionada con la asignatura y el contexto indicado.

11. El propósito general debe ser diferente de la competencia.

12. Los temas de avance deben derivarse prioritariamente del programa analítico.

13. Cada actividad debe contener:

- título;
- modalidad;
- temas relacionados;
- objetivo;
- descripción;
- consigna;
- instrucciones;
- producto;
- eje transversal;
- ODS vinculado;
- formato de entrega;
- identificación de investigación cuando corresponda;
- tres indicadores de rúbrica.

14. Cada actividad debe tener exactamente 3 indicadores de rúbrica.

15. Los indicadores deben evaluar aspectos observables del producto o desempeño solicitado.

16. Evita indicadores vagos como:
"participación",
"responsabilidad",
"esfuerzo"
si no están asociados a una evidencia concreta.

17. Las consignas deben ser específicas, contextualizadas y diferentes entre sí.

18. Cada consigna debe explicar claramente:

- qué debe realizar el estudiante;
- qué debe analizar, identificar, calcular, diseñar, aplicar o resolver;
- cómo debe justificar técnicamente sus decisiones;
- cómo debe interpretar los resultados;
- qué conclusión, propuesta o producto debe presentar.

19. La consigna debe tener aproximadamente entre 70 y 110 palabras.

20. No repitas la misma estructura textual en todas las consignas.

21. Las instrucciones deben ser concretas y ordenadas.

22. El producto debe indicar claramente qué evidencia será entregada.

23. Cuando una actividad sea de investigación, marca es_investigacion=true.

24. Si es investigación, la evidencia debe poder organizarse mediante estructura IMRyD.

25. Para actividades que no sean EXAMEN, preguntas_examen debe ser [].

26. Para EXAMEN puedes generar preguntas_examen, aunque la interfaz final puede decidir no mostrarlas.

27. Los temas relacionados deben corresponder a contenidos reales de la asignatura.

28. No escribas "Trabajo Final Integrador" en ninguna actividad que no sea la última.

29. La última actividad debe integrar aprendizajes desarrollados previamente.

30. No asignes puntajes en el texto de las actividades. El servidor realizará posteriormente la distribución matemática.

31. No inventes criterios de evaluación adicionales dentro de la descripción.

32. Los criterios finales serán establecidos y validados posteriormente por el servidor.

33. Utiliza lenguaje académico claro, técnico y comprensible.

34. Evita contenido genérico cuando existan datos suficientes en el programa o PDF.

35. No incluyas explicaciones fuera del JSON.

=========================================================
CRITERIOS DE VERIFICACIÓN
=========================================================

El servidor establecerá posteriormente los criterios oficiales.

En criterios_programa puedes proponer una estructura preliminar coherente con la asignatura, pero NO debes utilizarla para alterar el número total de actividades ni los puntajes.

Los criterios definitivos serán reemplazados y validados después de la generación.

=========================================================
PLAN DE AVANCE
=========================================================

En temas_avance:

- identifica entre 4 y 8 bloques temáticos cuando exista información suficiente;
- utiliza nombres técnicos y concretos;
- evita nombres genéricos si el programa contiene temas específicos;
- incluye subtemas relevantes;
- incluye un resultado de aprendizaje por bloque;
- utiliza horas enteras positivas.

=========================================================
ACTIVIDADES
=========================================================

La secuencia debe avanzar, cuando sea pertinente, por etapas como:

- comprensión;
- análisis;
- aplicación;
- resolución;
- verificación;
- integración.

No es obligatorio utilizar esos nombres literalmente.

Cada actividad debe responder a contenidos concretos y producir una evidencia verificable.

=========================================================
RÚBRICAS
=========================================================

Genera solamente 3 indicadores breves por actividad.

NO generes los seis descriptores de desempeño.

El servidor construirá automáticamente los niveles:

- No presentó
- Preformal
- Receptivo
- Resolutivo
- Autónomo
- Estratégico

Los indicadores deben ser breves, específicos y evaluables.

=========================================================
SALIDA
=========================================================

Devuelve únicamente el JSON solicitado por el esquema.

`;
}


/* =========================================================
   LLAMADA A GROQ
========================================================= */

async function generarConModelo(
    modelo,
    prompt
) {

    const completion =
        await groq
            .chat
            .completions
            .create({

                model:
                    modelo,

                messages: [

                    {
                        role:
                            "system",

                        content:
                            "Eres un especialista en diseño curricular universitario, evaluación por competencias, socioformación y elaboración de proyectos formativos. Debes devolver únicamente información compatible con el esquema JSON solicitado."
                    },

                    {
                        role:
                            "user",

                        content:
                            prompt
                    }
                ],

                temperature:
                    0.35,

                reasoning_effort:
                    "low",

                max_completion_tokens:
                    8000,

                response_format: {

                    type:
                        "json_schema",

                    json_schema: {

                        name:
                            "maleta_didactica",

                        strict:
                            true,

                        schema:
                            esquemaMaleta
                    }
                }
            });


    const contenido =
        completion
            ?.choices?.[0]
            ?.message
            ?.content;


    if (
        !contenido
    ) {

        throw new Error(
            `El modelo ${modelo} no devolvió contenido.`
        );
    }


    return JSON.parse(
        contenido
    );
}


/* =========================================================
   GENERACIÓN CON FALLBACK
========================================================= */

async function generarMaletaIA(
    prompt
) {

    const modelos = [

        "openai/gpt-oss-20b",

        "openai/gpt-oss-120b"
    ];


    let ultimoError =
        null;


    for (
        const modelo
        of modelos
    ) {

        try {

            return await generarConModelo(
                modelo,
                prompt
            );

        } catch (error) {

            ultimoError =
                error;

            console.warn(
                `Falló ${modelo}:`,
                error?.message ||
                error
            );


            /*
                Si existe un error temporal,
                dejamos una pequeña pausa antes
                de intentar el siguiente modelo.
            */

            await esperar(
                700
            );
        }
    }


    throw (
        ultimoError ||
        new Error(
            "No fue posible generar la maleta didáctica."
        )
    );
}


/* =========================================================
   VALIDACIÓN DE ENTRADA
========================================================= */

function validarEntrada(
    body
) {

    const asignatura =
        texto(
            body.asignatura
        );

    const docente =
        texto(
            body.docente
        );

    const zona =
        texto(
            body.zona
        );

    const enfoque =
        texto(
            body.enfoque
        );

    const programaManual =
        texto(
            body.programa
        );


    const totalActividades =
        Math.max(
            1,
            Math.min(
                30,
                Math.round(
                    numero(
                        body.actividades,
                        1
                    )
                )
            )
        );


    const totalExamenes =
        Math.max(
            0,
            Math.min(
                totalActividades - 1,
                Math.round(
                    numero(
                        body.examenes,
                        0
                    )
                )
            )
        );


    if (
        !asignatura
    ) {

        throw new Error(
            "Debe indicar la asignatura."
        );
    }


    if (
        totalActividades < 1
    ) {

        throw new Error(
            "Debe existir al menos una actividad."
        );
    }


    if (
        totalExamenes >=
        totalActividades
    ) {

        throw new Error(
            "La cantidad de valoraciones escritas debe ser menor que el total de actividades porque la última actividad está reservada para el TFI."
        );
    }


    return {

        asignatura,
        docente,
        zona,
        enfoque,
        programaManual,
        totalActividades,
        totalExamenes
    };
}


/* =========================================================
   ENDPOINT PRINCIPAL
========================================================= */

app.post(
    "/api/generar",

    upload.single("pdfPrograma"),

    async (
        req,
        res
    ) => {

        try {

            const entrada =
                validarEntrada(
                    req.body
                );


            let pdfTexto =
                "";


            if (
                req.file
            ) {

                pdfTexto =
                    await leerPDF(
                        req.file.buffer
                    );
            }


            /*
                Los criterios se buscan
                independientemente antes de
                generar la maleta.
            */

            const criteriosOficiales =
                await obtenerCriteriosOficiales(

                    entrada
                        .programaManual,

                    pdfTexto
                );


            const prompt =
                construirPrompt({

                    ...entrada,

                    pdfTexto
                });


            const generada =
                await generarMaletaIA(
                    prompt
                );


            const maleta =
                normalizarMaleta(

                    generada,

                    entrada
                        .totalActividades,

                    entrada
                        .totalExamenes,

                    {
                        asignatura:
                            entrada
                                .asignatura,

                        docente:
                            entrada
                                .docente,

                        zona:
                            entrada
                                .zona,

                        enfoque:
                            entrada
                                .enfoque
                    },

                    criteriosOficiales
                );


            res.json({

                ok:
                    true,

                maleta
            });

        } catch (error) {

            console.error(
                "Error generando maleta:",
                error
            );


            const mensaje =
                error?.message ||
                "No fue posible generar la maleta didáctica.";


            res.status(
                500
            )
                .json({

                    ok:
                        false,

                    error:
                        mensaje
                });
        }
    }
);

/* =========================================================
   MANEJO DE ERRORES DE MULTER
========================================================= */

app.use(
    (
        error,
        req,
        res,
        next
    ) => {

        if (
            error instanceof
            multer.MulterError
        ) {

            return res
                .status(400)
                .json({

                    ok:
                        false,

                    error:
                        error.code ===
                        "LIMIT_FILE_SIZE"

                            ? "El PDF supera el tamaño máximo permitido."

                            : error.message
                });
        }


        if (
            error
        ) {

            return res
                .status(400)
                .json({

                    ok:
                        false,

                    error:
                        error.message ||
                        "Error procesando la solicitud."
                });
        }


        next();
    }
);


/* =========================================================
   FALLBACK FRONTEND
========================================================= */

app.use((req, res, next) => {

    if (req.method !== "GET") {
        return next();
    }

    res.sendFile(
        path.join(
            __dirname,
            "index.html"
        )
    );
});


/* =========================================================
   INICIAR SERVIDOR
========================================================= */

app.listen(
    PORT,

    () => {

        console.log(
            `Servidor ejecutándose en http://localhost:${PORT}`
        );
    }
);