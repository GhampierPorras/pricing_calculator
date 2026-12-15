// ==========================================
// Proceso principal de Electron
// Empaqueta la web estática como aplicación de escritorio para Windows.
// ==========================================

const { app, BrowserWindow, Menu, protocol, net, shell, dialog } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const APP_NAME = "Calculadora de Pricing";
const SCHEME = "app";
const HOST = "local";
const ROOT = path.join(__dirname, "..");
const START_URL = `${SCHEME}://${HOST}/index.html`;

// Windows: agrupa la app en la barra de tareas y en las notificaciones
app.setAppUserModelId("pe.demo.calculadora-pricing");
app.setName(APP_NAME);

// Esquema propio (app://) para que fetch() de /data/*.json y los módulos ES
// funcionen igual que con un servidor local (file:// los bloquea por CORS).
protocol.registerSchemesAsPrivileged([
    {
        scheme: SCHEME,
        privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
    }
]);

function registrarProtocolo() {
    protocol.handle(SCHEME, (request) => {
        const { pathname } = new URL(request.url);
        const relativo = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
        const archivo = path.normalize(path.join(ROOT, relativo));

        // Evita salir de la carpeta de la aplicación (path traversal)
        if (archivo !== ROOT && !archivo.startsWith(ROOT + path.sep)) {
            return new Response("Prohibido", { status: 403 });
        }

        return net.fetch(pathToFileURL(archivo).toString());
    });
}


// ------------------------------------------
// VENTANA
// ------------------------------------------

let ventana = null;

function crearVentana() {
    ventana = new BrowserWindow({
        title: APP_NAME,
        width: 1440,
        height: 900,
        minWidth: 1024,
        minHeight: 680,
        show: false,
        backgroundColor: "#f7f3f3",
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            spellcheck: false
        }
    });

    // La barra de título siempre muestra el nombre de la aplicación
    ventana.on("page-title-updated", (event) => event.preventDefault());

    ventana.once("ready-to-show", () => {
        ventana.maximize();
        ventana.show();
    });

    // Enlaces externos: se abren en el navegador, nunca dentro de la app
    ventana.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//i.test(url)) shell.openExternal(url);
        return { action: "deny" };
    });

    ventana.webContents.on("will-navigate", (event, url) => {
        if (!url.startsWith(`${SCHEME}://${HOST}/`)) {
            event.preventDefault();
            if (/^https?:\/\//i.test(url)) shell.openExternal(url);
        }
    });

    ventana.loadURL(START_URL);

    ventana.on("closed", () => {
        ventana = null;
    });
}


// ------------------------------------------
// MENÚ (en español)
// ------------------------------------------

function crearMenu() {
    const plantilla = [
        {
            label: "Archivo",
            submenu: [
                {
                    label: "Imprimir / Guardar como PDF…",
                    accelerator: "CmdOrCtrl+P",
                    click: () => ventana?.webContents.print()
                },
                { type: "separator" },
                { label: "Salir", role: "quit" }
            ]
        },
        {
            label: "Ver",
            submenu: [
                { label: "Recargar", role: "reload" },
                { type: "separator" },
                { label: "Acercar", role: "zoomIn" },
                { label: "Alejar", role: "zoomOut" },
                { label: "Tamaño real", role: "resetZoom" },
                { type: "separator" },
                { label: "Pantalla completa", role: "togglefullscreen" },
                ...(app.isPackaged
                    ? []
                    : [{ type: "separator" }, { label: "Herramientas de desarrollo", role: "toggleDevTools" }])
            ]
        },
        {
            label: "Ayuda",
            submenu: [
                {
                    label: `Acerca de ${APP_NAME}`,
                    click: () =>
                        dialog.showMessageBox(ventana, {
                            type: "info",
                            title: "Acerca de",
                            message: APP_NAME,
                            detail: `Versión ${app.getVersion()}\nHerramienta interna de evaluación de créditos.`
                        })
                }
            ]
        }
    ];

    Menu.setApplicationMenu(Menu.buildFromTemplate(plantilla));
}


// ------------------------------------------
// CICLO DE VIDA
// ------------------------------------------

// Una sola instancia: si se abre de nuevo, se enfoca la ventana existente
if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    app.on("second-instance", () => {
        if (!ventana) return;
        if (ventana.isMinimized()) ventana.restore();
        ventana.focus();
    });

    app.whenReady().then(() => {
        registrarProtocolo();
        crearMenu();
        crearVentana();

        app.on("activate", () => {
            if (BrowserWindow.getAllWindows().length === 0) crearVentana();
        });
    });

    app.on("window-all-closed", () => {
        app.quit();
    });
}
