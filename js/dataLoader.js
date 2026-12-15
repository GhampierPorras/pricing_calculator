// ==========================================
// CARGADORES DE DATOS JSON
// ==========================================

/**
 * Fetches and parses a JSON file from the given path.
 * @param {string} path
 * @returns {Promise<any>}
 */
async function fetchJson(path) {
    const response = await fetch(path);
    if (!response.ok) {
        throw new Error(`Error al cargar ${path}: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

/**
 * Carga un archivo JSON de tipo lista y registra la cantidad de elementos.
 * @param {string} path
 * @param {string} label
 * @returns {Promise<Array>}
 */
async function cargarListaJson(path, label) {
    const data = await fetchJson(path);
    console.log(label, data.length);
    return data;
}

/**
 * Carga las curvas de fondeo indexadas por proceso y moneda.
 * @returns {Promise<Map<string, object>>}
 */
export async function cargarCurvas() {
    const curvas = await fetchJson("./data/curva.json");
    const curvasMap = new Map();

    curvas.forEach(curva => {
        const key = `${curva.cCodProces}_${curva.cCodTipMon}`;
        curvasMap.set(key, curva);
    });

    console.log(`Curvas cargadas: ${curvasMap.size}`);
    return curvasMap;
}

/**
 * Carga la tabla de mantenimiento de rangos de desembolso.
 * @returns {Promise<Array>}
 */
export function cargarTablaMantenimiento() {
    return cargarListaJson("./data/tablaMantenimiento.json", "tabla mantenimiento:");
}

/**
 * Carga la tabla de costos operativos.
 * @returns {Promise<Array>}
 */
export function cargarCostosOperativos() {
    return cargarListaJson("./data/costoOperativo.json", "Costos Operativos:");
}

/**
 * Carga los parámetros de costo operativo.
 * @returns {Promise<Array>}
 */
export function cargarParametrosCostoOperativo() {
    return cargarListaJson("./data/parametrosCostoOperativo.json", "Parámetros Operativos:");
}

/**
 * Carga el catálogo de tipos de crédito, productos y subproductos.
 * Si el archivo no existe o es inválido, devuelve un objeto vacío.
 * @returns {Promise<object>}
 */
export async function cargarCatalogo() {
    try {
        const data = await fetchJson("./data/catalogo.json");
        return data && typeof data === "object" ? data : {};
    } catch (error) {
        console.warn("No se pudo cargar el catálogo:", error);
        return {};
    }
}

/**
 * Carga los valores por defecto del formulario.
 * Si el archivo no existe o es inválido, devuelve un objeto vacío.
 * @returns {Promise<object>}
 */
export async function cargarValoresPorDefecto() {
    try {
        const data = await fetchJson("./data/valoresPorDefecto.json");
        return data && typeof data === "object" ? data : {};
    } catch (error) {
        console.warn("No se pudieron cargar los valores por defecto:", error);
        return {};
    }
}

/**
 * Carga la tabla de costo de riesgo.
 * @returns {Promise<Array>}
 */
export function cargarCostoRiesgo() {
    return cargarListaJson("./data/costoRiesgo.json", "Costo Riesgo:");
}

/**
 * Carga la tabla de utilidad objetivo.
 * @returns {Promise<Array>}
 */
 export function cargarUtilidadObjetivo() {
    return cargarListaJson(
     "./data/UtilidadObjetivo.json",
     "Utilidad Objetivo:"
    );
   }
