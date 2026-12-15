// ==========================================
// CALCULADORA DE PRICING
// ==========================================
import {
    cargarCurvas,
    cargarTablaMantenimiento,
    cargarCostosOperativos,
    cargarParametrosCostoOperativo,
    cargarCostoRiesgo,
    cargarCatalogo,
    cargarValoresPorDefecto,
    cargarUtilidadObjetivo
} from "./dataLoader.js";
import { generarCronogramaCredito } from "./cronograma.js";
import { generarCronogramaCredito2 } from "./cronograma_2.js";


let curvasMap = new Map();
let tablaMantenimiento = [];
let costosOperativos = [];
let parametrosCostoOperativo = [];
let costoRiesgo = [];
let catalogo = {};
let utilidadObjetivoData = [];

const tipoCredito = document.getElementById("tipoCredito");
const producto = document.getElementById("tipoProducto");
const subProducto = document.getElementById("subProducto");

//OBTENER RANGO DE CUOTAS
function obtenerRangoCuotas(
    tipoCredito,
    perfil,
    cuotas
) {

    const resultado = costoRiesgo.find(item =>

        Number(item.cCodTipCre) ===
        Number(tipoCredito)
    
        &&
    
        String(item.cCodSegCar).trim() ===
        String(perfil).trim()
        
        &&
    
        cuotas >= Number(item.nPlaProMin)
    
        &&
    
        cuotas <= Number(item.nPlaProMax)
    
    );
    
    console.log("Resultado búsqueda riesgo:", resultado);

    return resultado;
}

//OBTENER RANGO

function obtenerRangoDesembolso(monto) {

    return tablaMantenimiento.find(item =>
        monto >= item.nMonMinDes &&
        monto < item.nMonMaxDes
    );
    
}


///////////////////////////////////////////

// ------------------------------------------
// EVENTOS
// ------------------------------------------


// Tipo Crédito (se llama después de cargar data/catalogo.json)
function llenarTiposCredito() {

    Object.entries(catalogo).forEach(([codigo, datos]) => {

        tipoCredito.add(
            new Option(
                datos?.descripcion ?? codigo,
                codigo
            )
        );

    });
}

// Producto
tipoCredito.addEventListener("change", () => {

    producto.innerHTML =
        '<option value="">Seleccione...</option>';

    subProducto.innerHTML =
        '<option value="">Seleccione...</option>';

    const productos =
        catalogo[tipoCredito.value]?.productos;

    Object.entries(productos || {})
        .forEach(([codigo, datos]) => {

            producto.add(
                new Option(
                    datos.descripcion,
                    codigo
                )
            );

        });

});

// Subproducto
producto.addEventListener("change", () => {

    subProducto.innerHTML =
        '<option value="">Seleccione...</option>';

    const subproductos =
        catalogo[tipoCredito.value]
        ?.productos?.[producto.value]
        ?.subproductos;

    Object.entries(subproductos || {})
        .forEach(([codigo, descripcion]) => {

            subProducto.add(
                new Option(
                    descripcion,
                    codigo
                )
            );

        });

});

//VALOR FONDEO
document.addEventListener("DOMContentLoaded", async () => {

    [
        curvasMap,
        tablaMantenimiento,
        costosOperativos,
        parametrosCostoOperativo,
        costoRiesgo,
        catalogo,
        utilidadObjetivoData
    ] = await Promise.all([
        cargarCurvas(),
        cargarTablaMantenimiento(),
        cargarCostosOperativos(),
        cargarParametrosCostoOperativo(),
        cargarCostoRiesgo(),
        cargarCatalogo(),
        cargarUtilidadObjetivo(),
    ]);

    llenarTiposCredito();

    document.getElementById("fecha")
        .addEventListener("change", mostrarFondeo);

    document.getElementById("moneda")
        .addEventListener("change", mostrarFondeo);

    document.getElementById("periodo")
        .addEventListener("change", mostrarFondeo);

    // AGREGAR AQUÍ
    document.getElementById("cuotas")
        .addEventListener("input", mostrarFondeo);

    const valoresPorDefecto = await cargarValoresPorDefecto();
    aplicarValoresPorDefecto(valoresPorDefecto);
    mostrarFondeo();

});

// ------------------------------------------
// Valores por defecto del formulario
// ------------------------------------------

// Orden importante: tipoCredito -> tipoProducto -> subProducto,
// porque cada uno llena las opciones del siguiente al disparar "change".
const CAMPOS_POR_DEFECTO = [
    "fecha",
    "fechaPrimeraCuota",
    "monto",
    "cuotas",
    "periodo",
    "tasa",
    "tipoCredito",
    "tipoProducto",
    "subProducto",
    "Perfil",
    "moneda",
    "garantia"
];

function aplicarValoresPorDefecto(valores) {

    CAMPOS_POR_DEFECTO.forEach(id => {

        const valor = valores?.[id];

        if (valor === undefined || valor === null || valor === "") {
            return;
        }

        const campo = document.getElementById(id);

        if (!campo) {
            return;
        }

        const texto = String(valor);

        if (
            campo.tagName === "SELECT" &&
            ![...campo.options].some(opcion => opcion.value === texto)
        ) {
            console.warn(`Valor por defecto no válido para "${id}":`, texto);
            return;
        }

        campo.value = texto;
        campo.dispatchEvent(new Event("change"));
    });
}

// ------------------------------------------
// Funciones auxiliares
// ------------------------------------------

function porcentaje(valor) {
    return valor * 100;
}

function formatoNumero(valor) {
    return Number(valor).toLocaleString("es-PE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatoPorcentaje(valor) {
    return porcentaje(valor).toLocaleString("es-PE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }) + "%";
}


// ------------------------------------------
// Obtener tasa de fondeo
// Equivalente a obtenerValoresParaTasaFondeo()
// ------------------------------------------

function obtenerPeriodo(fecha) {
    const fechaObj = new Date(fecha);

    const anio = fechaObj.getFullYear();
    const mes = String(fechaObj.getMonth() + 1).padStart(2, "0");

    return Number(`${anio}0${mes}`);
}

function obtenerCurva(periodo, moneda) {
    return curvasMap.get(`${periodo}_${moneda}`);
}

function obtenerValoresParaTasaFondeo(datos) {

    const fecha = document.getElementById("fecha").value;
    const moneda = Number(
        document.getElementById("moneda").value
    );

    if (!fecha) {
        console.log("Debe ingresar una fecha");
        return null;
    }

    const periodo = obtenerPeriodo(fecha);

    console.log("Periodo:", periodo);
    console.log("Moneda:", moneda);

    const curva = obtenerCurva(periodo, moneda);

    console.log("Curva:", curva);

    if (!curva) {
        console.log("No se encontró curva");
        return null;
    }

    // B24 en Excel = Cuotas × días del periodo
    const plazoTotalDias =
        datos.cuotas * datos.diasPeriodo;

    console.log(
        "Plazo total:",
        plazoTotalDias
    );

    const valorFondeo =
        (
            Number(curva.nCoeEcuCur1) *
            Math.log(plazoTotalDias)
            +
            Number(curva.nCoeEcuCur2)
        ) / 100;

    console.log(
        "Valor Fondeo:",
        valorFondeo
    );

    return{
        tasaFondeoAnual: valorFondeo,
        tasaEncaje : Number(curva.nValTasEnc)/100,
        FSD : Number(curva.nValTasFon)/100,
        plazoTotalDias,
    };
}



// ------------------------------------------
// Calcular Tasa de Fondeo
// ------------------------------------------

function obtenerTasaFondeo(datos) {

    const resultado =
    obtenerValoresParaTasaFondeo(datos);

    if (!resultado) {
        return null;
    }

    //TASA FONDEO ANUAL
    const tasaFondeoAnual = resultado.tasaFondeoAnual;
    const tasaEncaje = resultado.tasaEncaje;
    const FSD = resultado.FSD;

    console.log("tasaFondeoAnual:", tasaFondeoAnual);
    console.log("tasaEncaje:", tasaEncaje);
    console.log("FSD:", FSD);

    const tasaFondeoMensual = Math.pow(
        1 + tasaFondeoAnual,
        datos.diasPeriodo / 360
    ) - 1;

    console.log("tasaFondeoMensual:", tasaFondeoMensual);

    const tasaFondeoDiaria = Math.pow(
        1 + tasaFondeoAnual,
        1 / 360
    ) - 1;
    console.log("tasaFondeoDiaria:", tasaFondeoDiaria);


    //Encaje Anual
    const tasaEncajeAnual = tasaFondeoAnual/(1-tasaEncaje)-tasaFondeoAnual;
    console.log("tasaEncajeAnual:", tasaEncajeAnual);

    // FSD Anual
    const FSDanual = tasaFondeoAnual/(1-FSD)-tasaFondeoAnual;
    console.log("FSDanual:", FSDanual);

    //Encaje Mes
    const tasaEncajeMes =
        Math.pow(
           1 + tasaEncajeAnual,
            datos.diasPeriodo / 360
        ) - 1;
    
    console.log("tasaEncajeMes:", tasaEncajeMes);

    const tasaFSDMes =
        Math.pow(
            1 + FSDanual,
            datos.diasPeriodo / 360
        ) - 1;
    console.log("tasaFSDMes:", tasaFSDMes);

    return {
        tasaFondeoAnual,
        tasaFondeoMensual,
        tasaFondeoDiaria,

        tasaEncaje,
        FSD,
        FSDanual,
        
        tasaEncajeAnual,
        tasaEncajeMes,
        tasaFSDMes,
    
        tasaRetornoCapital: 0
    };
}

/////////////////////////////
//MOSTRAR FONDEO
/////////////////////////////
function mostrarFondeo() {

    const datos = {
        cuotas: Number(
            document.getElementById("cuotas").value
        ),

        diasPeriodo: Number(
            document.getElementById("periodo").value
        )
    };

    const fondeo =
        obtenerTasaFondeo(datos);

    if (!fondeo) {

        document.getElementById(
            "resultadoFondeo"
        ).textContent = "0.00%";

        return;
    }

    document.getElementById(
        "resultadoFondeo"
    ).textContent =
        formatoPorcentaje(
            fondeo.tasaFondeoAnual
        );
}
// ------------------------------------------
// Calcular Flujo de Fondeo
// ------------------------------------------

function calcularFlujoFondeo(cronograma2) {

    let sumaTotalFondeo = 0;
    let sumaTotalFSD = 0;
    let sumaTotalEncaje = 0;
    let sumaTotalVPRWA = 0;
   
    for (const item of cronograma2) {
   
     sumaTotalFondeo += item.costoFondeo;
   
     sumaTotalFSD += item.MontoFSD;
   
     sumaTotalEncaje += item.montoEncaje;
   
     sumaTotalVPRWA += item.VPRWA;
   
    }
   
    const costoFinanciero =
     sumaTotalFondeo +
     sumaTotalFSD +
     sumaTotalEncaje;

    
    const consumoCapital =
     sumaTotalVPRWA * 
     (0.10 / 12 )
   
    console.log("Suma Fondeo:", sumaTotalFondeo);
    console.log("Suma FSD:", sumaTotalFSD);
    console.log("Suma Encaje:", sumaTotalEncaje);
    console.log("Suma VPRWA:", sumaTotalVPRWA);
    console.log("Costo Financiero:", costoFinanciero);
   
    return {
     sumaTotalFondeo,
     sumaTotalFSD,
     sumaTotalEncaje,
     sumaTotalVPRWA,
     costoFinanciero,
     consumoCapital 


    };
   
   }
// ------------------------------------------
// Calcular flujo de crédito
// ------------------------------------------

function calcularFlujoCredito(
    datos
) {

    const TEM = datos.tasa/100
    console.log("TEM:", TEM);
    
    const TEA =
        Math.pow(
            1 + TEM,
            12
        ) - 1;
    console.log("TEA:", TEA);

    const TED =
        Math.pow(
            1 + TEA,
            1 / 360
        ) - 1;
    console.log("TED:", TED);

    const monto = Number(
        document.getElementById("monto").value
    );
    
    const rango = obtenerRangoDesembolso(monto);
    
    console.log("rango:", rango);
    console.log("rango:", rango.cCodRanDes);
    console.log("rango_nMonMinDes:", rango.nMonMinDes);
    console.log("rango_nMonMaxDes:", rango.nMonMaxDes);
    
    let codigoRangoAnterior;
    if (rango.nOrdDesemb === 1) {

        codigoRangoAnterior = "r_0";
    
    } else {
    
        codigoRangoAnterior =
            `r_${rango.nOrdDesemb - 1}`;
    
    }
    console.log("codigoRangoAnterior:", codigoRangoAnterior);

    //Carga de tipocredito para costo operativo
    const codTipoCredito = tipoCredito.value;

    const codProducto = producto.value;

    const codSubProducto = subProducto.value;
    
    const claveCostoOperativo =
    `002|${codTipoCredito}|${codProducto}|${codSubProducto}|${rango.cCodRanDes}`;

    //costo operativo
    const costoOperativo =
    costosOperativos.find(
        item =>
            item.cDefiniRan ===
            claveCostoOperativo
    );

    console.log("Costo Operativo:", costoOperativo);
    console.log("Costo Operativo_nCosRanFin:", costoOperativo.nCosRanFin);

    const claveCostoOpertivoAnterior = 
    `002|${codTipoCredito}|${codProducto}|${codSubProducto}|${codigoRangoAnterior}`;
    
     //costo operativo anterior
     const costoOperativoAnterior =
     costosOperativos.find(
         item =>
             item.cDefiniRan ===
             claveCostoOpertivoAnterior
     );
 
     console.log("Costo Operativo Anteior:", costoOperativoAnterior??0);
     console.log("Costo Operativo Anteior_nCosRanFin:", costoOperativoAnterior?.nCosRanFin??0);



    const DifMontoRango = monto - rango.nMonMinDes
    console.log("DifMontoRango:", DifMontoRango);
    
    const totalRango = rango.nMonMaxDes - rango.nMonMinDes
    console.log("totalRango:", totalRango);
    

    //Factor Plazo Costo
    const plazoTotalDias = datos.cuotas * datos.diasPeriodo;

    const plazoAnios = (plazoTotalDias) / 360;

    console.log( "plazoAnios:", plazoAnios);

    const factor = parametrosCostoOperativo.find(item =>

        plazoAnios >= item.nRanMinimo &&
        plazoAnios <= item.nRanMaximo

    );

    console.log("factor encontrado:", factor);

    const factorPlazoCosto = factor?.nValRatCon ?? 1;

    console.log("factorPlazoCosto:", factorPlazoCosto); 


    // factorProrrateoRango --
    const factorProrrateoRango = totalRango <= 0
        ? 1
        : DifMontoRango / totalRango;

    console.log("factorProrrateoRango:", factorProrrateoRango);

    // LimiteFactorPlazo
    const LimiteFactorPlazo = 2.5;
    console.log ("LimiteFactorPlazo",LimiteFactorPlazo)

    // FFPlazoPorc 
    const FFPlazoPorc = 1 - ((LimiteFactorPlazo - plazoAnios)/LimiteFactorPlazo) ; 
    console.log ("FFPlazoPorc", FFPlazoPorc)

    // NuevoFactorPlazo
   const NuevoFactorPlazo  = Math.max(1, Math.min(plazoAnios, LimiteFactorPlazo));
   console.log ("NuevoFactorPlazo", NuevoFactorPlazo)

   //Costo Interango
   const costoInterango = (costoOperativo.nCosRanFin - (costoOperativoAnterior?.nCosRanFin ?? 0 ))*(1 - factorProrrateoRango)
   console.log("Costo Interango", costoInterango )
   
   // CostoOperativoTotal
    const CostoOperativoTotal = monto < rango.nMonMaxDes
    ? (costoOperativo.nCosRanFin - costoInterango) * NuevoFactorPlazo * factorPlazoCosto
    : costoOperativo.nCosRanFin * NuevoFactorPlazo;
    console.log("CostoOperativoTotal", CostoOperativoTotal )

   



    return {

        TEA,

        TEM,

        TED,

        costoOperativo,

        CostoOperativoTotal,

        DifMontoRango,

        totalRango,

        factorPlazoCosto,

        factorProrrateoRango,

        LimiteFactorPlazo,
        FFPlazoPorc,
        NuevoFactorPlazo,
        

    };
}

// ------------------------------------------
// Calcular costo de Riesgo
// ------------------------------------------
function calcularCostoRiesgo (datos){

    const Perfil =
    document.getElementById("Perfil").value;

    const rangoCuotas = obtenerRangoCuotas(
        datos.tipoCredito,
        Perfil,
        datos.cuotas
    );
    console.log("tipoCredito:", datos.tipoCredito);
    console.log("Perfil:", Perfil);
    console.log("Cuotas:", datos.cuotas);
    console.log("RangoCuotas:", rangoCuotas);

    const costoRiesgoCalculado = datos.monto * (datos.cuotas / 12) *
    (rangoCuotas?.nValCosRie ?? 0);

    console.log("Costo de Riesgo:",costoRiesgoCalculado); 

    return {
    costoRiesgo: costoRiesgoCalculado
     };

    
}

// ------------------------------------------
// OBTENER UTILIDAD OBJETIVO
// ------------------------------------------

function obtenerUtilidadObjetivo(datos) {

    const zonaCredito = 29;
   
    const codTipoCredito =
     document.getElementById("tipoCredito").value;
   
    const codProducto =
     document.getElementById("tipoProducto").value;
   
    const codSubProducto =
     document.getElementById("subProducto").value;
   
    const codGarantia =
     document.getElementById("garantia").value;
   
    const rango =
     obtenerRangoDesembolso(datos.monto);
   
    if (!rango) {
     throw new Error(
      "No se encontró rango de desembolso"
     );
    }
   
    if (!Array.isArray(utilidadObjetivoData) ||
        utilidadObjetivoData.length === 0) {
     throw new Error(
      "La tabla de utilidad objetivo está vacía"
     );
    }
   
    // Buscar registros que coincidan
    const coincidencias = utilidadObjetivoData.filter(item =>
   
     Number(item.nCodZonCre) === zonaCredito &&
   
     Number(item.cCodTipCre) === Number(codTipoCredito) &&
   
     Number(item.cCodProduc) === Number(codProducto) &&
   
     Number(item.cCodSubPro) === Number(codSubProducto) &&
   
     String(item.cCodGarAnt).trim() ===
     String(codGarantia).trim() &&
   
     String(item.cCodRanDes).trim() ===
     String(rango.cCodRanDes).trim() &&
   
     Number(item.lEstRegist) === 1
   
    );
   
    console.log("=== BÚSQUEDA UTILIDAD OBJETIVO ===");
   
    console.log("Zona:", zonaCredito);
    console.log("Tipo crédito:", codTipoCredito);
    console.log("Producto:", codProducto);
    console.log("Subproducto:", codSubProducto);
    console.log("Garantía:", codGarantia);
    console.log("Rango:", rango.cCodRanDes);
   
    console.log(
     "Coincidencias encontradas:",
     coincidencias.length
    );
   
    if (coincidencias.length === 0) {
     throw new Error(
      "No se encontró utilidad objetivo para los parámetros seleccionados"
     );
    }
   
    if (coincidencias.length > 1) {
     throw new Error(
      "Se encontraron varias utilidades objetivo para la misma combinación"
     );
    }
   
    const utilidadObjetivo =
     Number(coincidencias[0].nRentabCre);
   
    if (!Number.isFinite(utilidadObjetivo)) {
     throw new Error(
      "La utilidad objetivo encontrada no es válida"
     );
    }
   
    console.log(
     "UTILIDAD OBJETIVO:",
     utilidadObjetivo
    );
   
    return utilidadObjetivo;
   }


// ------------------------------------------
// Calcular resultados
// ------------------------------------------

function calcularResultados(
    datos,
    flujoFondeo,
    flujoCredito,
    riesgo,
    cronograma
   ) {
   
    const costoFinanciero =
     flujoFondeo.costoFinanciero;
    
    console.log("//costoFinanciero", costoFinanciero)
   
    const costoOperativo =
     flujoCredito.CostoOperativoTotal;
     console.log("//costoOperativo", costoOperativo)

    const costoRiesgo =
     riesgo.costoRiesgo;
   
    const ingresoFinanciero =
     cronograma.reduce(
      (suma, item) => suma + item.vpInteres,
      0
     );
     console.log("//ingresoFinanciero", ingresoFinanciero)
    
   
    const utilidad =
     ingresoFinanciero -
     costoFinanciero -
     costoOperativo -
     costoRiesgo;
     console.log("//utilidad", utilidad)  
    
   
    const consumoCapital =
     flujoFondeo.consumoCapital;
     console.log("//consumoCapital", consumoCapital) 

    const rentabilidadOperativa =
     consumoCapital > 0
      ? utilidad / (consumoCapital * 10)
      : 0;
    
    console.log("//rentabilidadOperativa", rentabilidadOperativa)

    const utilidadObjetivo =
     obtenerUtilidadObjetivo(datos);
    
    console.log("//utilidadObjetivo", utilidadObjetivo)

    const RORAC =
     consumoCapital > 0
      ? utilidad / consumoCapital
      : 0;
   
    const diferencia =
     rentabilidadOperativa - utilidadObjetivo;
     console.log("//diferencia", diferencia)
   
    const aprobado =
     diferencia >= 0;
   
    return {
     costoFinanciero,
     costoOperativo,
     costoRiesgo,
     ingresoFinanciero,
     utilidad,
     consumoCapital,
     rentabilidadOperativa,
     utilidadObjetivo,
     RORAC,
     diferencia,
     aprobado
    };
   }


// ------------------------------------------
// Mostrar flujo en pantalla
// ------------------------------------------

function mostrarFlujo(flujo) {

    console.log(
        "mostrarFlujo",
        flujo.length
    );
    
    const tabla =
        document.getElementById(
            "tablaFlujo1"
        );


    tabla.innerHTML = "";


    flujo.forEach(item => {

        const fila =
            document.createElement("tr");

            fila.innerHTML = `

            <td>${item.cuota}</td>
            <td>${item.fechaPago}</td>
            <td>${formatoNumero(item.saldo)}</td>   
            <td>${formatoNumero(item.capital)}</td>
            <td>${formatoNumero(item.frc)}</td>
            <td>${formatoNumero(item.interes)}</td>
            <td>${formatoNumero(item.cuotaTotal)}</td>
            <td>${formatoNumero(item.vpInteres)}</td>
            
            `;


        tabla.appendChild(fila);
    });
}

function mostrarFlujo2(flujo) {

    console.log(
        "mostrarFlujo",
        flujo.length
    );
    
    const tabla =
        document.getElementById(
            "tablaFlujo2"
        );


    tabla.innerHTML = "";


    flujo.forEach(item => {

        const fila =
            document.createElement("tr");

        fila.innerHTML = `

            <td>${item.cuota}</td>

            <td>${item.fechaPago}</td>

            <td>${formatoNumero(item.saldo)}</td>   

            <td>${formatoNumero(item.capital)}</td>

            <td>${formatoNumero(item.frc)}</td>

            <td>${formatoNumero(item.interes)}</td>

            <td>${formatoNumero(item.cuotaTotal)}</td>

            <td>${formatoNumero(item.costoFondeo)}</td> 

            <td>${formatoNumero(item.montoEncaje)}</td> 

            <td>${formatoNumero(item.MontoFSD)}</td> 

            <td>${formatoNumero(item.VPRWA)}</td> 
        `;


        tabla.appendChild(fila);
    });
}


// ------------------------------------------
// Mostrar resultados
// ------------------------------------------

function mostrarResultados(
    fondeo,
    credito,
    resultados
) {

    document.getElementById(
        "resultadoFondeo"
    ).textContent =
        formatoPorcentaje(
            fondeo.tasaFondeoAnual
        );


    document.getElementById(
        "resultadoTEA"
    ).textContent =
        formatoPorcentaje(
            credito.TEA
        );


    document.getElementById(
        "resultadoTEM"
    ).textContent =
        formatoPorcentaje(
            credito.TEM
        );


    document.getElementById(
        "resultadoCostoFinanciero"
    ).textContent =
        formatoNumero(
            resultados.costoFinanciero
        );


    document.getElementById(
        "resultadoCostoOperativo"
    ).textContent =
        formatoNumero(
            resultados.costoOperativo
        );


    document.getElementById(
        "resultadoUtilidad"
    ).textContent =
        formatoNumero(
            resultados.utilidad
        );


    document.getElementById(
        "resultadoRORAC"
    ).textContent =
        formatoPorcentaje(
            resultados.RORAC
        );


    const estado =
        document.getElementById(
            "resultadoEstado"
        );


    if (resultados.aprobado) {

        estado.textContent =
            "APROBADO";

        estado.style.color =
            "#198754";

    } else {

        estado.textContent =
            "RECHAZADO";

        estado.style.color =
            "#dc3545";
    }
}


// ------------------------------------------
// BOTÓN CALCULAR
// ------------------------------------------

document
    .getElementById("btnCalcular")
    .addEventListener(
        "click",
        function () {

            try {

                // Obtener datos

                const datos = {

                    monto:
                        Number(
                            document.getElementById(
                                "monto"
                            ).value
                        ),

                    cuotas:
                        Number(
                            document.getElementById(
                                "cuotas"
                            ).value
                        ),

                    diasPeriodo:
                        Number(
                            document.getElementById(
                                "periodo"
                            ).value
                        ),

                    tasa:
                        Number(
                            document.getElementById(
                                "tasa"
                            ).value
                        ),

                    tipoCredito:
                        document.getElementById(
                            "tipoCredito"
                        ).value,

                    subProducto:
                        document.getElementById(
                            "subProducto"
                        ).value,

                    moneda:
                        document.getElementById(
                            "moneda"
                        ).value,

                    fechaDesembolso:
                        document.getElementById(
                            "fecha"
                        ).value,

                    fechaPrimeraCuota:
                        document.getElementById(
                            "fechaPrimeraCuota"
                        ).value,
                };


                // Validación

                if (
                    datos.monto <= 0 ||
                    datos.cuotas <= 0 ||
                    datos.tasa < 0
                ) {

                    alert(
                        "Ingrese correctamente los datos de la solicitud."
                    );

                    return;
                }


            // 1. Obtener tasas de fondeo
            const fondeo =
            obtenerTasaFondeo(datos);

            if (!fondeo) {
            throw new Error("No se encontraron tasas de fondeo");
            }

            // 2. Calcular flujo del crédito
            const flujoCredito =
            calcularFlujoCredito(datos);

            // 3. Generar cronograma activo
            const cronograma =
            generarCronogramaCredito(
            datos,
            flujoCredito.TED,
            fondeo.tasaFondeoAnual
            );

            // 4. Generar cronograma pasivo
            const cronograma2 =
            generarCronogramaCredito2(
            datos,
            fondeo.tasaFondeoDiaria,
            fondeo.tasaFondeoAnual,
            fondeo.tasaEncajeMes,
            fondeo.tasaFSDMes
            );

            // 5. Calcular costos financieros
            const flujoFondeo =
            calcularFlujoFondeo(cronograma2);

            // 6. Mostrar cronogramas
            mostrarFlujo(cronograma);
            mostrarFlujo2(cronograma2);

            console.log("Cronograma activo 1:", cronograma);
            console.log("Cronograma pasivo 2:", cronograma2);
            console.log("Flujo fondeo:", flujoFondeo);
            
            const riesgo =
                calcularCostoRiesgo(datos);
            
            const resultados =
                calcularResultados(
                    datos,
                    flujoFondeo,
                    flujoCredito,
                    riesgo,
                    cronograma
                );
            
            mostrarResultados(
                fondeo,
                flujoCredito,
                resultados
            );

            }
            catch (error) {

                console.error(error);

                alert(
                    "Ocurrió un error al realizar el cálculo."
                );
            }
        }
    );


    console.log("JS cargado correctamente");


