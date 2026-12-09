/////////////////////////////////////////////////////////////////
/// CRONOGRAMA
//////////////////////////////////////////////////////////////////

export function generarCronogramaCredito(
    datos,
    TED,
    TEM
) {

    const flujo = [];

    let sumaFRC = 0;

    for (
        let i = 1;
        i <= datos.cuotas;
        i++
    ) {

        const diasAcumulados =
            i * datos.diasPeriodo;

        const frc =
            1 /
            Math.pow(
                1 + TED,
                diasAcumulados
            );

        sumaFRC += frc;
    }

    const cuota =
        datos.monto /
        sumaFRC;

    let saldo =
        datos.monto;

    for (
        let i = 1;
        i <= datos.cuotas;
        i++
    ) {

        const diasAcumulados =
            i * datos.diasPeriodo;

        const frc =
            1 /
            Math.pow(
                1 + TED,
                diasAcumulados
            );

        const interes =
            (Math.pow(1 + TED, datos.diasPeriodo) - 1) *
            saldo;

        const capital =
            cuota - interes;

        const vpInteres =
            interes * frc;

        flujo.push({

                cuota: i,
                saldo,
                capital,
                frc,
                interes,
                cuotaTotal: cuota,
                vpInteres

        });

        saldo -= capital;
    }

    return flujo;

}
