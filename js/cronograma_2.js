/////////////////////////////////////////////////////////////////
/// CRONOGRAMA
//////////////////////////////////////////////////////////////////

const MS_POR_DIA = 24 * 60 * 60 * 1000;

// Convierte "YYYY-MM-DD" en una fecha local (sin desfase por UTC).
function parsearFecha(texto) {

    const [anio, mes, dia] =
        String(texto ?? "").split("-").map(Number);

    if (!anio || !mes || !dia) {
        return null;
    }

    return new Date(anio, mes - 1, dia);
}

// Suma meses respetando fin de mes (31/01 + 1 mes = 28/02 o 29/02).
function sumarMeses(fecha, meses) {

    const anio = fecha.getFullYear();
    const mes = fecha.getMonth() + meses;
    const dia = fecha.getDate();

    const ultimoDiaMes =
        new Date(anio, mes + 1, 0).getDate();

    return new Date(
        anio,
        mes,
        Math.min(dia, ultimoDiaMes)
    );
}

function diasEntre(desde, hasta) {

    // Date.UTC evita errores por cambios de horario.
    const a = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate());
    const b = Date.UTC(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());

    return Math.round((b - a) / MS_POR_DIA);
}

function formatearFecha(fecha) {

    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");

    return `${anio}-${mes}-${dia}`;
}

// ------------------------------------------
// Cronograma de fechas
// periodicidad (meses) = diasPeriodo / 30
// ------------------------------------------

export function generarCronogramaFechas(
    fechaDesembolso,
    fechaPrimeraCuota,
    diasPeriodo,
    cuotas
) {

    const inicio = parsearFecha(fechaDesembolso);

    if (!inicio) {
        throw new Error(
            `Fecha de desembolso inválida: "${fechaDesembolso}"`
        );
    }

    const periodicidad = diasPeriodo / 30;

    // Si no se indica la primera cuota, las fechas se cuentan
    // desde el desembolso (primera cuota = desembolso + 1 periodo).
    const primeraCuota =
        fechaPrimeraCuota
            ? parsearFecha(fechaPrimeraCuota)
            : sumarMeses(inicio, periodicidad);

    const fechaBase =
        fechaPrimeraCuota ? primeraCuota : inicio;

    const desfase =
        fechaPrimeraCuota ? 1 : 0;

    if (!primeraCuota) {
        throw new Error(
            `Fecha de primera cuota inválida: "${fechaPrimeraCuota}"`
        );
    }

    if (primeraCuota <= inicio) {
        throw new Error(
            "La fecha de la primera cuota debe ser posterior a la fecha de desembolso."
        );
    }

    const fechas = [];

    let fechaAnterior = inicio;

    for (let i = 1; i <= cuotas; i++) {

        // Todas las cuotas toman el día de pago de la primera cuota.
        const fechaPago =
            sumarMeses(fechaBase, (i - desfase) * periodicidad);

        fechas.push({
            cuota: i,
            fechaPago: formatearFecha(fechaPago),
            diasPeriodo: diasEntre(fechaAnterior, fechaPago),
            diasAcumulados: diasEntre(inicio, fechaPago)
        });

        fechaAnterior = fechaPago;
    }

    return fechas;
}

// ------------------------------------------
// Cronograma del crédito
// ------------------------------------------

export function generarCronogramaCredito2(
 datos,
 tasaFondeoDiaria,
 tasaFondeoAnual,
 tasaEncajeMes,
 tasaFSDMes
) {

    const fechas =
        generarCronogramaFechas(
            datos.fechaDesembolso,
            datos.fechaPrimeraCuota,
            datos.diasPeriodo,
            datos.cuotas
        );

    const frcs =
        fechas.map(item =>
            1 /
            Math.pow(
                1 + tasaFondeoDiaria,
                item.diasAcumulados
            )
        );

    const sumaFRC =
        frcs.reduce((suma, frc) => suma + frc, 0);

    console.log('suma FRC:', sumaFRC);

    const cuota =
        datos.monto /
        sumaFRC;

    let saldo =
        datos.monto;

    return fechas.map((item, indice) => {

        const frc = frcs[indice];

        const interes =
            (Math.pow(1 + tasaFondeoDiaria, item.diasPeriodo) - 1) *
            saldo;

        const capital =
            cuota - interes;

        const costoFondeo =
            interes /
            Math.pow(
                1 + (tasaFondeoAnual ?? 0),
                item.diasAcumulados / 360
            );

            const fechaCuota = parsearFecha(item.fechaPago);

            const diasMesCuota = new Date(
             fechaCuota.getFullYear(),
             fechaCuota.getMonth() + 1,
             0
            ).getDate();
            
            const montoEncaje =
             saldo *
             (
              Math.pow(
               1 + tasaEncajeMes,
               diasMesCuota / item.diasPeriodo
              ) - 1
             );
        
             const MontoFSD =
             saldo *
             (
              Math.pow(
               1 + tasaFSDMes,
               diasMesCuota / item.diasPeriodo
              ) - 1
             );

            const VPRWA =
                    saldo /
                    Math.pow(
                    1 + tasaFondeoAnual,
                    item.diasAcumulados / 360
            );  
            

            const fila = {
                cuota: item.cuota,
                fechaPago: item.fechaPago,
                diasPeriodo: item.diasPeriodo,
                saldo,
                capital,
                frc,
                interes,
                cuotaTotal: cuota,
                costoFondeo,
                montoEncaje,
                MontoFSD,
                VPRWA,
                diasAcumulados: item.diasAcumulados
            };

        saldo -= capital;

        return fila;
    });
}

