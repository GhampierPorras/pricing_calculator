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
    cargarValoresPorDefecto
} from "./dataLoader.js";
import { generarCronogramaCredito } from "./cronograma.js";

let curvasMap = new Map();
let tablaMantenimiento = [];
let costosOperativos = [];
let parametrosCostoOperativo = [];
let costoRiesgo = [];
let catalogo = {};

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
        catalogo
    ] = await Promise.all([
        cargarCurvas(),
        cargarTablaMantenimiento(),
        cargarCostosOperativos(),
        cargarParametrosCostoOperativo(),
        cargarCostoRiesgo(),
        cargarCatalogo()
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
// Equivalente a ObtenerValorFondeo()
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

function obtenerValorFondeo(datos) {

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

    //const tasaEncaje = Number(curva.nValTasEnc)/100;
        
    //console.log(
    //    "Valor Encaje:",
    //     tasaEncaje
    //);

    return{
        valorFondeo,
        tasaEncaje : Number(curva.nValTasEnc)/100,
        FSD : Number(curva.nValTasFon)/100,
        plazoTotalDias,
        //tasaEncaje
    };
        
   
    //tasaEncaje
    //};
}



// ------------------------------------------
// Calcular Tasa de Fondeo
// ------------------------------------------

function obtenerTasaFondeo(datos) {

    const resultado =
    obtenerValorFondeo(datos);

    if (!resultado) {
        return null;
    }

    const valorFondeo =
    resultado.valorFondeo;

    const tasaEncaje =
    resultado.tasaEncaje;

    const FSD =
    resultado.FSD;

    console.log("valorFondeo:", valorFondeo);
    console.log("tasaEncaje:", tasaEncaje);
    console.log("FSD:", FSD);


    const tasaFondeo = Math.pow(
        1 + valorFondeo,
        datos.diasPeriodo / 360
    ) - 1;

    console.log("tasaFondeoMensual:", tasaFondeo);

    const tasaFondeoDiaria = Math.pow(
        1 + valorFondeo,
        1 / 360
    ) - 1;
    console.log("tasaFondeoDiaria:", tasaFondeoDiaria);


    //Encaje Anual
    const tasaEncajeAnual = valorFondeo/(1-tasaEncaje)-valorFondeo;
    console.log("tasaEncajeAnual:", tasaEncajeAnual);

    // FSD Anual
    const FSDanual = valorFondeo/(1-FSD)-valorFondeo;
    console.log("FSDanual:", FSDanual);
    //console.log(
    //"tasaEncaje:",tasaEncaje);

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
        tasaFondeoAnual: valorFondeo,
        tasaFondeoMes: tasaFondeo,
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

function calcularFlujoFondeo(datos, fondeo) {

    const flujo = [];

    let capitalCredito = datos.monto;

    let numeroDiasAnterior = 0;

    let sumaFRC = 0;

    for (
        let i = 1;
        i <= datos.cuotas;
        i++
    ) {

        const diasAcumulados =
            i * datos.diasPeriodo;


        const FRC =
            1 /
            Math.pow(
                1 + fondeo.tasaFondeoDiaria,
                diasAcumulados
            );


        const interesCredito =
            capitalCredito *
            (
                Math.pow(
                    1 + fondeo.tasaFondeoMes,
                    datos.diasPeriodo / datos.diasPeriodo
                ) - 1
            );


        sumaFRC += FRC;


        flujo.push({

            cuota: i,

            dias: datos.diasPeriodo,

            diasAcumulados,

            FRC,

            interes: interesCredito,

            capital: 0,

            saldo: 0,

            montoEncaje: 0,

            montoFSD: 0,

            RWA: 0,

            valorPresenteRWA: 0,

            montoFondeo: 0
        });

        numeroDiasAnterior =
            diasAcumulados;
    }


    // Segunda pasada para calcular
    // capital y demás componentes.

    capitalCredito = datos.monto;

    let sumaTotalEncaje = 0;
    let sumaTotalFSD = 0;
    let sumaTotalFondeo = 0;
    let sumaConsumoCapital = 0;


    for (const item of flujo) {

        const cuota =
            datos.monto / sumaFRC;


        const capital =
            cuota - item.interes;


        item.cuota = cuota;

        item.capital = capital;


        const montoEncaje =
            capitalCredito *
            (
                Math.pow(
                    1 + fondeo.tasaEncajeMes,
                    item.dias / datos.diasPeriodo
                ) - 1
            );


        const montoFSD =
            capitalCredito *
            (
                Math.pow(
                    1 + fondeo.tasaFSDMes,
                    item.dias / datos.diasPeriodo
                ) - 1
            );


        const RWA =
            capitalCredito *
            fondeo.tasaRetornoCapital;


        const valorPresenteRWA =
            RWA /
            Math.pow(
                1 + fondeo.tasaFondeoMes,
                item.diasAcumulados / 360
            );


        const montoFondeo =
            item.interes /
            Math.pow(
                1 + fondeo.tasaFondeoAnual,
                item.diasAcumulados / 360
            );


        capitalCredito -= capital;


        item.saldo = capitalCredito;

        item.montoEncaje = montoEncaje;

        item.montoFSD = montoFSD;

        item.RWA = RWA;

        item.valorPresenteRWA =
            valorPresenteRWA;

        item.montoFondeo =
            montoFondeo;


        sumaTotalEncaje += montoEncaje;

        sumaTotalFSD += montoFSD;

        sumaTotalFondeo += montoFondeo;

        sumaConsumoCapital +=
            valorPresenteRWA;
    }


    const costoFinanciero =
        sumaTotalEncaje +
        sumaTotalFSD +
        sumaTotalFondeo;


    const factorConsumoCapital =
        0.1 *
        sumaConsumoCapital /
        12;


    return {

        flujo,

        sumaFRC,

        sumaTotalEncaje,

        sumaTotalFSD,

        sumaTotalFondeo,

        sumaConsumoCapital,

        costoFinanciero,

        factorConsumoCapital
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
// Calcular resultados
// ------------------------------------------

function calcularResultados(
    datos,
    fondeo,
    flujoCredito,
    riesgo
) {

    const costoFinanciero =
        fondeo.costoFinanciero;


    // Valor provisional.
    // Luego lo reemplazaremos por
    // el cálculo exacto de tu C#.

    const costoOperativo =
    flujoCredito.costoOperativo.nCosRanFin;


    const costoRiesgo =
        riesgo.costoRiesgo;


    const costoTotal =
        costoFinanciero +
        costoOperativo +
        costoRiesgo;


    const ingresoFinanciero =
        flujoCredito.sumaIntereses;


    const utilidad =
        ingresoFinanciero -
        costoTotal;


    const consumoCapital =
        fondeo.factorConsumoCapital;


    let RORAC = 0;

    if (consumoCapital > 0) {

        RORAC =
            utilidad /
            consumoCapital;
    }


    const utilidadObjetivo =
        0.10;


    const diferencia =
        RORAC -
        utilidadObjetivo;


    const aprobado =
        diferencia > 0;


    return {

        costoFinanciero,

        costoOperativo,

        costoRiesgo,

        costoTotal,

        ingresoFinanciero,

        utilidad,

        consumoCapital,

        RORAC,

        utilidadObjetivo,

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
        // fila.innerHTML = `

        //     <td>${item.Saldo}</td>

        //     <td>${item.Capital}</td>

        //     <td>${formatoNumero(item.Factor_FRC)}</td>

        //     <td>${formatoNumero(item.Interes)}</td>

        //     <td>${formatoNumero(item.cuota)}</td>

        //     <td>${formatoNumero(item.Costo_Fondeo)}</td> 

        //     <td>${formatoNumero(item.Monto_Encaje)}</td> 

        //     <td>${formatoNumero(item.Monto_FSD)}</td> 

        //     <td>${formatoNumero(item.RWA)}</td> 

        //     <td>${formatoNumero(item.VP_RWA)}</td> 
        // `;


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


                const fondeo =
                obtenerTasaFondeo(datos);
            
            const flujoFondeo =
                calcularFlujoFondeo(
                    datos,
                    fondeo
                );
            
            const flujoCredito =
                calcularFlujoCredito(
                    datos
                );
            
            const cronograma =
                generarCronogramaCredito(
                    datos,
                    flujoCredito.TED,
                    fondeo.tasaFondeoAnual
                );
            
            mostrarFlujo(cronograma);
            console.log("cronograma:", cronograma);
            
            const riesgo =
                calcularCostoRiesgo(datos);
            
            const resultados =
                calcularResultados(
                    datos,
                    fondeo,
                    flujoCredito,
                    riesgo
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

